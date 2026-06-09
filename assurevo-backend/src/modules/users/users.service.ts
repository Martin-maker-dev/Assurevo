import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { CreateUserWithRoleDto } from './dto/create-user-with-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const toUserRoleEnum = (r: string) => {
  if (r === 'prospecteur') return 'prospector';
  if (r === 'cabinet') return 'back_office';
  return r;
};

const buildInvitationRedirectUrl = (redirectTo: string | undefined, role: string) => {
  if (!redirectTo) return undefined;
  try {
    const url = new URL(redirectTo);
    url.searchParams.set('flow', 'invite');
    url.searchParams.set('invited_role', role);
    if (role === 'manager') {
      url.searchParams.set('next', '/signup/profile?flow=invite&role=manager');
    }
    return url.toString();
  } catch {
    return redirectTo;
  }
};

const getProfileIdWithRetry = async (
  supabase: SupabaseService,
  userId: string,
  retries = 8,
  delayMs = 250,
): Promise<string | null> => {
  for (let i = 0; i < retries; i++) {
    const { data, error } = await supabase.admin
      .from('profiles')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && data?.id) return data.id;
    await sleep(delayMs);
  }
  return null;
};

@Injectable()
export class UsersService {
  constructor(private readonly supabase: SupabaseService) {}

  /** Resolve auth user id from email via Admin listUsers (paginated). */
  private async findAuthUserIdByEmail(email: string): Promise<string | null> {
    const normalized = email.trim().toLowerCase();
    const perPage = 1000;
    const maxPages = 20;
    for (let page = 1; page <= maxPages; page++) {
      const { data, error } = await this.supabase.admin.auth.admin.listUsers({ page, perPage });
      if (error) return null;
      const match = data.users.find((u) => (u.email ?? '').toLowerCase() === normalized);
      if (match?.id) return match.id;
      if (data.users.length < perPage) break;
    }
    return null;
  }

  /**
   * Enforces public.user_roles for create-team-member. DTO only allows manager | mandataire | prospecteur.
   * Overwrites any existing row so invited org role matches UI (avoids stale cabinet from signup trigger).
   */
  private async syncInvitedOrgUserRole(
    userId: string,
    role: CreateTeamMemberDto['role'],
  ): Promise<void> {
    const { error } = await this.supabase.admin
      .from('user_roles')
      .upsert({ user_id: userId, role }, { onConflict: 'user_id' });
    if (error) {
      throw new BadRequestException(`Impossible de synchroniser le role: ${error.message}`);
    }
  }

