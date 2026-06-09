import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const useFilteredUserIds = () => {
  const [userIds, setUserIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    fetchUserIds();
  }, []);

  const fetchUserIds = async () => {
    try {
      const user = await getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      setCurrentUserId(user.id);

      // Get user profile
      const { data: profile } = await bff
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!profile) {
        setUserIds([user.id]);
        setLoading(false);
        return;
      }

      // Get user role from user_roles table
      const { data: userRoleData } = await bff
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .single();

      const role = userRoleData?.role;
      setUserRole(role);

      if (role === "mandataire") {
        // Mandataire ne voit que ses propres données
        setUserIds([user.id]);
      } else if (role === "manager") {
        // Manager voit tous les membres de ses équipes
        const { data: teams } = await bff
          .from("teams")
          .select("id")
          .eq("manager_id", profile.id);

        if (teams && teams.length > 0) {
          const teamIds = teams.map(t => t.id);
          
          // Get all team members profile_ids
          const { data: memberships } = await bff
            .from("profile_memberships")
            .select("profile_id")
            .in("team_id", teamIds);

          if (memberships && memberships.length > 0) {
            // Get user_ids from profiles
            const profileIds = memberships.map(m => m.profile_id);
            const { data: profiles } = await bff
              .from("profiles")
              .select("user_id")
              .in("id", profileIds);

            if (profiles && profiles.length > 0) {
              const memberUserIds = profiles.map(p => p.user_id);
              setUserIds(memberUserIds);
            } else {
              setUserIds([user.id]);
            }
          } else {
            setUserIds([user.id]);
          }
        } else {
          setUserIds([user.id]);
        }
      } else if (role === "cabinet") {
        // Cabinet voit tout le monde dans le cabinet
        const { data: membership } = await bff
          .from("profile_memberships")
          .select("cabinet_id")
          .eq("profile_id", profile.id)
          .single();

        if (membership?.cabinet_id) {
          const { data: allMembers } = await bff
            .from("profile_memberships")
            .select("profile_id")
            .eq("cabinet_id", membership.cabinet_id);

          if (allMembers && allMembers.length > 0) {
            // Get user_ids from profiles
            const profileIds = allMembers.map(m => m.profile_id);
            const { data: profiles } = await bff
              .from("profiles")
              .select("user_id")
              .in("id", profileIds);

            if (profiles && profiles.length > 0) {
              const memberUserIds = profiles.map(p => p.user_id);
              setUserIds(memberUserIds);
            } else {
              setUserIds([user.id]);
            }
          } else {
            setUserIds([user.id]);
          }
        } else {
          setUserIds([user.id]);
        }
      } else {
        // Fallback: utilisateur voit uniquement ses propres données
        setUserIds([user.id]);
      }
    } catch (error) {
      console.error("Error fetching user IDs:", error);
      setUserIds([]);
    } finally {
      setLoading(false);
    }
  };

  return { 
    userIds, 
    loading, 
    currentUserId,
    userRole,
    refetch: fetchUserIds 
  };
};
