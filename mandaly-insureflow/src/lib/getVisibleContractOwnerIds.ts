import type { BffClient } from "@/lib/bff/client";

/**
 * Returns auth user ids (contracts.owner_id) visible to the given user,
 * mirroring useFilteredUserIds for mandataire / manager / cabinet.
 */
export async function getVisibleContractOwnerIds(
  client: BffClient,
  userId: string
): Promise<string[]> {
  const { data: profile } = await client.from("profiles").select("id").eq("user_id", userId).single();

  if (!profile?.id) {
    return [userId];
  }

  const { data: userRoleData } = await client.from("user_roles").select("role").eq("user_id", userId).single();

  const role = userRoleData?.role;

  if (role === "mandataire") {
    return [userId];
  }

  if (role === "manager") {
    const { data: teams } = await client.from("teams").select("id").eq("manager_id", profile.id);
    if (!teams?.length) return [userId];
    const teamIds = teams.map((t) => t.id);
    const { data: memberships } = await client
      .from("profile_memberships")
      .select("profile_id")
      .in("team_id", teamIds);
    if (!memberships?.length) return [userId];
    const profileIds = memberships.map((m) => m.profile_id);
    const { data: profiles } = await client.from("profiles").select("user_id").in("id", profileIds);
    if (!profiles?.length) return [userId];
    return [...new Set(profiles.map((p) => p.user_id).filter(Boolean))] as string[];
  }

  if (role === "cabinet") {
    const { data: membership } = await client
      .from("profile_memberships")
      .select("cabinet_id")
      .eq("profile_id", profile.id)
      .single();
    if (!membership?.cabinet_id) return [userId];
    const { data: allMembers } = await client
      .from("profile_memberships")
      .select("profile_id")
      .eq("cabinet_id", membership.cabinet_id);
    if (!allMembers?.length) return [userId];
    const profileIds = allMembers.map((m) => m.profile_id);
    const { data: profiles } = await client.from("profiles").select("user_id").in("id", profileIds);
    if (!profiles?.length) return [userId];
    return [...new Set(profiles.map((p) => p.user_id).filter(Boolean))] as string[];
  }

  return [userId];
}
