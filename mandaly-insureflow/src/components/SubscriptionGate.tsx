import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Lock, AlertTriangle, X } from "lucide-react";
import { Button } from "./ui/button";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";

interface SubscriptionGateProps {
  children: ReactNode;
}

/**
 * SubscriptionGate - Composant de paywall pour l'accès à la plateforme
 *
 * Bloque l'accès au contenu pour les utilisateurs sans abonnement actif.
 * Utilise le hook useSubscriptionStatus pour la synchronisation temps réel.
 *
 * Règles d'accès:
 * - status === 'active' → contenu visible
 * - status === 'canceled', 'inactive', ou null → contenu flouté + CTA
 *
 * Note: Le support de 'trialing' est maintenu pour compatibilité avec d'anciens abonnements,
 * mais les nouveaux utilisateurs n'auront plus de période d'essai.
 *
 * Messages:
 * - Nouvel utilisateur (pas d'abonnement) : "Veuillez prendre un abonnement pour accéder à la plateforme"
 * - Abonnement expiré : "Votre abonnement n'est plus actif. Veuillez vous réabonner pour continuer."
 */
export const SubscriptionGate = ({ children }: SubscriptionGateProps) => {
  const { isSubscribed, status, isLoading, subscription, refetch, isCanceling, cancelAt, daysUntilCancellation } = useSubscriptionStatus();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Force refetch on mount and when returning from payment flow
  useEffect(() => {
    const success = searchParams.get('success');
    if (success === 'true') {
      console.log('[SubscriptionGate] Detected success param, forcing refetch');
      refetch();
    }
  }, [searchParams, refetch]);

  // Bypass paywall in development, on the dedicated Vercel dev host, or when explicitly enabled
  const assurevoDevHost =
    typeof window !== "undefined" &&
    window.location.hostname === "assurevo-dev.vercel.app";
  const bypassSubscription =
    import.meta.env.DEV ||
    import.meta.env.VITE_BYPASS_SUBSCRIPTION === "true" ||
    assurevoDevHost;

  if (bypassSubscription) {
    return <>{children}</>;
  }

  // Loading state
  if (isLoading || isSubscribed === null) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Not subscribed - show blurred content with paywall
  if (!isSubscribed) {
    // Determine message based on whether user had a subscription before
    const hasExpiredSubscription = status === 'canceled' || status === 'inactive';

    const heading = hasExpiredSubscription
      ? "Votre abonnement n'est plus actif"
      : "Accès à la plateforme réservé aux abonnés";

    const message = hasExpiredSubscription
      ? "Veuillez vous réabonner pour continuer."
      : "Veuillez prendre un abonnement pour accéder à la plateforme.";

    const ctaText = hasExpiredSubscription
      ? "Réactiver mon abonnement"
      : "S'abonner maintenant";

    const overlay = (
      <div className="fixed inset-0 z-[9999] bg-background/85 backdrop-blur-sm flex flex-col items-center justify-start pt-32 px-6">
          {/* Lock icon with glow effect */}
          <div className="mb-12 animate-fade-in">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
              <Lock className="relative w-16 h-16 text-primary" strokeWidth={1.5} />
            </div>
          </div>

          {/* Paywall text */}
          <div className="text-center space-y-6 max-w-md animate-fade-in" style={{ animationDelay: '0.1s' }}>
            <h2 className="text-3xl font-light text-foreground tracking-tight">
              {heading}
            </h2>

            <p className="text-muted-foreground text-base font-light leading-relaxed">
              {message}
            </p>

            {/* Show subscription details if expired */}
            {hasExpiredSubscription && subscription?.current_period_end && (
              <p className="text-sm text-muted-foreground/70">
                Votre abonnement a expiré le{' '}
                {new Date(subscription.current_period_end).toLocaleDateString('fr-FR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}

            {/* CTA Button */}
            <div className="pt-8 flex flex-col gap-4 items-center">
              <Button
                size="lg"
                className="px-8 h-12 bg-primary hover:bg-primary/90 text-base font-medium transition-all hover:scale-105 shadow-lg"
                onClick={() => navigate('/abonnement')}
              >
                {ctaText}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="px-8 h-12 text-base font-medium transition-all hover:scale-105 shadow"
                onClick={() => window.open('https://cal.com/rayan-assurevo/demo-assurevo-30-min', '_blank')}
              >
                Réserver une démo
              </Button>
            </div>

            {/* Additional info */}
            <p className="text-xs text-muted-foreground/60 pt-4">
              Sans engagement • Annulez à tout moment
            </p>
          </div>
      </div>
    );

    return (
      <div className="relative min-h-screen overflow-hidden">
        {/* Keep page mounted in background while blocking interaction */}
        <div className="pointer-events-none select-none opacity-100" aria-hidden="true">
          {children}
        </div>
        {createPortal(overlay, document.body)}
      </div>
    );
  }

  // Format date helper
  const formatDate = (date: Date | null) => {
    if (!date) return '';
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Subscribed (active or trialing) - show content with optional cancellation banner
  return (
    <>
      {/* Cancellation warning banner */}
      {isCanceling && cancelAt && !bannerDismissed && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-3">
          <div className="container mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
              <p className="text-sm text-amber-700 dark:text-amber-300">
                <span className="font-medium">Votre abonnement se termine le {formatDate(cancelAt)}</span>
                {daysUntilCancellation !== null && (
                  <span className="text-amber-600 dark:text-amber-400"> (dans {daysUntilCancellation} jour{daysUntilCancellation !== 1 ? 's' : ''})</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-amber-500/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
                onClick={() => navigate('/parametres/abonnement')}
              >
                Conserver mon abonnement
              </Button>
              <button
                onClick={() => setBannerDismissed(true)}
                className="p-1 rounded-md hover:bg-amber-500/20 text-amber-600 dark:text-amber-400"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
      {children}
    </>
  );
};
