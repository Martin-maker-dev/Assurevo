import { useNavigate } from "react-router-dom";
import { CheckCircle, Mail, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const SignupSuccess = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex justify-start">
          <div className="flex items-center gap-2">
            <img src="/full-logo.png" alt="Logo Assurevo" className="h-6 w-auto" />
          </div>
        </div>

        {/* Success Card */}
        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6 text-center">
          {/* Success Icon */}
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle className="w-12 h-12 text-primary" />
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <h1 className="text-3xl font-light tracking-tight">
              Compte créé avec succès !
            </h1>
            <p className="text-sm text-muted-foreground font-light">
              Un email de vérification vous a été envoyé.
            </p>
          </div>

          {/* Instructions */}
          <div className="space-y-4">
            {/* Email de vérification */}
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-3">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                <div className="text-left space-y-1">
                  <p className="text-sm font-normal text-foreground">
                    Vérifiez votre boîte de réception
                  </p>
                  <p className="text-xs text-muted-foreground font-light">
                    Cliquez sur le lien de vérification pour activer votre compte.
                  </p>
                </div>
              </div>
            </div>

            {/* Alerte spam */}
            <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                <div className="text-left space-y-1">
                  <p className="text-sm font-normal text-foreground">
                    Vérifiez vos spams
                  </p>
                  <p className="text-xs text-muted-foreground font-light">
                    Si vous ne voyez pas l'email, pensez à vérifier votre dossier courrier indésirable ou spam.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Next Steps */}
          <div className="space-y-4 pt-4">
            <Button
              onClick={() => navigate("/auth")}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all"
            >
              Se connecter
            </Button>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center justify-center gap-2">
          <div className="h-1 w-8 rounded-full bg-primary"></div>
          <div className="h-1 w-2 rounded-full bg-border"></div>
          <div className="h-1 w-2 rounded-full bg-border"></div>
        </div>
      </div>
    </div>
  );
};

export default SignupSuccess;
