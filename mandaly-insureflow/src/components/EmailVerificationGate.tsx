import { useState, useEffect } from "react";
import { getUser, resend, signOut } from "@/lib/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { User } from "@supabase/supabase-js";

interface EmailVerificationGateProps {
  children: React.ReactNode;
}

export const EmailVerificationGate = ({ children }: EmailVerificationGateProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const user = await getUser();
      setUser(user);
    } catch (error) {
      console.error('Error checking user:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user?.email) return;

    setResending(true);
    try {
      await resend(user.email, 'signup');

      toast.success('Email de vérification renvoyé !', {
        description: 'Vérifiez votre boîte mail et vos spams.'
      });
    } catch (error: any) {
      toast.error('Erreur lors de l\'envoi de l\'email', {
        description: error.message
      });
    } finally {
      setResending(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    await checkUser();

    // Check if email is now confirmed
    const refreshedUser = await getUser();
    if (refreshedUser?.email_confirmed_at) {
      toast.success('Email vérifié !', {
        description: 'Vous pouvez maintenant accéder à l\'application.'
      });
      window.location.reload(); // Reload to update app state
    } else {
      toast.info('Email non encore vérifié', {
        description: 'Vérifiez votre boîte mail et cliquez sur le lien de confirmation.'
      });
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // If user is not logged in, let the ProtectedRoute handle it
  if (!user) {
    return <>{children}</>;
  }

  // If email is confirmed, render children
  if (user.email_confirmed_at) {
    return <>{children}</>;
  }

  // Email not confirmed - show verification gate
  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">Vérifiez votre email</CardTitle>
          <CardDescription>
            Un email de vérification a été envoyé à
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-3 bg-muted rounded-lg text-center">
            <p className="font-medium text-foreground">{user.email}</p>
          </div>

          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              Veuillez cliquer sur le lien dans l'email pour activer votre compte.
            </p>
            <p>
              Si vous ne voyez pas l'email, vérifiez votre dossier spam.
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-4">
            <Button
              onClick={handleRefresh}
              variant="default"
              className="w-full"
              disabled={loading}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              J'ai vérifié mon email
            </Button>

            <Button
              onClick={handleResendVerification}
              variant="outline"
              className="w-full"
              disabled={resending}
            >
              {resending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Envoi en cours...
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 mr-2" />
                  Renvoyer l'email
                </>
              )}
            </Button>

            <Button
              onClick={async () => {
                await signOut();
                window.location.href = '/auth';
              }}
              variant="ghost"
              className="w-full text-muted-foreground"
            >
              Se déconnecter
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
