import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Crown, AlertTriangle, CheckCircle, ExternalLink, Loader2 } from "lucide-react";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "sonner";
import { apiPost } from "@/lib/apiClient";

interface SubscriptionStatusCardProps {
  userId?: string;
}

/**
 * SubscriptionStatusCard - Affiche le statut détaillé de l'abonnement
 *
 * Gère les cas suivants:
 * - Abonnement actif normal
 * - Abonnement actif avec annulation programmée (préavis)
 * - Période d'essai
 * - Pas d'abonnement
 */
export const SubscriptionStatusCard = (_props: SubscriptionStatusCardProps) => {
  const navigate = useNavigate();
  const [redirecting, setRedirecting] = useState(false);
  const {
    status,
    isLoading,
    subscription,
    isCanceling,
    cancelAt,
    daysUntilCancellation,
  } = useSubscriptionStatus();

  const redirectToStripePortal = async () => {
    try {
      setRedirecting(true);

      const data = await apiPost<{ url?: string }>('/stripe/portal');

      if (data?.url) {
        window.open(data.url, '_blank');
        toast.success("Le portail de gestion s'ouvre dans un nouvel onglet");
      } else {
        throw new Error('Aucune URL de portail reçue');
      }
    } catch (error) {
      console.error('Erreur redirection portail:', error);
      toast.error("Impossible d'accéder au portail de gestion. Veuillez réessayer.");
    } finally {
      setRedirecting(false);
    }
  };

  const formatDate = (date: Date | null) => {
    if (!date) return '';
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  // Abonnement actif avec annulation programmée
  if (isCanceling && cancelAt) {
    return (
      <Card className="border-amber-500/50 bg-amber-500/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                Abonnement en cours d'annulation
              </CardTitle>
              <CardDescription>
                Votre abonnement prendra fin le {formatDate(cancelAt)}
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
              {daysUntilCancellation} jour{daysUntilCancellation !== 1 ? 's' : ''} restant{daysUntilCancellation !== 1 ? 's' : ''}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <p className="text-sm text-amber-700 dark:text-amber-300">
              Vous conservez l'acc?s complet ? toutes les fonctionnalités jusqu'au {formatDate(cancelAt)}.
              Apr?s cette date, votre compte sera d?sactiv?.
            </p>
          </div>

          <div className="flex gap-3">
            <Button
              variant="default"
              onClick={redirectToStripePortal}
              disabled={redirecting}
              className="flex-1"
            >
              {redirecting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Redirection...
                </>
              ) : (
                <>
                  Annuler la résiliation
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={redirectToStripePortal}
              disabled={redirecting}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Gèrer
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Abonnement actif normal
  if (status === 'active') {
    const nextPaymentDate = subscription?.current_period_end
      ? new Date(subscription.current_period_end)
      : null;

    return (
      <Card className="border-green-500/50 bg-green-500/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                Abonnement Actif
              </CardTitle>
              <CardDescription>
                Votre abonnement est actif</CardDescription>
            </div>
            <Badge className="bg-green-500 hover:bg-green-600">
              Actif
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {nextPaymentDate && (
            <p className="text-sm text-muted-foreground">
              Prochain paiement le {formatDate(nextPaymentDate)}
            </p>
          )}

          <Button
            variant="outline"
            onClick={redirectToStripePortal}
            disabled={redirecting}
            className="w-full"
          >
            {redirecting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Redirection...
              </>
            ) : (
              <>
                <ExternalLink className="w-4 h-4 mr-2" />
                Gèrer mon abonnement
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Période d'essai
  if (status === 'trialing') {
    const trialEndDate = subscription?.current_period_end
      ? new Date(subscription.current_period_end)
      : null;

    return (
      <Card className="border-blue-500/50 bg-blue-500/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-blue-500" />
                Période d'essai
              </CardTitle>
              <CardDescription>
                Profitez de toutes les fonctionnalités gratuitement
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30">
              Essai gratuit
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {trialEndDate && (
            <p className="text-sm text-muted-foreground">
              Votre essai se termine le {formatDate(trialEndDate)}
            </p>
          )}

          <Button
            onClick={() => navigate('/abonnement')}
            className="w-full"
          >
            <Crown className="w-4 h-4 mr-2" />
            Souscrire maintenant
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Pas d'abonnement ou abonnement expiré
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-muted-foreground" />
              Mon Abonnement
            </CardTitle>
            <CardDescription>
              Débloquez toutes les fonctionnalités premium
            </CardDescription>
          </div>
          <Badge variant="outline">
            Inactif
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Vous n'avez pas d'abonnement actif. Souscrivez pour accéder ? toutes les fonctionnalités.
        </p>

        <Button
          onClick={() => navigate('/abonnement')}
          className="w-full"
        >
          <Crown className="w-4 h-4 mr-2" />
          Découvrir les offres
        </Button>
      </CardContent>
    </Card>
  );
};
