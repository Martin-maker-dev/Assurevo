import { Card, CardContent } from "@/components/ui/card";
import { bff } from "@/lib/bff/client";
import { Button } from "@/components/ui/button";
import { Loader2, AlertCircle, Crown, ExternalLink, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUserRole } from "@/hooks/useUserRole";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiPost } from "@/lib/apiClient";

const SubscriptionManagement = () => {
  const { toast } = useToast();
  const { userId } = useUserRole();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [subscription, setSubscription] = useState<any>(null);

  useEffect(() => {
    checkSubscription();
  }, [userId]);

  const checkSubscription = async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      // Check if user has a subscription
      const { data, error } = await bff
        .from('subscriptions')
        .select('status, stripe_customer_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) throw error;

      setSubscription(data);

      // If user has Stripe customer ID, redirect to portal
      // Otherwise, show trial info or redirect to subscribe
      if (data?.stripe_customer_id && ['active', 'trialing'].includes(data.status)) {
        await redirectToStripePortal();
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error checking subscription:', error);
      setLoading(false);
    }
  };

  const redirectToStripePortal = async () => {
    try {
      setRedirecting(true);

      const data = await apiPost<{ url?: string }>('/stripe/portal');

      if (data?.url) {
        // Redirect to Stripe Customer Portal in a new tab
        window.open(data.url, '_blank');

        // Show success message
        toast({
          title: "Redirection vers Stripe",
          description: "Le portail de gestion s'ouvre dans un nouvel onglet.",
        });

        // Redirect back to settings after a short delay
        setTimeout(() => {
          navigate('/parametres');
        }, 2000);
      } else {
        throw new Error('No portal URL received');
      }
    } catch (error) {
      console.error('Error redirecting to portal:', error);
      toast({
        title: "Erreur",
        description: "Impossible d'accéder au portail de gestion. Veuillez réessayer.",
        variant: "destructive",
      });
      setRedirecting(false);
    }
  };

  if (loading || redirecting) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen space-y-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <div className="text-center space-y-2">
          <h3 className="text-xl font-semibold">
            {redirecting ? "Redirection en cours..." : "Chargement..."}
          </h3>
          {redirecting && (
            <p className="text-muted-foreground">
              Ouverture du portail de gestion Stripe
            </p>
          )}
        </div>
      </div>
    );
  }

  // User is on trial (no Stripe customer yet)
  if (subscription?.status === 'trialing' && !subscription?.stripe_customer_id) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Période d'essai gratuite</h1>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">
            Vous bénéficiez actuellement de 7 jours d'essai gratuit
          </p>
        </div>

        <Card className="mb-6">
          <CardContent className="py-12 text-center space-y-4">
            <Clock className="w-12 h-12 mx-auto text-primary" />
            <div>
              <h3 className="text-xl font-semibold mb-2">Essai gratuit actif</h3>
              <p className="text-muted-foreground mb-6">
                Profitez de toutes les fonctionnalités pendant 7 jours, sans engagement.
                <br />
                Pour continuer après l'essai, vous devrez souscrire à un abonnement.
              </p>
              <div className="flex gap-3 justify-center">
                <Button onClick={() => navigate('/abonnement')}>
                  <Crown className="w-4 h-4 mr-2" />
                  Souscrire maintenant
                </Button>
                <Button variant="outline" onClick={() => navigate('/parametres')}>
                  Retour aux paramètres
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-accent/50">
          <CardContent className="py-6">
            <p className="text-sm text-muted-foreground mb-2">
              💡 <strong>Bon à savoir :</strong>
            </p>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
              <li>Aucune carte bancaire requise pendant l'essai</li>
              <li>Annulation possible à tout moment</li>
              <li>Accès complet à toutes les fonctionnalités</li>
              <li>Essai gratuit de 7 jours • Sans engagement</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    );
  }

  // User has no subscription at all
  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Gérer mon abonnement</h1>
        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">
          Accédez au portail Stripe pour gérer votre abonnement
        </p>
      </div>

      <Card className="mb-6">
        <CardContent className="py-12 text-center space-y-4">
          <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground" />
          <div>
            <h3 className="text-xl font-semibold mb-2">Aucun abonnement actif</h3>
            <p className="text-muted-foreground mb-6">
              Vous n'avez pas d'abonnement actif pour le moment.
            </p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => navigate('/abonnement')}>
                <Crown className="w-4 h-4 mr-2" />
                Découvrir nos offres
              </Button>
              <Button variant="outline" onClick={() => checkSubscription()}>
                <ExternalLink className="w-4 h-4 mr-2" />
                Réessayer
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SubscriptionManagement;