  async createTeamMember(
    callerUserId: string,
    callerJwt: string,
    dto: CreateTeamMemberDto,
  ) {
    const userClient = this.supabase.fromToken(callerJwt);

    const { data: userRole, error: roleError } = await userClient
      .from('user_roles')
      .select('role')
      .eq('user_id', callerUserId)
      .single();

    if (roleError || !userRole) throw new NotFoundException('Profile not found');

    if (!['manager', 'cabinet'].includes(userRole.role)) {
      throw new ForbiddenException('Only managers and cabinet can create team members');
    }

    const { email, firstName, lastName, role, teamId, cabinetId, redirectTo } = dto;

    const { data: actorProfile, error: apErr } = await userClient
      .from('profiles')
      .select('id')
      .eq('user_id', callerUserId)
      .single();

    if (apErr || !actorProfile) throw new NotFoundException('Profile not found');

    const { data: membership, error: memErr } = await userClient
      .from('profile_memberships')
      .select('id')
      .eq('profile_id', actorProfile.id)
      .eq('cabinet_id', cabinetId)
      .limit(1);

    if (memErr || !membership?.length) {
      throw new ForbiddenException('You are not allowed to manage this cabinet');
    }

    if (userRole.role === 'manager') {
      if (!teamId) throw new BadRequestException('Managers must target one of their teams');
      if (role !== 'mandataire') throw new ForbiddenException('Managers can only invite mandataires in their team');
    }

    if (teamId) {
      const { data: team, error: teamErr } = await userClient
        .from('teams')
        .select('id, cabinet_id, manager_id')
        .eq('id', teamId)
        .maybeSingle();

      if (teamErr || !team || team.cabinet_id !== cabinetId) {
        throw new ForbiddenException('Team not found or you do not have permission');
      }
      if (userRole.role === 'manager' && team.manager_id !== actorProfile.id) {
        throw new ForbiddenException('Team not found or you do not have permission');
      }
    }

    const inviteRedirectTo = buildInvitationRedirectUrl(redirectTo, role);
    const invitationType = role === 'manager' ? 'manager_platform_invitation' : 'team_member_invitation';

    const { data: invitedData, error: inviteError } = await this.supabase.admin.auth.admin.inviteUserByEmail(email, {
      data: {
        first_name: firstName,
        last_name: lastName,
        role,
        invitation_type: invitationType,
        invited_role: role,
        onboarding_redirect: inviteRedirectTo || null,
      },
      redirectTo: inviteRedirectTo,
    });

    if (inviteError) {
      const raw = (inviteError.message || '').toLowerCase();
      if (raw.includes('already been invited')) {
        const pendingUserId = await this.findAuthUserIdByEmail(email);
        return {
          success: true,
          ...(pendingUserId ? { user: { id: pendingUserId, email } } : {}),
          emailSent: true,
          message:
            'Une invitation est deja en cours pour cet email. Verifiez la boite de reception (et les spams).',
        };
      }
      if ((inviteError as any).code === 'email_exists' || raw.includes('already been registered')) {
        const existingUserId = await this.findAuthUserIdByEmail(email);
        if (!existingUserId) {
          throw new ConflictException('Cet email est deja associe a un compte');
        }

        const profileId = await getProfileIdWithRetry(this.supabase, existingUserId);
        if (!profileId) {
          throw new ConflictException(
            "Compte existant sans profil complet. L'utilisateur doit terminer son inscription avant d'etre ajoute.",
          );
        }

        const { data: existingMem, error: exMemErr } = await this.supabase.admin
          .from('profile_memberships')
          .select('id')
          .eq('profile_id', profileId)
          .eq('cabinet_id', cabinetId)
          .limit(1);

        if (exMemErr) {
          throw new BadRequestException(exMemErr.message);
        }
        if (existingMem?.length) {
          throw new ConflictException('Cet utilisateur est deja membre de ce cabinet');
        }

        const membershipData: Record<string, string> = {
          profile_id: profileId,
          cabinet_id: cabinetId,
        };
        if (teamId) membershipData.team_id = teamId;

        const { error: membershipError } = await this.supabase.admin
          .from('profile_memberships')
          .insert(membershipData);

        if (membershipError) {
          const msg = membershipError.message || '';
          if (
            membershipError.code === '23505' ||
            msg.toLowerCase().includes('duplicate') ||
            msg.toLowerCase().includes('unique')
          ) {
            throw new ConflictException('Cet utilisateur est deja membre de ce cabinet');
          }
          throw new BadRequestException(`Echec d'ajout au cabinet : ${membershipError.message}`);
        }

        const fullName = `${firstName} ${lastName}`.trim() || email;
        await this.supabase.admin.from('users').upsert(
          {
            auth_user_id: existingUserId,
            cabinet_id: cabinetId,
            role: toUserRoleEnum(role),
            email,
            full_name: fullName,
          },
          { onConflict: 'auth_user_id' },
        );

        await this.syncInvitedOrgUserRole(existingUserId, role);

        return {
          success: true,
          user: { id: existingUserId, email },
          emailSent: false,
          message: 'Utilisateur deja inscrit : ajoute au cabinet avec succes.',
        };
      }
      throw new BadRequestException(`Echec de l'invitation : ${inviteError.message}`);
    }

    if (!invitedData.user) throw new InternalServerErrorException('Invitation failed');

    let profileId: string | null = null;
    for (let i = 0; i < 8; i++) {
      const { data, error } = await this.supabase.admin
        .from('profiles')
        .select('id')
        .eq('user_id', invitedData.user.id)
        .maybeSingle();
      if (!error && data?.id) { profileId = data.id; break; }
      await sleep(250);
    }

    if (!profileId) {
      await this.supabase.admin.auth.admin.deleteUser(invitedData.user.id);
      throw new InternalServerErrorException('Profile was not created automatically');
    }

    const membershipData: Record<string, string> = { profile_id: profileId, cabinet_id: cabinetId };
    if (teamId) membershipData.team_id = teamId;

    const { error: membershipError } = await this.supabase.admin
      .from('profile_memberships')
      .insert(membershipData);

    if (membershipError) {
      await this.supabase.admin.auth.admin.deleteUser(invitedData.user.id);
      throw new BadRequestException(`Failed to add member to team: ${membershipError.message}`);
    }

    const fullName = `${firstName} ${lastName}`.trim() || email;
    await this.supabase.admin
      .from('users')
      .upsert(
        { auth_user_id: invitedData.user.id, cabinet_id: cabinetId, role: toUserRoleEnum(role), email, full_name: fullName },
        { onConflict: 'auth_user_id' },
      );

    await this.syncInvitedOrgUserRole(invitedData.user.id, role);

    return {
      success: true,
      user: { id: invitedData.user.id, email: invitedData.user.email },
      emailSent: true,
      message: 'Invitation envoyee avec succes.',
    };
  }

