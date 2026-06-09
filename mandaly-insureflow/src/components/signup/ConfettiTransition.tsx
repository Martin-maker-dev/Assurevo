import { useEffect, useState } from "react";
import Confetti from "react-confetti";
import { useWindowSize } from "@/hooks/use-window-size";
import { Sparkles, Check } from "lucide-react";

interface ConfettiTransitionProps {
  onComplete: () => void;
}

const steps = [
  { id: 1, text: "Création de votre profil...", completedText: "Profil créé" },
  { id: 2, text: "Configuration de votre dashboard...", completedText: "Dashboard configuré" },
  { id: 3, text: "Préparation de votre pipeline...", completedText: "Pipeline prêt" },
];

export const ConfettiTransition = ({ onComplete }: ConfettiTransitionProps) => {
  const { width, height } = useWindowSize();
  const [currentStep, setCurrentStep] = useState(0);
  const [showFinalMessage, setShowFinalMessage] = useState(false);

  useEffect(() => {
    const stepDuration = 800;

    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < steps.length - 1) {
          return prev + 1;
        }
        clearInterval(interval);
        setTimeout(() => {
          setShowFinalMessage(true);
          setTimeout(onComplete, 1000);
        }, stepDuration);
        return prev;
      });
    }, stepDuration);

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
      <Confetti
        width={width}
        height={height}
        recycle={false}
        numberOfPieces={500}
        gravity={0.3}
        colors={[
          "hsl(38, 40%, 62%)", // primary gold
          "hsl(142, 71%, 45%)", // success green
          "hsl(38, 92%, 50%)", // warning amber
          "hsl(0, 0%, 98%)", // foreground
        ]}
      />

      <div className="glass-card border-border/30 rounded-2xl p-12 max-w-md space-y-8 animate-fade-in">
        {!showFinalMessage ? (
          <>
            {/* Icon with glow */}
            <div className="relative mx-auto w-20 h-20">
              <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
              <div className="relative w-full h-full rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Sparkles className="w-10 h-10 text-primary" />
              </div>
            </div>

            {/* Title */}
            <h2 className="text-4xl font-light tracking-tight text-center">
              <span className="text-primary">Votre espace</span> est prêt !
            </h2>

            {/* Steps */}
            <div className="space-y-3">
              {steps.map((step, index) => (
                <div
                  key={step.id}
                  className={`text-base transition-all duration-300 flex items-center gap-3 ${
                    index <= currentStep ? "opacity-100" : "opacity-0"
                  }`}
                >
                  {index < currentStep ? (
                    <>
                      <Check className="w-5 h-5 text-green-400 flex-shrink-0" />
                      <span className="text-green-400 font-light">
                        {step.completedText}
                      </span>
                    </>
                  ) : index === currentStep ? (
                    <>
                      <div className="w-5 h-5 rounded-full border-2 border-primary/50 border-t-primary animate-spin flex-shrink-0" />
                      <span className="text-muted-foreground font-light">
                        {step.text}
                      </span>
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center space-y-4">
            <h2 className="text-4xl font-light text-primary animate-scale-in">
              C'est parti ! 🚀
            </h2>
            <p className="text-sm text-muted-foreground font-light">
              Vous allez être redirigé vers la suite...
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
