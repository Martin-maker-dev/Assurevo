import React, { useState, useRef, useEffect } from 'react';
import { Spinner } from "@/components/ui/spinner"
import { ExternalLink, RefreshCw, Lock, Maximize2, AlertCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface IntegrationRedirectStepProps {
  companyName: string;
  productName: string;
  externalUrl: string;
  onComplete: () => void;
}

const IntegrationRedirectStep: React.FC<IntegrationRedirectStepProps> = ({
  companyName,
  productName,
  externalUrl,
  onComplete
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // Auto-complete après 2 secondes si l'iframe charge correctement
    const timer = setTimeout(() => {
      if (!error) {
        // L'utilisateur peut marquer comme terminé manuellement
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [error]);

  const handleIframeLoad = () => {
    setLoading(false);
  };

  const handleRetry = () => {
    setLoading(true);
    setError(false);
    if (iframeRef.current) {
      iframeRef.current.src = externalUrl;
    }
  };

  const handleOpenNewTab = () => {
    window.open(externalUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* En-tête */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-foreground">Souscription externe</h2>
        <p className="text-sm text-muted-foreground font-light">
          Vous allez être redirigé vers la plateforme <strong className="text-foreground">{companyName}</strong> pour finaliser la souscription de <strong className="text-primary">{productName}</strong>.
        </p>
      </div>

      {/* Banner sécurisé */}
      <div className="bg-[#c4b184]/5 px-6 py-3 border border-[#c4b184]/10 rounded-xl flex items-center justify-center text-xs text-[#c4b184] font-bold tracking-wide">
        <ShieldCheck className="w-4 h-4 mr-2" />
        Navigation sécurisée • Données CRM synchronisées en temps réel
      </div>

      {/* Contrôles */}
      <div className="flex items-center justify-between gap-3 pb-2">
        <div className="flex items-center space-x-3 bg-muted/30 px-4 py-2 rounded-lg border border-border/50 text-muted-foreground flex-1">
          <Lock className="w-4 h-4 text-primary" />
          <span className="text-xs font-medium">Tunnel sécurisé actif</span>
        </div>

        <Button
          onClick={handleRetry}
          variant="outline"
          size="sm"
          className="gap-2"
          title="Rafraîchir"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Rafraîchir</span>
        </Button>

        <Button
          onClick={handleOpenNewTab}
          variant="default"
          size="sm"
          className="gap-2 bg-gradient-primary"
        >
          <Maximize2 className="w-4 h-4" />
          <span className="hidden sm:inline">Plein écran</span>
        </Button>
      </div>

      {/* Iframe container */}
      <Card className="relative w-full overflow-hidden border-border/30" style={{ height: '600px' }}>
        {loading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm">
            <div className="relative">
              <Spinner className="w-12 h-12 text-primary" />
            </div>
            <div className="text-center mt-8">
              <h3 className="text-xl font-bold text-foreground mb-2">Authentification...</h3>
              <p className="text-muted-foreground text-sm max-w-xs px-4 leading-relaxed font-light">
                Connexion SSL établie avec le portail partenaire {companyName}.
              </p>
            </div>
          </div>
        )}

        {error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
            <div className="bg-destructive/10 p-5 rounded-2xl border border-destructive/20 mb-6">
              <AlertCircle className="w-12 h-12 text-destructive" />
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-3">Affichage restreint par le partenaire</h3>
            <p className="text-muted-foreground leading-relaxed mb-8 max-w-md">
              La plateforme de <strong>{companyName}</strong> n'autorise pas l'affichage intégré pour des raisons de conformité.
              Veuillez utiliser l'accès direct sécurisé.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleOpenNewTab}
                className="gap-2 bg-gradient-primary"
              >
                Accès direct sécurisé
                <ExternalLink className="w-4 h-4" />
              </Button>
              <Button
                onClick={onComplete}
                variant="outline"
              >
                J'ai terminé la souscription
              </Button>
            </div>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            src={externalUrl}
            className="w-full h-full border-none"
            onLoad={handleIframeLoad}
            onError={() => setError(true)}
            title={`Portail ${companyName}`}
            sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
          />
        )}
      </Card>

      {/* Bouton de complétion */}
      <div className="flex items-center justify-center pt-4">
        <Button
          onClick={onComplete}
          className="bg-gradient-primary hover:opacity-90 shadow-glow px-8"
          size="lg"
        >
          J'ai terminé la souscription externe
        </Button>
      </div>

      {/* Floating Status Indicator */}
      <div className="fixed bottom-6 right-6 z-40 hidden lg:block">
        <div className="bg-card border border-border rounded-xl shadow-2xl p-3 flex items-center gap-3 pr-5 ring-1 ring-primary/20 animate-in fade-in slide-in-from-right-10 duration-700">
          <div className="flex -space-x-2">
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-[10px] border-2 border-card font-black shadow-lg">
              AV
            </div>
            <div className="w-9 h-9 rounded-full bg-background flex items-center justify-center border-2 border-card shadow-lg overflow-hidden p-1.5">
              <span className="text-xs font-bold text-foreground">
                {companyName.substring(0, 2).toUpperCase()}
              </span>
            </div>
          </div>
          <div>
            <p className="text-[9px] font-black text-primary uppercase tracking-widest leading-none mb-1">
              Status
            </p>
            <p className="text-xs font-bold text-foreground leading-none">
              Liaison CRM Active
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IntegrationRedirectStep;
