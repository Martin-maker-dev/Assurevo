/**
 * Tool execution engine for Expert IA function calling.
 * Executes tools with role-scoped data access via SupabaseService.
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { ROLE_TABLE_ACCESS } from './tools';
import { REGULATORY_KNOWLEDGE } from './regulatory-knowledge';

export interface UserScope {
  userId: string;
  profileId: string;
  role: string;
  cabinetId: string | null;
  scopedProfileIds: string[];
  scopedUserIds: string[];
}

// Tables where the scope column stores AUTH USER IDs (auth.users.id)
const TABLE_SCOPE_USER_ID: Record<string, string> = {
  contracts: 'owner_id',
  leads: 'owner_id',
  appointments: 'owner_id',
  commission_lines: 'agent_id',
  objectives: 'created_by',
};

// Tables where the scope column stores PROFILE IDs (profiles.id)
const TABLE_SCOPE_PROFILE_ID: Record<string, string> = {
  bordereaux: 'owner_id',
  documents: 'created_by',
  profiles: 'id',
};

// Tables scoped by cabinet_id
const TABLE_CABINET_SCOPE: Record<string, string> = {
  teams: 'cabinet_id',
};

// Shared catalog tables — no scope needed
const UNSCOPED_TABLES = ['insurance_products', 'insurance_companies'];

/**
 * Resolves the authenticated user's role and data scope.
 */
export async function resolveUserScope(
  adminClient: SupabaseClient,
  userId: string,
): Promise<UserScope> {
  // Get user role
  const { data: roleData, error: roleError } = await adminClient
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .single();

  if (roleError || !roleData) {
    throw new Error('Rôle utilisateur non trouvé');
  }

  const role = roleData.role;

  // Get profile
  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id')
    .eq('user_id', userId)
    .single();

  if (profileError || !profile) {
    throw new Error('Profil utilisateur non trouvé');
  }

  const profileId = profile.id;

  // Compute scoped profile IDs based on role
  let scopedProfileIds: string[] = [profileId];
  let cabinetId: string | null = null;

  if (role === 'mandataire' || role === 'prospecteur') {
    scopedProfileIds = [profileId];
  } else if (role === 'manager') {
    const { data: teams } = await adminClient
      .from('teams')
      .select('id')
      .eq('manager_id', profileId);

    if (teams && teams.length > 0) {
      const teamIds = teams.map((t: { id: string }) => t.id);
      const { data: memberships } = await adminClient
        .from('profile_memberships')
        .select('profile_id')
        .in('team_id', teamIds);

      if (memberships && memberships.length > 0) {
        scopedProfileIds = memberships.map(
          (m: { profile_id: string }) => m.profile_id,
        );
      }
    }

    const { data: membership } = await adminClient
      .from('profile_memberships')
      .select('cabinet_id')
      .eq('profile_id', profileId)
      .single();
    cabinetId = membership?.cabinet_id || null;
  } else if (role === 'cabinet') {
    const { data: membership, error: membershipError } = await adminClient
      .from('profile_memberships')
      .select('cabinet_id')
      .eq('profile_id', profileId)
      .single();

    console.log('[resolveUserScope] cabinet membership:', membership, 'error:', membershipError);

    cabinetId = membership?.cabinet_id || null;

    if (cabinetId) {
      const { data: allMembers, error: allMembersError } = await adminClient
        .from('profile_memberships')
        .select('profile_id')
        .eq('cabinet_id', cabinetId);

      console.log('[resolveUserScope] allMembers:', allMembers, 'error:', allMembersError);

      if (allMembers && allMembers.length > 0) {
        scopedProfileIds = allMembers.map(
          (m: { profile_id: string }) => m.profile_id,
        );
      }
    } else {
      console.log('[resolveUserScope] cabinetId is null — profile_memberships may be missing for this profile');
    }
  }

  // Convert profile IDs → user IDs for tables that store auth.users.id
  const { data: userProfiles, error: userProfilesError } = await adminClient
    .from('profiles')
    .select('user_id')
    .in('id', scopedProfileIds);

  console.log('[resolveUserScope] userId:', userId);
  console.log('[resolveUserScope] role:', role);
  console.log('[resolveUserScope] profileId:', profileId);
  console.log('[resolveUserScope] scopedProfileIds:', scopedProfileIds);
  console.log('[resolveUserScope] userProfiles:', userProfiles, 'error:', userProfilesError);

  const scopedUserIds =
    userProfiles && userProfiles.length > 0
      ? userProfiles.map((p: { user_id: string }) => p.user_id).filter(Boolean)
      : [userId];

  console.log('[resolveUserScope] scopedUserIds:', scopedUserIds);

  return { userId, profileId, role, cabinetId, scopedProfileIds, scopedUserIds };
}

/**
 * Executes a tool call and returns the result as a string.
 */
export async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  scope: UserScope,
  adminClient: SupabaseClient,
): Promise<string> {
  switch (toolName) {
    case 'query_database':
      return executeQueryDatabase(args, scope, adminClient);
    case 'get_regulatory_info':
      return executeGetRegulatoryInfo(args);
    case 'suggest_navigation':
      return executeSuggestNavigation(args);
    default:
      return JSON.stringify({ error: `Outil inconnu: ${toolName}` });
  }
}

