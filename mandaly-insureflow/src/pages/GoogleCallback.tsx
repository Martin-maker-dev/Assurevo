import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiPost } from "@/lib/apiClient";
import { toast } from "sonner";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";

export default function GoogleCallback() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        handleCallback();
    }, []);

    const handleCallback = async () => {
        try {
            const code = searchParams.get("code");
            const error = searchParams.get("error");

            console.log("OAuth Callback - Code reçu:", code ? "Oui" : "Non");
            console.log("OAuth Callback - URL actuelle:", window.location.href);

            if (error) {
                setStatus("error");
                setErrorMessage("Autorisation refusée par Google");
                toast.error("Connexion annulée");
                return;
            }

            if (!code) {
                setStatus("error");
                setErrorMessage("Code d'autorisation manquant");
                return;
            }

            const redirectUri = `${getAuthRedirectBaseUrl()}/auth/google/callback`;

            console.log("Appel de google-oauth-callback avec redirectUri:", redirectUri);

            const data = await apiPost("/google/oauth-callback", { code, redirectUri });

            console.log("Réponse:", data);
            console.log("Connexion réussie, refresh_token devrait être sauvegardé");
            setStatus("success");
            toast.success("Compte Google connecté avec succès !");

            // Rediriger vers les paramètres après 2 secondes
            setTimeout(() => {
                navigate("/parametres?tab=integrations");
            }, 2000);
        } catch (error) {
            console.error("Erreur lors du traitement du callback:", error);
            setStatus("error");
            setErrorMessage(error instanceof Error ? error.message : "Une erreur est survenue");
            toast.error("Erreur lors de la connexion à Google");
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <CardTitle>
                        {status === "loading" && "Connexion en cours..."}
                        {status === "success" && "Connexion réussie !"}
                        {status === "error" && "Erreur de connexion"}
                    </CardTitle>
                    <CardDescription>
                        {status === "loading" && "Veuillez patienter pendant que nous configurons votre compte Google"}
                        {status === "success" && "Votre compte Google a été connecté avec succès"}
                        {status === "error" && errorMessage}
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center space-y-4">
                    {status === "loading" && (
                        <Loader2 className="w-16 h-16 text-primary animate-spin" />
                    )}
                    {status === "success" && (
                        <>
                            <CheckCircle2 className="w-16 h-16 text-green-500" />
                            <p className="text-sm text-muted-foreground">
                                Redirection vers les paramètres...
                            </p>
                        </>
                    )}
                    {status === "error" && (
                        <>
                            <XCircle className="w-16 h-16 text-destructive" />
                            <Button onClick={() => navigate("/parametres")}>
                                Retour aux paramètres
                            </Button>
                        </>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
