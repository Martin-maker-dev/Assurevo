import { useMemo } from "react";
import { bff } from "@/lib/bff/client";
import { useQuery } from "@tanstack/react-query";
import { useUserRole } from "./useUserRole";

export interface Subscription {
  id: string;
  user_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  status: 'active' | 'trialing' | 'canceled' | 'inactive';
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  cancel_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UseSubscriptionStatusReturn {
  /** Whether the user has an active subscription (true) or not (false). null during loading. */
  isSubscribed: boolean | null;
  /** Current subscription status: 'active', 'trialing', 'canceled', 'inactive', or null if loading */
  status: 'active' | 'trialing' | 'canceled' | 'inactive' | null;
  /** Loading state */
  isLoading: boolean;
  /** Whether the user can access the platform (active OR trialing) */
  canAccessPlatform: boolean;
  /** Full subscription object or null */
  subscription: Subscription | null;
  /** Manually refetch subscription status */
  refetch: () => Promise<void>;
  /** Whether the subscription is scheduled for cancellation (active but will end) */
  isCanceling: boolean;
  /** Date when the subscription will be canceled (null if not canceling) */
  cancelAt: Date | null;
  /** Number of days until cancellation (null if not canceling) */
  daysUntilCancellation: number | null;
}

/**
 * Hook centralisé pour la gestion de l'état d'abonnement
 *
 * Fonctionnalités:
 * - Récupération du statut d'abonnement via l'API BFF
 * - Rafraîchissement périodique (plus de Realtime navigateur)
 * - Cache React Query pour éviter requêtes répétées
 * - Gestion des cas limites (pas d'enregistrement, etc.)
 *
 * Règles d'accès:
 * - status === 'active' OU 'trialing' → accès complet
 * - status === 'canceled', 'inactive', ou null → accès bloqué
 */
export const useSubscriptionStatus = (): UseSubscriptionStatusReturn => {
  const { userId, loading: userLoading } = useUserRole();

  const queryKey = useMemo(() => ['subscription', userId], [userId]);

  const { data: subscription, isLoading: queryLoading, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!userId) {
        return null;
      }

      const { data, error } = await bff
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching subscription:', error);
        throw error;
      }

      return data as Subscription | null;
    },
    enabled: !!userId && !userLoading,
    // Stale time: 0 - always refetch to ensure fresh data after payment
    staleTime: 0,
    // Cache time: 30 seconds - short cache to handle rapid status changes
    gcTime: 30000,
    // Refetch on window focus to catch subscription changes
    refetchOnWindowFocus: true,
    refetchInterval: 12_000,
  });

  const isLoading = userLoading || queryLoading;

  // Determine subscription status
  const status = subscription?.status || null;
  const isSubscribed = status === 'active' || status === 'trialing';
  const canAccessPlatform = isSubscribed;

  // Determine cancellation status
  // User is "canceling" if subscription is active but scheduled to end
  const isCanceling = Boolean(
    subscription?.cancel_at_period_end &&
    (status === 'active' || status === 'trialing')
  );

  // Get the cancellation date (memoized to avoid recalculation)
  const cancelAt = useMemo(() => {
    if (subscription?.cancel_at) {
      return new Date(subscription.cancel_at);
    }
    if (subscription?.current_period_end && isCanceling) {
      return new Date(subscription.current_period_end);
    }
    return null;
  }, [subscription?.cancel_at, subscription?.current_period_end, isCanceling]);

  // Calculate days until cancellation
  const daysUntilCancellation = useMemo(() => {
    if (!cancelAt || !isCanceling) return null;
    const now = new Date();
    const diffTime = cancelAt.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  }, [cancelAt, isCanceling]);

  return {
    isSubscribed: isLoading ? null : isSubscribed,
    status,
    isLoading,
    canAccessPlatform,
    subscription,
    refetch: async () => {
      await refetch();
    },
    isCanceling,
    cancelAt,
    daysUntilCancellation,
  };
};
