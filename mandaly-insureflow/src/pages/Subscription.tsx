import { Check, ShieldCheck, Zap, Star, Shield, Clock, MessageSquare, Crown, Loader2 } from "lucide-react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { apiPost } from "@/lib/apiClient";
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const Subscription = () => {
  const { toast } = useToast();
  const { role } = useUserRole();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    checkSubscription();
  }, []);

  // Handle canceled payment return from Stripe
  useEffect(() => {
    const canceled = searchParams.get('canceled');
    if (canceled === 'true') {
      toast({
        title: "Paiement annulé",
        description: "Votre paiement a été annulé. Vous pouvez réessayer quand vous le souhaitez.",
      });
      // Clean URL params
      setSearchParams({});
    }
  }, [searchParams, setSearchParams, toast]);

  const checkSubscription = async () => {
    try {
      const user = await getUser();
      if (!user) return;

      const { data } = await bff
        .from('subscriptions')
        .select('status')
        .eq('user_id', user.id)
        .maybeSingle();

      setIsSubscribed(data?.status === 'active' || data?.status === 'trialing');
    } catch (error) {
      console.error('Error checking subscription:', error);
    }
  };

  const handleSubscribe = async () => {
    try {
      setLoading(true);

      const user = await getUser();
      if (!user) {
        toast({
          title: "Erreur",
          description: "Vous devez être connecté pour vous abonner.",
          variant: "destructive",
        });
        return;
      }

      // Créer la session de paiement
      const data = await apiPost<{ url?: string }>('/stripe/checkout', {
        userId: user.id,
        email: user.email,
      });

      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error('No checkout URL received');
      }
    } catch (error: any) {
      console.error('Subscription error:', error);

      // Afficher le message d'erreur exact
      const errorMessage = error?.message || error?.error || 'Une erreur est survenue';

      toast({
        title: "Erreur lors de la création de l'abonnement",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const features = [
    "IA Assurance pour booster vos conversions",
    "Contrats & conseils générés instantanément",
    "CRM premium pour courtiers",
    "Signature électronique en 1 clic",
    "Leads centralisés et transformés",
    "Bordereaux automatiques",
    "Niveaux & récompenses basés sur votre production",
    "Support 24/24 — 7/7"
  ];

  // All roles can now access the subscription page
  return (
    <div className="container mx-auto p-6 max-w-3xl">
      <div className="max-w-5xl mx-auto space-y-8">

        {/* Header Section */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <Crown className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold text-primary">Abonnement Premium</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">
            Boostez votre activité de courtier
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Tous les outils professionnels dont vous avez besoin pour réussir et passer au niveau supérieur.
          </p>
        </div>

        {/* Main Pricing Card */}
        <Card className="relative overflow-hidden border-primary/20">
          {/* Glow Effect */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />

          {/* Social Proof Badge */}
          <div className="bg-gradient-to-r from-primary/90 to-primary py-3 text-center relative">
            <p className="text-sm font-semibold text-primary-foreground">
              Passe au niveau supérieur dès aujourd'hui
            </p>
          </div>

          <CardHeader className="text-center pb-8 pt-10 relative">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-primary/70 mx-auto mb-6 shadow-lg">
              <Zap className="w-10 h-10 text-primary-foreground" />
            </div>
            <h2 className="text-3xl font-bold mb-2">Assurevo Pro</h2>
            <p className="text-primary font-semibold uppercase tracking-wide text-sm">
              Dédié aux courtiers en assurance
            </p>

            <div className="mt-8 flex items-baseline justify-center gap-2">
              <span className="text-6xl font-bold">49,97 €</span>
              <div className="flex flex-col items-start">
                <span className="text-muted-foreground font-semibold">/mois</span>
                <span className="text-xs text-muted-foreground uppercase">sans engagement</span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-8 pb-10">
            {/* Features Grid */}
            <div className="space-y-6">
              <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wider text-center">
                Tout ce dont vous avez besoin :
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 mt-0.5">
                      <Check className="w-3 h-3 text-primary" strokeWidth={3} />
                    </div>
                    <span className="text-sm">{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA Button */}
            {isSubscribed ? (
              <Button
                size="lg"
                onClick={() => navigate('/parametres/abonnement')}
                className="w-full h-14 text-lg font-semibold group"
                variant="outline"
              >
                <Crown className="w-5 h-5 mr-2 group-hover:rotate-12 transition-transform" />
                Gérer mon abonnement
              </Button>
            ) : (
              <Button
                size="lg"
                onClick={handleSubscribe}
                disabled={loading}
                className="w-full h-14 text-lg font-semibold group"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Redirection...
                  </>
                ) : (
                  <>
                    S'inscrire maintenant
                    <ShieldCheck className="w-5 h-5 ml-2 group-hover:rotate-12 transition-transform" />
                  </>
                )}
              </Button>
            )}

            {/* Sub-CTA Features */}
            <div className="flex items-center justify-center flex-wrap gap-6 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                Annuler à tout moment
              </span>
              <span className="flex items-center gap-1.5">
                <Star className="w-4 h-4" />
                Satisfaction garantie
              </span>
              <span className="flex items-center gap-1.5">
                <Shield className="w-4 h-4" />
                Paiement sécurisé
              </span>
            </div>

            {/* Payment Info */}
            <div className="pt-6 border-t text-center">
              <p className="text-xs text-muted-foreground">
                Paiement sécurisé par Stripe • Facturation automatique mensuelle
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Social Proof Section */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="flex -space-x-2">
                {[1, 2, 3, 4].map((i) => (
                  <img
                    key={i}
                    src={`https://i.pravatar.cc/100?img=${i + 10}`}
                    alt="User"
                    className="w-10 h-10 rounded-full border-2 border-background object-cover shadow-md"
                  />
                ))}
                <div className="w-10 h-10 rounded-full bg-muted border-2 border-background flex items-center justify-center text-xs font-semibold text-muted-foreground shadow-md">
                  +279
                </div>
              </div>

              <div>
                <p className="font-semibold mb-2">
                  <span className="text-primary">279 courtiers</span> ont rejoint Assurevo cette semaine
                </p>
                <div className="flex items-center justify-center gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  ))}
                  <span className="ml-2 font-bold">4,8 / 5</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  basé sur plus de 75 avis clients certifiés
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Trust Badges */}
        <div className="flex items-center justify-center flex-wrap gap-8 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-success" />
            <span className="font-medium">Paiement sécurisé</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            <span className="font-medium">Sans engagement</span>
          </div>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-accent" />
            <span className="font-medium">Support 7j/7</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Subscription;
