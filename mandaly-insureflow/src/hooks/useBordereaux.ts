import { useQuery } from "@tanstack/react-query";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { useFilteredProfileIds } from "./useFilteredProfileIds";
import type { BordereauWithRelations, BordereauFiltersData } from "@/lib/validations/bordereau";

interface UseBordereauxOptions {
  filters?: BordereauFiltersData;
  enabled?: boolean;
}

export const useBordereaux = (options?: UseBordereauxOptions) => {
  const { profileIds, loading: isLoadingProfiles } = useFilteredProfileIds();
  const { filters, enabled = true } = options || {};

  return useQuery({
    queryKey: ["bordereaux", profileIds, filters],
    queryFn: async () => {
      if (!profileIds || profileIds.length === 0) {
        return [];
      }

      // Base query avec relations
      let query = bff
        .from("bordereaux")
        .select(`
          *,
          company:insurance_companies(
            id,
            name,
            logo_url
          ),
          line_items:bordereau_line_items(*)
        `)
        .in("owner_id", profileIds)
        .order("period_start", { ascending: false });

      // Appliquer les filtres
      if (filters) {
        // Filtre par statut
        if (filters.status) {
          query = query.eq("status", filters.status);
        }

        // Filtre par compagnie
        if (filters.companyId) {
          query = query.eq("company_id", filters.companyId);
        }

        // Filtre par période
        // On cherche les bordereaux qui se chevauchent avec la période sélectionnée
        if (filters.periodStart) {
          // Le bordereau doit se terminer après (ou au moment de) la date de début du filtre
          query = query.gte("period_end", filters.periodStart.toISOString().split("T")[0]);
        }
        if (filters.periodEnd) {
          // Le bordereau doit commencer avant (ou au moment de) la date de fin du filtre
          query = query.lte("period_start", filters.periodEnd.toISOString().split("T")[0]);
        }
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching bordereaux:", error);
        throw error;
      }

      return (data || []) as BordereauWithRelations[];
    },
    enabled: enabled && !isLoadingProfiles && !!profileIds && profileIds.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

// Hook pour récupérer un bordereau spécifique avec ses détails
export const useBordereau = (bordereauId: string | undefined) => {
  return useQuery({
    queryKey: ["bordereau", bordereauId],
    queryFn: async () => {
      if (!bordereauId) {
        return null;
      }

      const { data, error } = await bff
        .from("bordereaux")
        .select(`
          *,
          company:insurance_companies(
            id,
            name,
            logo_url
          ),
          line_items:bordereau_line_items(*)
        `)
        .eq("id", bordereauId)
        .single();

      if (error) {
        console.error("Error fetching bordereau:", error);
        throw error;
      }

      return data as BordereauWithRelations;
    },
    enabled: !!bordereauId,
  });
};

// Hook pour récupérer les statistiques des bordereaux
export const useBordereauxStats = () => {
  const { profileIds, loading: isLoadingProfiles } = useFilteredProfileIds();

  return useQuery({
    queryKey: ["bordereaux-stats", profileIds],
    queryFn: async () => {
      if (!profileIds || profileIds.length === 0) {
        return {
          totalEnAttente: 0,
          totalPayee: 0,
          countEnAttente: 0,
          countPayee: 0,
        };
      }

      const { data, error } = await bff
        .from("bordereaux")
        .select("status, total_commission")
        .in("owner_id", profileIds);

      if (error) {
        console.error("Error fetching bordereaux stats:", error);
        throw error;
      }

      // Calculer les stats
      const stats = {
        totalEnAttente: 0,
        totalPayee: 0,
        countEnAttente: 0,
        countPayee: 0,
      };

      data?.forEach((bordereau) => {
        const amount = bordereau.total_commission || 0;

        switch (bordereau.status) {
          case "en_attente":
            stats.totalEnAttente += amount;
            stats.countEnAttente++;
            break;
          case "payee":
            stats.totalPayee += amount;
            stats.countPayee++;
            break;
        }
      });

      return stats;
    },
    enabled: !isLoadingProfiles && !!profileIds && profileIds.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
