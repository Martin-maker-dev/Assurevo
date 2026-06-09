import { useState, useEffect, useCallback } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, Building2, CreditCard, Briefcase, ChevronRight, ChevronLeft } from "lucide-react";
import { readSignupSelectedRole, readRoleFromUserMetadata } from "@/lib/constants/signupFlow";

type WizardStep = 1 | 2;

const ProfessionalInfoCollection = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [savingStep, setSavingStep] = useState(false);
  const [checking, setChecking] = useState(true);
  const [currentWizardStep, setCurrentWizardStep] = useState<WizardStep>(1);
  const [isCabinetFlow, setIsCabinetFlow] = useState(false);

  const [oriasNumber, setOriasNumber] = useState("");
  const [raisonSociale, setRaisonSociale] = useState("");
  const [formeJuridique, setFormeJuridique] = useState("");
  const [siret, setSiret] = useState("");
  const [adresse, setAdresse] = useState("");

  const [iban, setIban] = useState("");
  const [bic, setBic] = useState("");
  const [titulaireCompte, setTitulaireCompte] = useState("");
  const [adresseFacturation, setAdresseFacturation] = useState("");

  const totalSteps = isCabinetFlow ? 4 : 3;
  const signupPhaseIndex = 2; // 0-based: third phase of signup (Étape 3)

  const formatSiret = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{3})(\d{5})$/);
    if (match) {
      return `${match[1]} ${match[2]} ${match[3]} ${match[4]}`;
    }
    return value;
  };

  const formatIban = (value: string) => {
    const cleaned = value.replace(/\s/g, "").toUpperCase();
    return cleaned.match(/.{1,4}/g)?.join(" ") || cleaned;
  };

  const isIdentityStepValid = () => {
    if (!oriasNumber.trim()) return false;
    if (!raisonSociale.trim() || !formeJuridique || !adresse.trim()) return false;
    const cleanedSiret = siret.replace(/\s/g, "");
    if (cleanedSiret.length !== 14) return false;
    return true;
  };

  const isBankingStepValid = () => {
    if (!iban.trim() || !bic.trim() || !titulaireCompte.trim() || !adresseFacturation.trim()) return false;
    const cleanedIban = iban.replace(/\s/g, "");
    if (cleanedIban.length < 15) return false;
    return true;
  };

  const persistIdentity = useCallback(async () => {
    const cleanedSiret = siret.replace(/\s/g, "");
    if (cleanedSiret.length !== 14) {
      toast.error("Le SIRET doit contenir 14 chiffres");
      return false;
    }
    const user = await getUser();
    if (!user) {
      toast.error("Session expirée", { description: "Veuillez vous reconnecter." });
      return false;
    }
    const { error } = await bff
      .from("profiles")
      .update({
        orias_number: oriasNumber.trim(),
        raison_sociale: raisonSociale.trim(),
        forme_juridique: formeJuridique,
        siret: cleanedSiret,
        adresse: adresse.trim(),
      })
      .eq("user_id", user.id);
    if (error) {
      console.error("Profile update (identity) error:", error);
      toast.error("Erreur lors de l'enregistrement", {
        description: "Impossible d'enregistrer l'identité légale.",
      });
      return false;
    }
    return true;
  }, [oriasNumber, raisonSociale, formeJuridique, siret, adresse]);

  const handleNextFromIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isIdentityStepValid()) return;
    setSavingStep(true);
    try {
      const ok = await persistIdentity();
      if (ok) {
        toast.success("Identité enregistrée", {
          description: "Poursuivez avec vos coordonnées bancaires.",
        });
        setCurrentWizardStep(2);
      }
    } finally {
      setSavingStep(false);
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedIban = iban.replace(/\s/g, "");
    if (cleanedIban.length < 15) {
      toast.error("L'IBAN semble invalide");
      return;
    }
    setLoading(true);
    try {
      const user = await getUser();
      if (!user) {
        throw new Error("Utilisateur non authentifié");
      }
      const identityOk = await persistIdentity();
      if (!identityOk) throw new Error("Erreur identité");

      const { error: profileError } = await bff
        .from("profiles")
        .update({
          iban: cleanedIban,
          bic: bic.trim().toUpperCase(),
          titulaire_compte: titulaireCompte.trim(),
          adresse_facturation: adresseFacturation.trim(),
        })
        .eq("user_id", user.id);

      if (profileError) {
        console.error("Profile update error:", profileError);
        throw new Error("Erreur lors de l'enregistrement des informations");
      }

      toast.success("Informations professionnelles enregistrées !", {
        description: "Vous pouvez maintenant souscrire à un abonnement.",
      });

      navigate("/abonnement");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Erreur lors de l'enregistrement";
      toast.error("Erreur lors de l'enregistrement", {
        description: errorMessage,
      });
      console.error("Professional info error:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const checkAuthAndLoadProfile = async () => {
      const user = await getUser();
      if (!user) {
        navigate("/signup");
        return;
      }

      const { data: userRole } = await bff
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      const fromStorage = readSignupSelectedRole();
      const fromMeta = readRoleFromUserMetadata(user.user_metadata);
      const cabinet =
        userRole?.role === "cabinet" ||
        fromStorage === "cabinet" ||
        fromMeta === "cabinet";
      setIsCabinetFlow(cabinet);

      const { data: profile } = await bff
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile) {
        setOriasNumber(profile.orias_number || "");
        setRaisonSociale(profile.raison_sociale || "");
        setFormeJuridique(profile.forme_juridique || "");
        setSiret(profile.siret || "");
        setAdresse(profile.adresse || "");
        setIban(profile.iban || "");
        setBic(profile.bic || "");
        setTitulaireCompte(profile.titulaire_compte || "");
        setAdresseFacturation(profile.adresse_facturation || "");

        const idOk =
          profile.orias_number &&
          profile.raison_sociale &&
          profile.forme_juridique &&
          profile.siret &&
          String(profile.siret).replace(/\s/g, "").length === 14 &&
          profile.adresse;
        const bankOk =
          profile.iban &&
          profile.bic &&
          profile.titulaire_compte &&
          profile.adresse_facturation;
        if (idOk && !bankOk) {
          setCurrentWizardStep(2);
        }
      }

      setChecking(false);
    };
    checkAuthAndLoadProfile();
  }, [navigate]);

  if (checking) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-3xl space-y-8">
        <div className="flex justify-start">
          <div className="flex items-center gap-2">
            <img src="/full-logo.png" alt="Logo Assurevo" className="h-6 w-auto" />
          </div>
        </div>

        <div className="glass-card border-border/30 rounded-2xl p-8 space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Étape 3 sur {totalSteps}
            </p>
            <h1 className="text-3xl font-light tracking-tight">
              {isCabinetFlow ? "Inscription du cabinet" : "Informations professionnelles"}
            </h1>
            <p className="text-sm text-muted-foreground font-light">
              {currentWizardStep === 1
                ? isCabinetFlow
                  ? "Identité légale et immatriculation de votre structure (ORIAS, SIRET, siège)."
                  : "Renseignez votre immatriculation et l'adresse de votre activité."
                : isCabinetFlow
                  ? "Coordonnées bancaires pour la facturation et les reversements."
                  : "Informations nécessaires à la facturation et aux paiements."}
            </p>
            <p className="text-xs text-muted-foreground/80 font-light pt-1">
              Sous-étape {currentWizardStep} sur 2 —{" "}
              {currentWizardStep === 1 ? "Identité légale" : "Banque & facturation"}
            </p>
          </div>

          {currentWizardStep === 1 ? (
            <form
              key="wizard-identity"
              onSubmit={handleNextFromIdentity}
              className="space-y-8 animate-in fade-in slide-in-from-left-2 duration-300"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-2 font-light">
                  <Briefcase className="w-5 h-5 text-primary" />
                  <h2 className="text-lg">Identité & immatriculation</h2>
                </div>

                <div className="grid grid-cols-1 gap-5">
                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      Numéro ORIAS *
                    </label>
                    <input
                      type="text"
                      value={oriasNumber}
                      onChange={(e) => setOriasNumber(e.target.value)}
                      placeholder="12345678"
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-5 pt-6 border-t border-border/30">
                <div className="flex items-center gap-2 font-light">
                  <Building2 className="w-5 h-5 text-primary" />
                  <h2 className="text-lg">Société & adresse</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      Raison sociale *
                    </label>
                    <input
                      type="text"
                      value={raisonSociale}
                      onChange={(e) => setRaisonSociale(e.target.value)}
                      placeholder="Dupont Assurances"
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      Forme juridique *
                    </label>
                    <select
                      value={formeJuridique}
                      onChange={(e) => setFormeJuridique(e.target.value)}
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all"
                    >
                      <option value="">Sélectionner</option>
                      <option value="Auto-entrepreneur">Auto-entrepreneur</option>
                      <option value="EURL">EURL</option>
                      <option value="SASU">SASU</option>
                      <option value="SARL">SARL</option>
                      <option value="SAS">SAS</option>
                      <option value="Autre">Autre</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      SIRET *
                    </label>
                    <input
                      type="text"
                      value={siret ? formatSiret(siret) : ""}
                      onChange={(e) => setSiret(e.target.value.replace(/\s/g, ""))}
                      placeholder="123 456 789 00012"
                      required
                      maxLength={17}
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                    <p className="text-xs text-muted-foreground/60 font-light">14 chiffres</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      Adresse professionnelle *
                    </label>
                    <input
                      type="text"
                      value={adresse}
                      onChange={(e) => setAdresse(e.target.value)}
                      placeholder="123 rue de la République, 75001 Paris"
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
                <p className="text-sm text-muted-foreground font-light">
                  <span className="text-primary font-normal">Note :</span> Ces données sont
                  conservées de façon sécurisée et servent à la conformité réglementaire (ORIAS,
                  facturation).
                </p>
              </div>

              <Button
                type="submit"
                disabled={savingStep || !isIdentityStepValid()}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all disabled:opacity-50 disabled:cursor-not-allowed gap-2"
              >
                {savingStep ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Suivant
                    <ChevronRight className="w-5 h-5" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form
              key="wizard-banking"
              onSubmit={handleFinalSubmit}
              className="space-y-8 transition-opacity duration-300"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-2 font-light">
                  <CreditCard className="w-5 h-5 text-primary" />
                  <h2 className="text-lg">Informations bancaires</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      IBAN *
                    </label>
                    <input
                      type="text"
                      value={iban ? formatIban(iban) : ""}
                      onChange={(e) => setIban(e.target.value.replace(/\s/g, ""))}
                      placeholder="FR76 XXXX XXXX XXXX XXXX XXXX XXX"
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      BIC *
                    </label>
                    <input
                      type="text"
                      value={bic}
                      onChange={(e) => setBic(e.target.value.toUpperCase())}
                      placeholder="BNPAFRPPXXX"
                      required
                      maxLength={11}
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      Titulaire du compte *
                    </label>
                    <input
                      type="text"
                      value={titulaireCompte}
                      onChange={(e) => setTitulaireCompte(e.target.value)}
                      placeholder="Nom du titulaire"
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-light text-muted-foreground uppercase tracking-wider">
                      Adresse de facturation *
                    </label>
                    <input
                      type="text"
                      value={adresseFacturation}
                      onChange={(e) => setAdresseFacturation(e.target.value)}
                      placeholder="Adresse complète de facturation"
                      required
                      className="w-full bg-background/50 border border-border/50 rounded-lg text-foreground px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all placeholder:text-muted-foreground/40"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
                <p className="text-sm text-muted-foreground font-light">
                  <span className="text-primary font-normal">Note :</span> Ces informations sont
                  nécessaires pour la facturation. Elles sont confidentielles.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="sm:w-auto border-border/50"
                  onClick={() => setCurrentWizardStep(1)}
                  disabled={loading}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Retour
                </Button>
                <Button
                  type="submit"
                  disabled={loading || !isBankingStepValid()}
                  className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground py-6 rounded-lg font-normal transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Continuer vers l'abonnement"
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: totalSteps }, (_, i) => (
            <div
              key={i}
              className={`h-1 rounded-full transition-all ${
                i <= signupPhaseIndex ? "w-8 bg-primary" : "w-2 bg-border"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ProfessionalInfoCollection;
