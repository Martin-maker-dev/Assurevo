import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signUp } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff, Check, X } from "lucide-react";
import { signupSchema } from "@/lib/validations/signup";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";

const SignupStep1 = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Password strength indicators
  const hasMinLength = password.length >= 6;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

  const totalSteps = 4;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate with zod schema
    try {
      signupSchema.parse({ firstName, lastName, email, password, confirmPassword });
    } catch (error: any) {
      const firstError = error.errors?.[0]?.message || "Validation échouée";
      toast.error(firstError);
      return;
    }

    setLoading(true);
    try {
      const { user: data } = await signUp(email, password, {
        emailRedirectTo: `${getAuthRedirectBaseUrl()}/verify`,
        data: {
          first_name: firstName,
          last_name: lastName,
          role: "cabinet",
        },
      });

      // Supabase returns a fake user with no identities when email already exists
      // (when "Prevent email enumeration" is enabled)
      if (data && (data as any).identities && (data as any).identities.length === 0) {
        toast.error("Cet email est déjà associé à un compte", {
          description: "Veuillez vous connecter avec cet email ou utiliser un autre email pour créer un nouveau compte."
        });
        setLoading(false);
        return;
      }

      navigate("/signup/success");
    } catch (error: any) {
      // Error already handled above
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

        {/* Card d'inscription */}
        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6">
          {/* Titre */}
          <div className="space-y-2">
            <p className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Étape 1 sur {totalSteps}
            </p>
            <h1 className="text-3xl font-light tracking-tight">
              Créer votre compte
            </h1>
            <p className="text-sm text-muted-foreground font-light">
              Rejoignez les courtiers qui pilotent leur activité
            </p>
          </div>

          {/* Formulaire */}
          <form onSubmit={onSubmit} className="space-y-5">
            {/* First Name */}
            <div className="space-y-2">
              <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">Prénom</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Thomas"
                required
                className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
              />
            </div>

            {/* Last Name */}
            <div className="space-y-2">
              <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">Nom</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Bernard"
                required
                className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
              />
            </div>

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
                  placeholder="Minimum 6 caractères"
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

              {/* Password strength indicators */}
              {password.length > 0 && (
                <div className="space-y-1.5 mt-2">
                  <p className="text-xs font-light text-muted-foreground">Le mot de passe doit contenir :</p>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      {hasMinLength ? (
                        <Check className="w-3 h-3 text-green-500" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground" />
                      )}
                      <span className={hasMinLength ? "text-green-500" : "text-muted-foreground"}>
                        Au moins 6 caractères
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {hasUpperCase ? (
                        <Check className="w-3 h-3 text-green-500" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground" />
                      )}
                      <span className={hasUpperCase ? "text-green-500" : "text-muted-foreground"}>
                        Une lettre majuscule
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {hasLowerCase ? (
                        <Check className="w-3 h-3 text-green-500" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground" />
                      )}
                      <span className={hasLowerCase ? "text-green-500" : "text-muted-foreground"}>
                        Une lettre minuscule
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {hasNumber ? (
                        <Check className="w-3 h-3 text-green-500" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground" />
                      )}
                      <span className={hasNumber ? "text-green-500" : "text-muted-foreground"}>
                        Un chiffre
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {hasSpecialChar ? (
                        <Check className="w-3 h-3 text-green-500" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground" />
                      )}
                      <span className={hasSpecialChar ? "text-green-500" : "text-muted-foreground"}>
                        Un caractère spécial (!@#$%...)
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Confirmation mot de passe */}
            <div className="space-y-2">
              <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">Confirmer le mot de passe</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Retapez votre mot de passe"
                  required
                  className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword.length > 0 && password !== confirmPassword && (
                <p className="text-xs text-destructive font-light">Les mots de passe ne correspondent pas</p>
              )}
            </div>

            {/* Bouton */}
            <Button
              type="submit"
              disabled={loading || !hasMinLength || !hasUpperCase || !hasLowerCase || !hasNumber || !hasSpecialChar || password !== confirmPassword}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Continuer"
              )}
            </Button>

            {/* Connexion */}
            <div className="text-center">
              <p className="text-xs text-muted-foreground font-light">
                Déjà inscrit ?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/auth")}
                  className="text-primary hover:text-primary/80 transition-colors font-normal"
                >
                  Se connecter
                </button>
              </p>
            </div>
          </form>
        </div>

        {/* Indicateur d'étapes */}
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: totalSteps }, (_, i) => (
            <div
              key={i}
              className={`h-1 rounded-full transition-all ${i === 0 ? "w-8 bg-primary" : "w-2 bg-border"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default SignupStep1;
