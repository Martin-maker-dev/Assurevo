import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

export default function Index() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuthAndRedirect();
  }, []);

  const checkAuthAndRedirect = async () => {
    try {
      const user = await getUser();

      if (!user) {
        navigate("/auth");
        return;
      }

      // Vérifier si le profil est complet
      const { data: profile } = await bff
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      // Si le profil n'existe pas ou est incomplet, rediriger vers l'onboarding
      if (!profile) {
        navigate("/signup/profile");
        return;
      }

      // Vérifier les champs obligatoires
      const requiredFields = [
        profile.first_name,
        profile.last_name,
        profile.phone,
        profile.cabinet,
        profile.orias_number,
        profile.raison_sociale,
        profile.forme_juridique,
        profile.siret,
        profile.adresse,
        profile.iban,
        profile.bic,
        profile.titulaire_compte,
        profile.adresse_facturation,
      ];

      const isProfileIncomplete = requiredFields.some(field => !field || field.toString().trim() === "");

      if (isProfileIncomplete) {
        navigate("/signup/profile");
        return;
      }

      // Récupérer le rôle de l'utilisateur
      const { data: userRole, error: roleError } = await bff
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (roleError) {
        console.error("Error fetching user role:", roleError);
        navigate("/auth");
        return;
      }

      if (!userRole) {
        // User has no role - redirect to auth
        console.warn("User has no role assigned:", user.id);
        navigate("/auth");
        return;
      }

      // Rediriger vers le dashboard approprié selon le rôle
      if (userRole.role === "mandataire") {
        navigate("/dashboard");
      } else if (userRole.role === "manager") {
        navigate("/manager");
      } else if (userRole.role === "cabinet") {
        navigate("/cabinet");
      } else {
        // Invalid role
        console.error("Invalid user role:", userRole.role);
        navigate("/auth");
      }
    } catch (error) {
      console.error("Error checking auth:", error);
      navigate("/auth");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return null;
}
