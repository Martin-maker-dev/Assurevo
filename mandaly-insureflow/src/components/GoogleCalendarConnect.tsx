import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";
import { Calendar, CheckCircle2, XCircle } from "lucide-react";

export function GoogleCalendarConnect() {
    const [isConnected, setIsConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [connecting, setConnecting] = useState(false);

    useEffect(() => {
        checkConnection();
    }, []);

    const checkConnection = async () => {
        try {
            const user = await getUser();
            if (!user) return;

            const { data: profile } = await bff
                .from("profiles")
                .select("*")
                .eq("user_id", user.id)
                .single();

            setIsConnected(!!profile?.google_refresh_token);
        } catch (error) {
            console.error("Erreur lors de la vérification de la connexion:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleConnect = () => {
        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

        if (!clientId) {
            toast.error("Configuration Google manquante. Vérifiez que VITE_GOOGLE_CLIENT_ID est défini dans le .env");
            return;
        }

        const redirectUri = `${getAuthRedirectBaseUrl()}/auth/google/callback`;
        const scope = "https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events";

        // Construire l'URL d'autorisation OAuth et rediriger immédiatement
        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
            `client_id=${encodeURIComponent(clientId)}&` +
            `redirect_uri=${encodeURIComponent(redirectUri)}&` +
            `response_type=code&` +
            `scope=${encodeURIComponent(scope)}&` +
            `access_type=offline&` +
            `prompt=consent`;

        // Redirection immédiate vers Google OAuth
        window.location.href = authUrl;
    };

    const handleDisconnect = async () => {
        try {
            const user = await getUser();
            if (!user) return;

            const { error } = await bff
                .from("profiles")
                .update({ google_refresh_token: null })
                .eq("user_id", user.id);

            if (error) throw error;

            setIsConnected(false);
            toast.success("Compte Google déconnecté");
        } catch (error) {
            console.error("Erreur lors de la déconnexion:", error);
            toast.error("Erreur lors de la déconnexion");
        }
    };

    if (loading) {
        return <div>Chargement...</div>;
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-5 h-5" />
                    Google Calendar
                </CardTitle>
                <CardDescription>
                    Connectez votre compte Google pour créer automatiquement des événements avec Google Meet
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        {isConnected ? (
                            <>
                                <CheckCircle2 className="w-5 h-5 text-green-500" />
                                <div>
                                    <p className="font-medium">Connecté</p>
                                    <p className="text-sm text-muted-foreground">
                                        Votre compte Google est connecté
                                    </p>
                                </div>
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                    Actif
                                </Badge>
                            </>
                        ) : (
                            <>
                                <XCircle className="w-5 h-5 text-muted-foreground" />
                                <div>
                                    <p className="font-medium">Non connecté</p>
                                    <p className="text-sm text-muted-foreground">
                                        Connectez votre compte pour utiliser Google Meet
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                <div className="pt-4">
                    {isConnected ? (
                        <Button variant="outline" onClick={handleDisconnect}>
                            Déconnecter
                        </Button>
                    ) : (
                        <Button onClick={handleConnect}>
                            Connecter Google Calendar
                        </Button>
                    )}
                </div>

                {!isConnected && (
                    <div className="p-4 bg-muted rounded-lg space-y-2 text-sm">
                        <p className="font-medium">Fonctionnalités activées après connexion :</p>
                        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                            <li>Création automatique d'événements dans votre calendrier</li>
                            <li>Génération de liens Google Meet pour chaque rendez-vous</li>
                            <li>Synchronisation des rendez-vous</li>
                        </ul>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
