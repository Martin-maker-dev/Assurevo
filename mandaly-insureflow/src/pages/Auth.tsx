import { useState } from "react";
import { bff } from "@/lib/bff/client";
import { useNavigate } from "react-router-dom";
import { signIn, signOut, getUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";

const Auth = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await signIn(email, password);

      const user = await getUser();

      // Vérifier si l'email est confirmé
      if (user && !user.email_confirmed_at) {
        toast.error("Email non vérifié", {
          description: "Veuillez vérifier votre email avant de vous connecter. Vérifiez votre boîte de réception.",
        });
        await signOut();
        setLoading(false);
        return;
      }

      if (user) {
        // Vérifier si le profil est complet
        const { data: profile } = await bff
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        // Si le profil n'existe pas, rediriger vers l'onboarding
        if (!profile) {
          toast.info("Finalisation de votre inscription", {
            description: "Complétez vos informations pour continuer."
          });
          navigate("/signup/profile");
          return;
        }

        // Vérifier uniquement les champs de base (pas les infos professionnelles complètes)
        // Les infos professionnelles (ORIAS, SIRET, IBAN) sont maintenant optionnelles
        // et seront demandées uniquement lors du paiement
        const basicRequiredFields = [
          profile.first_name,
          profile.last_name,
          profile.phone,
        ];

        const isBasicProfileIncomplete = basicRequiredFields.some(field => !field || field.toString().trim() === "");

        if (isBasicProfileIncomplete) {
          toast.info("Finalisation de votre inscription", {
            description: "Complétez vos informations de base pour continuer."
          });
          navigate("/signup/profile");
          return;
        }

        const { data: userRole, error: roleError } = await bff
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (roleError) {
          console.error("Error fetching user role:", roleError);
          throw new Error("Impossible de charger votre rôle utilisateur");
        }

        if (!userRole) {
          // User has no role assigned
          toast.error("Compte non configuré", {
            description: "Votre compte est en attente de validation. Vous recevrez un email une fois activé."
          });
          await signOut();
          return;
        }

        toast.success("Connexion réussie !");

        // Navigate based on role
        if (userRole.role === "mandataire") {
          navigate("/dashboard");
        } else if (userRole.role === "manager") {
          navigate("/manager");
        } else if (userRole.role === "cabinet") {
          navigate("/cabinet");
        } else if (userRole.role === "prospecteur") {
          navigate("/leads");
        } else {
          console.error("Invalid role:", userRole.role);
          toast.error("Erreur de configuration", {
            description: "Votre compte a un rôle invalide. Contactez le support."
          });
          await signOut();
        }
      }
    } catch (error: any) {
      // Traduire les messages d'erreur Supabase en français
      let errorMessage = error.message;

      if (error.message.includes("Invalid login credentials")) {
        toast.error("Identifiants incorrects", {
          description: "L'email ou le mot de passe est incorrect."
        });
      } else if (error.message.includes("Email not confirmed")) {
        toast.error("Email non confirmé", {
          description: "Veuillez confirmer votre email avant de vous connecter."
        });
      } else if (error.message.includes("For security purposes")) {
        const match = error.message.match(/(\d+)\s+seconds/);
        const seconds = match ? match[1] : "quelques";
        toast.error("Trop de tentatives", {
          description: `Pour des raisons de sécurité, veuillez attendre ${seconds} secondes avant de réessayer.`
        });
      } else {
        toast.error(errorMessage || "Erreur lors de la connexion");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex justify-start">
          <div className="flex items-center gap-2">
            <img src="/full-logo.png" alt="Logo Assurevo" className="h-6 w-auto" />
          </div>
        </div>

        {/* Card de connexion */}
        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6">
          {/* Titre */}
          <div className="space-y-2">
            <h1 className="text-3xl font-light tracking-tight">
              Se connecter
            </h1>
            <p className="text-sm text-muted-foreground font-light">
              Vous n'avez pas de compte ?{" "}
              <button
                onClick={() => navigate("/signup")}
                className="text-primary hover:text-primary/80 transition-colors font-normal"
              >
                S'inscrire
              </button>
            </p>
          </div>

          {/* Formulaire */}
          <form onSubmit={handleLogin} className="space-y-5">
            {/* Email */}
            <div className="space-y-2">
              <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                required
                className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
              />
            </div>

            {/* Mot de passe */}
            <div className="space-y-2">
              <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">Mot de passe</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Mot de passe oublié */}
            <div className="text-right">
              <button
                type="button"
                onClick={() => navigate("/forgot-password")}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors font-light"
              >
                Mot de passe oublié ?
              </button>
            </div>

            {/* Bouton */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Se connecter"
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Auth;