async function executeQueryDatabase(
  args: Record<string, unknown>,
  scope: UserScope,
  adminClient: SupabaseClient,
): Promise<string> {
  const table = args.table as string;
  const select = (args.select as string) || '*';
  const filters = (args.filters as Record<string, unknown>) || {};
  const order = args.order as
    | { column: string; ascending?: boolean }
    | undefined;
  const limit = Math.min(Math.max((args.limit as number) || 25, 1), 50);

  // Check table access for role
  const allowedTables = ROLE_TABLE_ACCESS[scope.role] || [];
  if (!allowedTables.includes(table)) {
    return JSON.stringify({
      error: `Accès refusé. Votre rôle "${scope.role}" n'a pas accès à la table "${table}". Tables accessibles: ${allowedTables.join(', ')}`,
    });
  }

  let query = adminClient.from(table).select(select);

  // Apply role-based scope filter
  if (UNSCOPED_TABLES.includes(table)) {
    // No scope filter for shared catalogs
  } else if (TABLE_CABINET_SCOPE[table]) {
    const scopeCol = TABLE_CABINET_SCOPE[table];
    if (scope.cabinetId) {
      query = query.eq(scopeCol, scope.cabinetId);
    } else {
      return JSON.stringify({
        error:
          'Impossible de filtrer par cabinet — aucun cabinet associé à votre profil.',
      });
    }
  } else if (TABLE_SCOPE_USER_ID[table]) {
    const scopeCol = TABLE_SCOPE_USER_ID[table];
    query = query.in(scopeCol, scope.scopedUserIds);
  } else if (TABLE_SCOPE_PROFILE_ID[table]) {
    const scopeCol = TABLE_SCOPE_PROFILE_ID[table];
    query = query.in(scopeCol, scope.scopedProfileIds);
  }

  // Apply user-requested filters
  if (filters.eq && typeof filters.eq === 'object') {
    for (const [col, val] of Object.entries(
      filters.eq as Record<string, unknown>,
    )) {
      query = query.eq(col, val);
    }
  }
  if (filters.neq && typeof filters.neq === 'object') {
    for (const [col, val] of Object.entries(
      filters.neq as Record<string, unknown>,
    )) {
      query = query.neq(col, val);
    }
  }
  if (filters.in && typeof filters.in === 'object') {
    for (const [col, val] of Object.entries(
      filters.in as Record<string, unknown>,
    )) {
      if (Array.isArray(val)) {
        query = query.in(col, val);
      }
    }
  }
  if (filters.ilike && typeof filters.ilike === 'object') {
    for (const [col, val] of Object.entries(
      filters.ilike as Record<string, unknown>,
    )) {
      query = query.ilike(col, String(val));
    }
  }
  if (filters.gte && typeof filters.gte === 'object') {
    for (const [col, val] of Object.entries(
      filters.gte as Record<string, unknown>,
    )) {
      query = query.gte(col, val);
    }
  }
  if (filters.lte && typeof filters.lte === 'object') {
    for (const [col, val] of Object.entries(
      filters.lte as Record<string, unknown>,
    )) {
      query = query.lte(col, val);
    }
  }
  if (filters.gt && typeof filters.gt === 'object') {
    for (const [col, val] of Object.entries(
      filters.gt as Record<string, unknown>,
    )) {
      query = query.gt(col, val);
    }
  }
  if (filters.lt && typeof filters.lt === 'object') {
    for (const [col, val] of Object.entries(
      filters.lt as Record<string, unknown>,
    )) {
      query = query.lt(col, val);
    }
  }
  if (filters.or && typeof filters.or === 'string') {
    query = query.or(filters.or);
  }

  // Apply ordering
  if (order?.column) {
    query = query.order(order.column, { ascending: order.ascending ?? false });
  }

  query = query.limit(limit);

  const { data, error } = await query;

  if (error) {
    return JSON.stringify({ error: `Erreur de requête: ${error.message}` });
  }

  const result = { table, count: data?.length || 0, data: data || [] };

  // Truncate if result is too large
  let resultStr = JSON.stringify(result);
  if (resultStr.length > 4000) {
    const truncatedResult = {
      table,
      count: data?.length || 0,
      data: (data || []).slice(0, 10),
      truncated: true,
      message: `${data?.length} résultats trouvés, seuls les 10 premiers sont affichés.`,
    };
    resultStr = JSON.stringify(truncatedResult);
  }

  return resultStr;
}

function executeGetRegulatoryInfo(args: Record<string, unknown>): string {
  const topic = args.topic as string;
  const question = args.question as string | undefined;

  const knowledge = REGULATORY_KNOWLEDGE[topic];
  if (!knowledge) {
    return JSON.stringify({
      error: `Sujet réglementaire inconnu: ${topic}. Sujets disponibles: ${Object.keys(REGULATORY_KNOWLEDGE).join(', ')}`,
    });
  }

  return JSON.stringify({ topic, question: question || null, content: knowledge });
}

function executeSuggestNavigation(args: Record<string, unknown>): string {
  const buttons = args.buttons as Array<{
    label: string;
    icon: string;
    route: string;
  }>;

  if (!Array.isArray(buttons) || buttons.length === 0) {
    return JSON.stringify({ buttons: [] });
  }

  const allowedRoutes = [
    '/leads',
    '/contrats',
    '/bordereaux',
    '/cabinet/commissions',
    '/cabinet/equipes',
    '/rapports',
    '/rendez-vous',
    '/documents',
    '/expert-assurance',
  ];

  const validButtons = buttons.filter((b) => allowedRoutes.includes(b.route));
  return JSON.stringify({ buttons: validButtons });
}