  async createUserWithRole(dto: CreateUserWithRoleDto) {
    const { userId, profileData, role = 'mandataire' } = dto;
    if (!userId) throw new BadRequestException('userId is required');

    const { data: profile, error: profileError } = await this.supabase.admin
      .from('profiles')
      .insert({
        user_id: userId,
        first_name: profileData.first_name,
        last_name: profileData.last_name,
        company_name: profileData.company_name,
        phone: profileData.phone,
        avatar_url: profileData.avatar_url || '',
      })
      .select()
      .single();

    if (profileError) throw new BadRequestException(profileError.message);

    const { data: userRole, error: roleError } = await this.supabase.admin
      .from('user_roles')
      .insert({ user_id: userId, role })
      .select()
      .single();

    if (roleError) {
      await this.supabase.admin.from('profiles').delete().eq('user_id', userId);
      throw new BadRequestException(roleError.message);
    }

    await this.supabase.admin.from('audit_log').insert({
      user_id: userId,
      action: 'user.signup_completed',
      resource_type: 'user_roles',
      resource_id: userId,
      metadata: { role, profile_id: profile.id },
    });

    return { success: true, profile, role: userRole.role };
  }

  async updateRole(callerUserId: string, callerJwt: string, dto: UpdateRoleDto) {
    const userClient = this.supabase.fromToken(callerJwt);
    const { targetUserId, newRole, cabinetId } = dto;

    const { data: actorRole, error: arErr } = await userClient
      .from('user_roles')
      .select('role')
      .eq('user_id', callerUserId)
      .single();

    if (arErr || !actorRole) throw new NotFoundException('Profile not found');
    if (actorRole.role !== 'cabinet') throw new ForbiddenException('Only cabinet can update roles');

    const { data: actorProfile, error: apErr } = await userClient
      .from('profiles')
      .select('id')
      .eq('user_id', callerUserId)
      .single();

    if (apErr || !actorProfile) throw new NotFoundException('Profile not found');

    const { data: actorMem, error: amErr } = await userClient
      .from('profile_memberships')
      .select('id')
      .eq('profile_id', actorProfile.id)
      .eq('cabinet_id', cabinetId)
      .limit(1);

    if (amErr || !actorMem?.length) throw new ForbiddenException('You are not allowed to manage this cabinet');

    const { data: targetProfile } = await userClient
      .from('profiles')
      .select('id')
      .eq('user_id', targetUserId)
      .single();

    if (!targetProfile) throw new NotFoundException('Target user not found');

    const { data: targetMem } = await userClient
      .from('profile_memberships')
      .select('id')
      .eq('profile_id', targetProfile.id)
      .eq('cabinet_id', cabinetId)
      .limit(1);

    if (!targetMem?.length) throw new ForbiddenException('Target user is not in this cabinet');

    const { data: targetRoleRow } = await userClient
      .from('user_roles')
      .select('role')
      .eq('user_id', targetUserId)
      .single();

    if (!targetRoleRow) throw new NotFoundException('Target role not found');
    if (targetRoleRow.role === 'cabinet') throw new ForbiddenException('Cabinet role cannot be changed from this screen');

    const oldRole = targetRoleRow.role;
    if (oldRole === newRole) return { success: true, userId: targetUserId, oldRole, newRole };

    if (oldRole === 'manager' && newRole !== 'manager') {
      const { count } = await userClient
        .from('teams')
        .select('id', { count: 'exact', head: true })
        .eq('manager_id', targetProfile.id)
        .eq('cabinet_id', cabinetId);

      if ((count || 0) > 0) throw new ConflictException('Reassign this manager\'s teams before role change');
    }

    const { error: updateError } = await this.supabase.admin
      .from('user_roles')
      .update({ role: newRole })
      .eq('user_id', targetUserId);

    if (updateError) throw new InternalServerErrorException(updateError.message);

    return { success: true, userId: targetUserId, oldRole, newRole };
  }
}
