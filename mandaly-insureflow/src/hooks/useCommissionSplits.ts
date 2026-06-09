import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { bff } from "@/lib/bff/client";

export interface CommissionSplit {
  id: string;
  border_line_id: string;
  profile_id: string;
  cabinet_id: string;
  part_pct: number;
  prec_pct: number;
  vers_pct: number;
  arb_pct: number;
  gest_pct: number;
  cie_pct: number;
  amount: number | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface CommissionSplitInput {
  border_line_id: string;
  profile_id: string;
  cabinet_id: string;
  part_pct: number;
  prec_pct: number;
  vers_pct: number;
  arb_pct: number;
  gest_pct: number;
  cie_pct: number;
  amount: number;
  confirmed_at: string;
}

/** Fetches all commission splits for a given border_line_id. */
export function useCommissionSplits(borderLineId: string | null) {
  return useQuery<CommissionSplit[]>({
    queryKey: ["commission_splits", borderLineId],
    enabled: !!borderLineId,
    staleTime: 0,
    queryFn: async () => {
      if (!borderLineId) return [];
      const { data } = await bff
        .from("commission_splits")
        .select("*")
        .eq("border_line_id", borderLineId)
        .order("created_at", { ascending: true });
      return (data as CommissionSplit[]) ?? [];
    },
  });
}

/** Fetches cabinet members (profiles) for the redistribution dropdown. */
export function useCabinetMembers(cabinetId: string | null) {
  return useQuery<{ id: string; first_name: string | null; last_name: string | null; role: string | null }[]>({
    queryKey: ["cabinet_members_for_splits", cabinetId],
    enabled: !!cabinetId,
    staleTime: 0,
    queryFn: async () => {
      if (!cabinetId) return [];
      const { data: memberships } = await bff
        .from("profile_memberships")
        .select("profile_id")
        .eq("cabinet_id", cabinetId);

      const profileIds = ((memberships ?? []) as { profile_id: string }[]).map((m) => m.profile_id);
      if (profileIds.length === 0) return [];

      const { data: profiles } = await bff
        .from("profiles")
        .select("id, first_name, last_name")
        .in("id", profileIds);

      const profileList = (profiles as { id: string; first_name: string | null; last_name: string | null }[]) ?? [];

      // Fetch roles
      const { data: roleData } = await bff
        .from("user_roles")
        .select("user_id, role");

      const roleMap = new Map<string, string>(
        ((roleData ?? []) as { user_id: string; role: string }[]).map((r) => [r.user_id, r.role])
      );

      const { data: profilesFull } = await bff
        .from("profiles")
        .select("id, user_id")
        .in("id", profileIds);

      const userIdByProfileId = new Map<string, string>(
        ((profilesFull ?? []) as { id: string; user_id: string }[]).map((p) => [p.id, p.user_id])
      );

      return profileList.map((p) => ({
        ...p,
        role: roleMap.get(userIdByProfileId.get(p.id) ?? "") ?? null,
      }));
    },
  });
}

/** Upserts commission splits for a border line (one row per profile). */
export function useSaveCommissionSplits() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (splits: CommissionSplitInput[]) => {
      if (splits.length === 0) return;
      const borderLineId = splits[0].border_line_id;

      // Delete existing splits for this line first (full replace)
      await bff.from("commission_splits").delete().eq("border_line_id", borderLineId);

      // Insert new splits
      const { error } = await bff.from("commission_splits").insert(splits as never);
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      const borderLineId = variables[0]?.border_line_id;
      if (borderLineId) {
        void queryClient.invalidateQueries({ queryKey: ["commission_splits", borderLineId] });
      }
    },
  });
}
