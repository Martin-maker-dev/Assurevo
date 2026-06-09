import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getUser, updateUserMeta } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ChevronLeft, Loader2 } from "lucide-react";

type QuestionStep = 1 | 2 | 3;

const QUESTION_ONE_OPTIONS = [
  "Je saisis tout à la main sur Excel — c'est une perte de temps énorme",
  "Je n'arrive pas à faire un bilan patrimonial propre pour mes clients",
  "Je n'arrive pas à gérer les commissions de mes mandataires",
  "J'ai aucune visibilité claire sur mes revenus récurrents",
] as const;

const QUESTION_TWO_OPTIONS = [
  "Moins d'1h — j'ai bien optimisé mon process",
  "Entre 2h et 4h — c'est acceptable mais ça me pèse",
  "Entre 5h et 8h — je perds une journée entière par semaine là-dessus",
  "Plus de 8h — c'est incontrôlable, je suis débordé(e)",
] as const;

const QUESTION_THREE_OPTIONS = [
  "Bouche à oreille",
  "LinkedIn",
  "Google",
  "Réseaux sociaux",
  "Autre",
] as const;

const SignupStep2 = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionStep>(1);
  const [answerOne, setAnswerOne] = useState("");
  const [answerTwo, setAnswerTwo] = useState("");
  const [answerThree, setAnswerThree] = useState("");
  const totalSteps = 4;

  useEffect(() => {
    const checkAuth = async () => {
      const user = await getUser();
      if (!user) {
        navigate("/signup");
        return;
      }
      const userMetadata = user.user_metadata ?? {};
      if (typeof userMetadata.survey_q1 === "string") {
        setAnswerOne(userMetadata.survey_q1);
      }
      if (typeof userMetadata.survey_q2 === "string") {
        setAnswerTwo(userMetadata.survey_q2);
      }
      if (typeof userMetadata.survey_q3 === "string") {
        setAnswerThree(userMetadata.survey_q3);
      }
      setChecking(false);
    };
    checkAuth();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentQuestion === 1 && !answerOne) {
      toast.error("Veuillez sélectionner une réponse");
      return;
    }
    if (currentQuestion === 2 && !answerTwo) {
      toast.error("Veuillez sélectionner une réponse");
      return;
    }

    if (currentQuestion < 3) {
      setCurrentQuestion((prev) => (prev + 1) as QuestionStep);
      return;
    }

    if (!answerThree) {
      toast.error("Veuillez sélectionner une réponse");
      return;
    }

    setLoading(true);
    try {
      await updateUserMeta({
        data: {
          survey_q1: answerOne,
          survey_q2: answerTwo,
          survey_q3: answerThree,
        },
      });

      navigate("/cabinet", { replace: true });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Erreur lors de l'enregistrement";
      toast.error("Impossible d'enregistrer vos réponses", {
        description: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    if (currentQuestion > 1) {
      setCurrentQuestion((prev) => (prev - 1) as QuestionStep);
    }
  };

  const canSubmit =
    (currentQuestion === 1 && Boolean(answerOne)) ||
    (currentQuestion === 2 && Boolean(answerTwo)) ||
    (currentQuestion === 3 && Boolean(answerThree));

  if (checking) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-8">
        <div className="flex justify-start">
          <div className="flex items-center gap-2">
            <img src="/full-logo.png" alt="Logo Assurevo" className="h-6 w-auto" />
          </div>
        </div>

        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-6">
          {currentQuestion > 1 && (
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Retour
            </button>
          )}

          <div className="space-y-2">
            <p className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Question {currentQuestion} sur 3
            </p>
            {currentQuestion === 1 && (
              <h1 className="text-4xl font-light tracking-tight">
                C'est quoi ta vraie problématique aujourd'hui ?
              </h1>
            )}
            {currentQuestion === 2 && (
              <>
                <h1 className="text-4xl font-light tracking-tight">
                  Combien d'heures par semaine tu passes sur des tâches administratives ?
                </h1>
                <p className="text-sm text-muted-foreground font-light">
                  Saisie, vérification, relances, rapprochements... tout compris.
                </p>
              </>
            )}
            {currentQuestion === 3 && (
              <h1 className="text-4xl font-light tracking-tight">
                Comment avez-vous entendu parler de nous ?
              </h1>
            )}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {currentQuestion === 1 &&
              QUESTION_ONE_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setAnswerOne(option)}
                  className={`w-full text-left p-5 rounded-xl border text-sm transition-all duration-200 ${
                    answerOne === option
                      ? "bg-[#121212] border-gold ring-1 ring-gold text-white"
                      : "bg-[#0d0d0d] border-zinc-800 text-zinc-400 hover:border-zinc-700"
                  }`}
                >
                  <span className="leading-snug font-light">{option}</span>
                </button>
              ))}

            {currentQuestion === 2 &&
              QUESTION_TWO_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setAnswerTwo(option)}
                  className={`w-full text-left p-5 rounded-xl border text-sm transition-all duration-200 ${
                    answerTwo === option
                      ? "bg-[#121212] border-gold ring-1 ring-gold text-white"
                      : "bg-[#0d0d0d] border-zinc-800 text-zinc-400 hover:border-zinc-700"
                  }`}
                >
                  <span className="leading-snug font-light">{option}</span>
                </button>
              ))}

            {currentQuestion === 3 && (
              <div className="space-y-2">
                <select
                  value={answerThree}
                  onChange={(e) => setAnswerThree(e.target.value)}
                  className="w-full text-left p-5 rounded-xl border border-zinc-800 bg-[#0d0d0d] text-sm text-zinc-200 transition-all duration-200 focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold"
                  required
                >
                  <option value="" disabled>
                    Sélectionner une source
                  </option>
                  {QUESTION_THREE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !canSubmit}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : currentQuestion === 3 ? "Terminer" : "Continuer"}
            </Button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: totalSteps }, (_, i) => (
            <div
              key={i}
              className={`h-1 rounded-full transition-all ${
                i <= currentQuestion ? "w-8 bg-primary" : "w-2 bg-border"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default SignupStep2;
