import { GraduationCap, Clock, Mail } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const Training = () => {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-gradient-to-br from-background via-background to-muted/20">
      <div className="w-full max-w-2xl animate-fade-in">
        {/* Main Card */}
        <Card className="border-2 border-muted-foreground/20 shadow-lg">
          <CardHeader className="space-y-6 pb-8">
            {/* Icon with animation */}
            <div className="flex justify-center">
              <div className="p-4 rounded-full bg-primary/10 mb-4">
                <GraduationCap className="w-12 h-12 text-primary animate-bounce" />
              </div>
            </div>

            {/* Title and description */}
            <div className="space-y-3 text-center">
              <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">
                Centre de Formation
              </h1>
              <p className="text-xl text-muted-foreground">
                Bientôt disponible
              </p>
              <CardDescription className="text-base">
                Nous préparons actuellement un centre de formation complet avec des modules vidéo experts pour vous aider à développer vos compétences en assurance et en vente.
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        {/* Footer note */}
        <p className="text-center text-xs text-muted-foreground mt-6">
          Merci de votre patience. Nous travaillons dur pour vous offrir les meilleures formations.
        </p>
      </div>
    </div>
  );
};

export default Training;
