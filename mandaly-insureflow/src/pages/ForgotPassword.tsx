import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { resetPasswordForEmail } from "@/lib/auth";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Mail } from "lucide-react";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [emailSent, setEmailSent] = useState(false);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await resetPasswordForEmail(email, `${getAuthRedirectBaseUrl()}/reset-password`);

      setEmailSent(true);
      toast.success("Email de récupération envoyé !");
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'envoi de l'email");
    } finally {
      setLoading(false);
    }
  };

  if (emailSent) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-8">
          {/* Logo */}
          <div className="flex justify-start">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-lg">M</span>
              </div>
              <span className="text-xl font-light tracking-tight">Assurevo</span>
            </div>
          </div>

          {/* Card de confirmation */}
          <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6">
            <div className="text-center space-y-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <Mail className="w-8 h-8 text-primary" />
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-light tracking-tight">
                  Email envoyé
                </h1>
                <p className="text-sm text-muted-foreground font-light">
                  Nous venons d'envoyer un lien de réinitialisation à{" "}
                  <span className="text-foreground font-normal">{email}</span>
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <p className="text-xs text-muted-foreground/80 font-light">
                  Vérifiez votre boîte de réception et cliquez sur le lien pour réinitialiser votre mot de passe.
                </p>

                <p className="text-xs text-muted-foreground/60 font-light">
                  Le lien est valable pendant 1 heure.
                </p>
              </div>

              <Button
                onClick={() => navigate("/auth")}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all"
              >
                Retour à la connexion
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo + Retour */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <img src="/full-logo.png" alt="Logo Assurevo" className="h-6 w-auto" />
          </div>
          <button
            onClick={() => navigate(-1)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Card de réinitialisation */}
        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6">
          {/* Titre */}
          <div className="space-y-2">
            <h1 className="text-3xl font-light tracking-tight">
              Mot de passe oublié ?
            </h1>
            <p className="text-sm text-muted-foreground font-light">
              Pas de problème. Entrez votre adresse email et nous vous enverrons un lien pour réinitialiser votre mot de passe.
            </p>
          </div>

          {/* Formulaire */}
          <form onSubmit={handleResetPassword} className="space-y-5">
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

            {/* Bouton */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Envoyer le lien"
              )}
            </Button>

            {/* Retour connexion */}
            <div className="text-center">
              <button
                type="button"
                onClick={() => navigate("/auth")}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors font-light"
              >
                Retour à la connexion
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
