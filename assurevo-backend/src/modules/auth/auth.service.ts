import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';

@Injectable()
export class AuthService {
  constructor(private readonly supabase: SupabaseService) {}

  async signIn(email: string, password: string) {
    const { data, error } = await this.supabase.admin.auth.signInWithPassword({ email, password });
    if (error) throw new UnauthorizedException(error.message);
    return { user: data.user, session: data.session };
  }

  async signUp(email: string, password: string, options?: { emailRedirectTo?: string; data?: Record<string, unknown> }) {
    const { data, error } = await this.supabase.admin.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: options?.emailRedirectTo,
        data: options?.data,
      },
    });
    if (error) throw new BadRequestException(error.message);
    return { user: data.user, session: data.session };
  }

  async signOut(userId: string) {
    await this.supabase.admin.auth.admin.signOut(userId);
    return { success: true };
  }

  async resetPasswordForEmail(email: string, redirectTo: string) {
    const { error } = await this.supabase.anon.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw new BadRequestException(error.message);
    return { success: true };
  }

  async updatePassword(userId: string, password: string) {
    const { data, error } = await this.supabase.admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new BadRequestException(error.message);
    return { user: data.user };
  }

  async updateUserMeta(userId: string, updates: { data?: Record<string, unknown>; email?: string }) {
    const { data, error } = await this.supabase.admin.auth.admin.updateUserById(userId, updates);
    if (error) throw new BadRequestException(error.message);
    return { user: data.user };
  }

  async getMe(userId: string) {
    const { data, error } = await this.supabase.admin.auth.admin.getUserById(userId);
    if (error) throw new UnauthorizedException(error.message);
    return { user: data.user };
  }

  async refreshSession(refreshToken: string) {
    const { data, error } = await this.supabase.admin.auth.refreshSession({ refresh_token: refreshToken });
    if (error) throw new UnauthorizedException(error.message);
    return { user: data.user, session: data.session };
  }

  async verifyOtp(params: {
    token_hash?: string;
    token?: string;
    email?: string;
    type: string;
  }) {
    const { data, error } = await this.supabase.admin.auth.verifyOtp(params as any);
    if (error) throw new BadRequestException(error.message);
    return { user: data.user, session: data.session };
  }

  async resend(email: string, type: 'signup' | 'email_change') {
    const { error } = await this.supabase.anon.auth.resend({ type, email });
    if (error) throw new BadRequestException(error.message);
    return { success: true };
  }

  async exchangeCodeForSession(code: string) {
    const { data, error } = await this.supabase.admin.auth.exchangeCodeForSession(code);
    if (error) throw new BadRequestException(error.message);
    return { user: data.user, session: data.session };
  }
}
