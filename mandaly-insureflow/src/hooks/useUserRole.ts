import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUserWithError } from "@/lib/auth";
import { toast } from "sonner";

export type UserRole = "mandataire" | "manager" | "cabinet" | "prospecteur" | null;

export const useUserRole = () => {
  const [role, setRole] = useState<UserRole>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchUserRole();
  }, []);

  const fetchUserRole = async () => {
    try {
      setError(null);

      const { data: { user }, error: userError } = await getUserWithError();

      if (userError) {
        throw new Error(`Erreur d'authentification: ${userError.message}`);
      }

      if (!user) {
        setRole(null);
        setUserId(null);
        setProfileId(null);
        setLoading(false);
        return;
      }

      setUserId(user.id);

      // Use maybeSingle() instead of single() to handle missing roles gracefully
      const { data: userRole, error: roleError } = await bff
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (roleError) {
        console.error("Error fetching user role:", roleError);
        throw new Error(`Erreur lors du chargement du rôle: ${roleError.message}`);
      }

      if (!userRole) {
        // User has no role assigned - this is a critical issue
        console.warn("User has no role assigned:", user.id);
        setError("Aucun rôle assigné à votre compte");
        toast.error("Configuration du compte incomplète", {
          description: "Votre compte n'a pas de rôle assigné. Contactez un administrateur.",
        });
        setRole(null);
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await bff
        .from("profiles")
        .select("id, status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError) {
        console.error("Error fetching profile:", profileError);
        // Don't throw - profile is less critical than role
      }

      if (!profile) {
        console.warn("User has no profile:", user.id);
        // Don't block - user might be in signup process
      }

      setRole(userRole.role as UserRole);
      if (profile) {
        setProfileId(profile.id);
        setProfileStatus((profile as any).status || 'active');
      }
    } catch (error: any) {
      console.error("Error in useUserRole:", error);
      const errorMessage = error.message || "Erreur lors du chargement des informations utilisateur";
      setError(errorMessage);
      setRole(null);

      // Show toast only for unexpected errors, not for "no user" case
      if (error.message && !error.message.includes('No user')) {
        toast.error("Erreur d'authentification", {
          description: "Impossible de charger vos permissions. Veuillez vous reconnecter.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return { role, loading, error, userId, profileId, profileStatus, refetch: fetchUserRole };
};
