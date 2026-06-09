import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSession, getUser, getUserWithError, exchangeCodeForSession, verifyOtp, setSession } from "@/lib/auth";
import { toast } from "sonner";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const VerifyEmail = () => {
  const navigate = useNavigate();
  const [verifying, setVerifying] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const handleEmailVerification = async () => {
      try {
        console.log("Starting email verification...");
        console.log("Full URL:", window.location.href);
        console.log("Hash:", window.location.hash);
        console.log("Search:", window.location.search);

        const searchParams = new URLSearchParams(window.location.search);
        const searchError = searchParams.get("error");
        const searchErrorDesc = searchParams.get("error_description");
        if (searchError) {
          throw new Error(searchErrorDesc || searchError);
        }

        // Le client Supabase traite l'URL au chargement (detectSessionInUrl), établit la session,
        // puis efface le hash / retire ?code= — l'URL peut donc être /verify ou /verify# vide alors que c'est OK.
        await getSession();
        const { data: userData, error: userError } = await getUserWithError();
        const sessionUser = userData.user;
        if (!userError && sessionUser?.email_confirmed_at) {
          console.log("Session déjà établie depuis l'URL (hash effacé par le client).");
          setSuccess(true);
          setVerifying(false);
          toast.success("Email vérifié avec succès !", {
            description: "Finalisons votre inscription...",
          });
          setTimeout(() => navigate("/signup/profile"), 2500);
          return;
        }

        // Flux PKCE (Supabase récent) : ?code=... sur la redirect URL (pas dans le hash)
        const authCode = searchParams.get("code");
        if (authCode) {
          console.log("PKCE code found, exchangeCodeForSession...");
          const { data, error } = await exchangeCodeForSession(window.location.href);
          if (error) {
            console.error("exchangeCodeForSession error:", error);
            throw error;
          }
          console.log("Session établie via PKCE:", data?.session?.user?.email);
          setSuccess(true);
          setVerifying(false);
          toast.success("Email vérifié avec succès !", {
            description: "Finalisons votre inscription...",
          });
          setTimeout(() => navigate("/signup/profile"), 2500);
          return;
        }

        // Variante query string : ?token_hash=...&type=signup
        const queryTokenHash = searchParams.get("token_hash");
        const queryType = searchParams.get("type");
        if (queryTokenHash && queryType) {
          console.log("token_hash + type en query, verifyOtp...");
          const { data, error } = await verifyOtp({
            token_hash: queryTokenHash,
            type: queryType,
          }) as any;
          if (error) {
            console.error("VerifyOtp (query) error:", error);
            throw error;
          }
          console.log("VerifyOtp (query) successful:", data);
          setSuccess(true);
          setVerifying(false);
          toast.success("Email vérifié avec succès !", {
            description: "Finalisons votre inscription...",
          });
          setTimeout(() => navigate("/signup/profile"), 2500);
          return;
        }

        // Supabase utilise des hash fragments pour les tokens de confirmation
        // Format: #access_token=...&refresh_token=...&type=signup
        // OU Format simplifié: #access_token=<short_token>&type=signup (token de confirmation à échanger)
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        const tokenHash = hashParams.get("token_hash");
        const type = hashParams.get("type");
        const errorParam = hashParams.get("error");
        const errorDescription = hashParams.get("error_description");

        console.log("Hash params:", {
          accessToken,
          accessTokenLength: accessToken?.length,
          refreshToken: !!refreshToken,
          tokenHash,
          type,
          errorParam,
          errorDescription
        });

        // Vérifier s'il y a une erreur dans l'URL
        if (errorParam) {
          throw new Error(errorDescription || errorParam);
        }

        // Déterminer le type de token
        let hashToken = tokenHash || (accessToken && accessToken.length >= 32 ? accessToken : null);

        // Gérer le token_hash (format recommandé)
        if (hashToken) {
          console.log("Hash token found (length:", hashToken.length, "), using verifyOtp...");

          const { data, error } = await verifyOtp({
            token_hash: hashToken,
            type: 'signup',
          }) as any;

          if (error) {
            console.error("VerifyOtp error:", error);
            throw error;
          }

          console.log("VerifyOtp successful:", data);

          // Vérification réussie
          setSuccess(true);
          setVerifying(false);

          toast.success("Email vérifié avec succès !", {
            description: "Finalisons votre inscription..."
          });

          setTimeout(() => {
            // Redirect to signup profile to continue onboarding
            navigate("/signup/profile");
          }, 2500);

          return;
        }
        // Si le token est court (< 32 caractères), c'est un OTP numérique
        else if (accessToken && accessToken.length < 32) {
          console.log("Short OTP token detected...");

          // Pour les OTP numériques courts, on doit récupérer l'email
          const currentUser = await getUser();

          if (currentUser && !currentUser.email_confirmed_at) {
            console.log("Found unconfirmed user:", currentUser.email);

            // Vérifier avec email + token
            const { data, error } = await verifyOtp({
              email: currentUser!.email!,
              token: accessToken,
              type: 'signup',
            }) as any;

            if (error) {
              console.error("VerifyOtp error:", error);
              throw error;
            }

            console.log("VerifyOtp successful:", data);
          } else {
            // Pas d'utilisateur courant, le token seul ne suffit pas
            throw new Error("Session expirée. Veuillez vous reconnecter et demander un nouveau lien de vérification.");
          }

          // Vérification réussie
          setSuccess(true);
          setVerifying(false);

          toast.success("Email vérifié avec succès !", {
            description: "Finalisons votre inscription..."
          });

          setTimeout(() => {
            // Redirect to signup profile to continue onboarding
            navigate("/signup/profile");
          }, 2500);

          return;
        }

        // Si on a les tokens JWT complets, l'utilisateur est déjà vérifié et connecté
        if (accessToken && refreshToken) {
          console.log("Full JWT tokens found, setting session...");

          // Définir la session manuellement
          const { data: sessionData, error: sessionError } = await setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            console.error("Session error:", sessionError);
            throw sessionError;
          }

          console.log("Session set successfully:", sessionData);

          // Vérification réussie
          setSuccess(true);
          setVerifying(false);

          // Rediriger vers la connexion après 2 secondes
          toast.success("Email vérifié avec succès !", {
            description: "Finalisons votre inscription..."
          });

          setTimeout(() => {
            // Redirect to signup profile to continue onboarding
            navigate("/signup/profile");
          }, 2500);

          return;
        }

        // Si on arrive ici, pas de session confirmée et pas de tokens exploitables dans l'URL
        const hasQuery = window.location.search.length > 1;
        const hasHash = window.location.hash.length > 1;
        if (!hasQuery && !hasHash) {
          throw new Error(
            "Lien incomplet ou session introuvable : ouvrez le lien depuis le dernier email, dans le même navigateur que l'inscription (flux PKCE), ou redemandez un lien de confirmation."
          );
        }
        throw new Error("Lien de vérification invalide ou expiré");

      } catch (err: any) {
        console.error("Email verification error:", err);
        setVerifying(false);
        setSuccess(false);

        // Messages d'erreur en français
        let errorMessage = err.message || "Erreur lors de la vérification de l'email";

        if (
          err.message?.includes("expired") ||
          err.message?.includes("Token has expired") ||
          err.message?.includes("expiré")
        ) {
          errorMessage = "Le lien de vérification a expiré. Veuillez demander un nouveau lien.";
        } else if (err.message?.includes("invalid") || err.message?.includes("Invalid token")) {
          errorMessage = "Le lien de vérification est invalide.";
        } else if (err.message?.includes("already")) {
          errorMessage = "Cet email a déjà été vérifié.";
          // Si déjà vérifié, rediriger vers la page de connexion
          setTimeout(() => {
            navigate("/auth");
          }, 3000);
        }

        setError(errorMessage);
      }
    };

    handleEmailVerification();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex justify-center">
          <img src="/full-logo.png" alt="Logo Assurevo" className="h-8 w-auto" />
        </div>

        {/* Card */}
        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6">
          {verifying && (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <Loader2 className="w-16 h-16 text-primary animate-spin" />
              </div>
              <div>
                <h1 className="text-2xl font-light tracking-tight mb-2">
                  Vérification en cours...
                </h1>
                <p className="text-sm text-muted-foreground font-light">
                  Veuillez patienter pendant que nous vérifions votre adresse email.
                </p>
              </div>
            </div>
          )}

          {success && !verifying && (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <CheckCircle2 className="w-16 h-16 text-green-500" />
              </div>
              <div>
                <h1 className="text-2xl font-light tracking-tight mb-2">
                  Email vérifié !
                </h1>
                <p className="text-sm text-muted-foreground font-light">
                  Votre adresse email a été vérifiée avec succès.
                </p>
                <p className="text-sm text-primary font-light mt-2">
                  Redirection vers la suite de votre inscription...
                </p>
              </div>
            </div>
          )}

          {error && !verifying && !success && (
            <div className="space-y-6">
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <XCircle className="w-16 h-16 text-destructive" />
                </div>
                <div>
                  <h1 className="text-2xl font-light tracking-tight mb-2">
                    Erreur de vérification
                  </h1>
                  <p className="text-sm text-destructive font-light">
                    {error}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <Button
                  onClick={() => navigate("/auth")}
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal"
                >
                  Retour à la connexion
                </Button>
                <Button
                  onClick={() => navigate("/signup")}
                  variant="outline"
                  className="w-full py-6 rounded-lg font-normal"
                >
                  Créer un nouveau compte
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
