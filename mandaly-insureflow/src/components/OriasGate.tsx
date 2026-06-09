import { ReactNode, useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Lock } from "lucide-react";
import { Button } from "./ui/button";

interface OriasGateProps {
  children: ReactNode;
}

export const OriasGate = ({ children }: OriasGateProps) => {
  const [hasOrias, setHasOrias] = useState<boolean | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    checkOriasNumber();
  }, []);

  const checkOriasNumber = async () => {
    try {
      const user = await getUser();
      if (!user) {
        setHasOrias(false);
        return;
      }

      const { data, error } = await bff
        .from('profiles')
        .select('orias_number')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.error('Error checking ORIAS number:', error);
        setHasOrias(false);
        return;
      }

      // User has ORIAS if the field is not null and not empty
      setHasOrias(!!data?.orias_number && data.orias_number.trim() !== '');
    } catch (error) {
      console.error('Error:', error);
      setHasOrias(false);
    }
  };

  // Loading state
  if (hasOrias === null) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // No ORIAS number - show lock overlay
  if (!hasOrias) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        {/* Blurred content in background */}
        <div className="blur-sm pointer-events-none select-none opacity-30">
          {children}
        </div>

        {/* ORIAS requirement overlay */}
        <div className="absolute inset-0 bg-background/60 backdrop-blur-md flex flex-col items-center justify-start pt-32 px-6">
          {/* Lock icon */}
          <div className="mb-12 animate-fade-in">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
              <Lock className="relative w-12 h-12 text-primary" strokeWidth={1.5} />
            </div>
          </div>

          {/* ORIAS requirement text */}
          <div className="text-center space-y-6 max-w-md animate-fade-in" style={{ animationDelay: '0.1s' }}>
            <h2 className="text-3xl font-light text-foreground tracking-tight">
              Numéro ORIAS requis
              <br />
              <span className="font-semibold">pour accéder à la facturation</span>
            </h2>

            <p className="text-muted-foreground text-base font-light leading-relaxed">
              Veuillez renseigner votre numéro ORIAS dans vos paramètres pour accéder à vos bordereaux de commissions
            </p>

            {/* CTA */}
            <div className="pt-8">
              <Button
                size="lg"
                className="px-8 h-12 bg-primary hover:bg-primary/90 text-base font-medium transition-all hover:scale-105"
                onClick={() => navigate('/parametres')}
              >
                Aller aux Paramètres
              </Button>
            </div>

            {/* Info supplémentaire */}
            <div className="pt-4 text-sm text-muted-foreground/70">
              <p>Le numéro ORIAS est obligatoire pour la gestion des bordereaux de commissions</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Has ORIAS - show content normally
  return <>{children}</>;
};
