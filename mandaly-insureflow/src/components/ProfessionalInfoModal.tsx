import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Building2, CreditCard, Briefcase } from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface ProfessionalInfoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: string;
  isRequired?: boolean; // Si true, l'utilisateur ne peut pas fermer la modal sans remplir
  onComplete?: () => void; // Callback appelé après la complétion réussie
}

export const ProfessionalInfoModal = ({
  open,
  onOpenChange,
  userId,
  isRequired = false,
  onComplete
}: ProfessionalInfoModalProps) => {
  const [loading, setLoading] = useState(false);

  // Informations personnelles
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");

  // Informations cabinet
  const [cabinet, setCabinet] = useState("");
  const [oriasNumber, setOriasNumber] = useState("");

  // Informations société personnelle
  const [raisonSociale, setRaisonSociale] = useState("");
  const [formeJuridique, setFormeJuridique] = useState("");
  const [siret, setSiret] = useState("");
  const [adresse, setAdresse] = useState("");

  // Informations bancaires
  const [iban, setIban] = useState("");
  const [bic, setBic] = useState("");
  const [titulaireCompte, setTitulaireCompte] = useState("");
  const [adresseFacturation, setAdresseFacturation] = useState("");

  useEffect(() => {
    if (open && userId) {
      loadExistingData();
    }
  }, [open, userId]);

  const loadExistingData = async () => {
    if (!userId) return;

    try {
      const { data, error } = await bff
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (error) throw error;

      if (data) {
        setFirstName(data.first_name || "");
        setLastName(data.last_name || "");
        setPhone(data.phone || "");
        setCabinet(data.cabinet || "");
        setOriasNumber(data.orias_number || "");
        setRaisonSociale(data.raison_sociale || "");
        setFormeJuridique(data.forme_juridique || "");
        setSiret(data.siret || "");
        setAdresse(data.adresse || "");
        setIban(data.iban || "");
        setBic(data.bic || "");
        setTitulaireCompte(data.titulaire_compte || "");
        setAdresseFacturation(data.adresse_facturation || "");
      }
    } catch (error) {
      console.error("Error loading profile data:", error);
    }
  };

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    const match = cleaned.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
    if (match) {
      return `${match[1]} ${match[2]} ${match[3]} ${match[4]} ${match[5]}`;
    }
    return value;
  };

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

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation des champs requis
    if (!firstName || !lastName) {
      toast.error("Prénom et nom sont obligatoires");
      return;
    }

    if (!phone) {
      toast.error("Le numéro de téléphone est obligatoire");
      return;
    }

    if (!cabinet || !oriasNumber) {
      toast.error("Le nom du cabinet et le numéro ORIAS sont obligatoires");
      return;
    }

    if (!raisonSociale || !formeJuridique || !siret || !adresse) {
      toast.error("Toutes les informations de votre société sont obligatoires");
      return;
    }

    if (!iban || !bic || !titulaireCompte || !adresseFacturation) {
      toast.error("Toutes les informations bancaires sont obligatoires");
      return;
    }

    // Validation du SIRET (14 chiffres)
    const cleanedSiret = siret.replace(/\s/g, "");
    if (cleanedSiret.length !== 14) {
      toast.error("Le SIRET doit contenir 14 chiffres");
      return;
    }

    // Validation de l'IBAN (au moins 15 caractères)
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

      // Mettre à jour le profil avec toutes les informations
      const { error: profileError } = await bff
        .from("profiles")
        .update({
          first_name: firstName,
          last_name: lastName,
          phone: phone.replace(/\s/g, ""),
          cabinet: cabinet,
          orias_number: oriasNumber,
          raison_sociale: raisonSociale,
          forme_juridique: formeJuridique,
          siret: cleanedSiret,
          adresse: adresse,
          iban: cleanedIban,
          bic: bic,
          titulaire_compte: titulaireCompte,
          adresse_facturation: adresseFacturation,
        })
        .eq("user_id", user.id);

      if (profileError) throw profileError;

      toast.success("Informations professionnelles enregistrées avec succès !");

      // Appeler le callback de complétion si fourni
      if (onComplete) {
        onComplete();
      } else {
        onOpenChange(false);
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'enregistrement");
      console.error("Profile save error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={isRequired ? undefined : onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Informations professionnelles</DialogTitle>
          <DialogDescription>
            {isRequired
              ? "Veuillez compléter ces informations pour continuer à utiliser l'application"
              : "Mettez à jour vos informations professionnelles"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-6 mt-4">
          {/* Section 1: Informations personnelles */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <Briefcase className="w-5 h-5 text-primary" />
              <h3 className="text-lg">Informations personnelles</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">Prénom *</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Thomas"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">Nom *</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Bernard"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Téléphone *</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone ? formatPhone(phone) : ""}
                  onChange={(e) => setPhone(e.target.value.replace(/\s/g, ""))}
                  placeholder="06 12 34 56 78"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="oriasNumber">Numéro ORIAS *</Label>
                <Input
                  id="oriasNumber"
                  value={oriasNumber}
                  onChange={(e) => setOriasNumber(e.target.value)}
                  placeholder="12345678"
                  required
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="cabinet">Nom du cabinet *</Label>
                <Input
                  id="cabinet"
                  value={cabinet}
                  onChange={(e) => setCabinet(e.target.value)}
                  placeholder="ex: MMA, Allianz, Cabinet Dupont..."
                  required
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Section 2: Informations société */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <Building2 className="w-5 h-5 text-primary" />
              <h3 className="text-lg">Informations de votre société</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="raisonSociale">Raison sociale *</Label>
                <Input
                  id="raisonSociale"
                  value={raisonSociale}
                  onChange={(e) => setRaisonSociale(e.target.value)}
                  placeholder="Dupont Assurances"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="formeJuridique">Forme juridique *</Label>
                <Select value={formeJuridique} onValueChange={setFormeJuridique} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Auto-entrepreneur">Auto-entrepreneur</SelectItem>
                    <SelectItem value="EURL">EURL</SelectItem>
                    <SelectItem value="SASU">SASU</SelectItem>
                    <SelectItem value="SARL">SARL</SelectItem>
                    <SelectItem value="SAS">SAS</SelectItem>
                    <SelectItem value="Autre">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="siret">SIRET *</Label>
                <Input
                  id="siret"
                  value={siret ? formatSiret(siret) : ""}
                  onChange={(e) => setSiret(e.target.value.replace(/\s/g, ""))}
                  placeholder="123 456 789 00012"
                  required
                  maxLength={17}
                />
                <p className="text-xs text-muted-foreground">14 chiffres</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="adresse">Adresse professionnelle *</Label>
                <Input
                  id="adresse"
                  value={adresse}
                  onChange={(e) => setAdresse(e.target.value)}
                  placeholder="123 rue de la République, 75001 Paris"
                  required
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Section 3: Informations bancaires */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <CreditCard className="w-5 h-5 text-primary" />
              <h3 className="text-lg">Informations bancaires</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="iban">IBAN *</Label>
                <Input
                  id="iban"
                  value={iban ? formatIban(iban) : ""}
                  onChange={(e) => setIban(e.target.value.replace(/\s/g, ""))}
                  placeholder="FR76 XXXX XXXX XXXX XXXX XXXX XXX"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bic">BIC *</Label>
                <Input
                  id="bic"
                  value={bic}
                  onChange={(e) => setBic(e.target.value.toUpperCase())}
                  placeholder="BNPAFRPPXXX"
                  required
                  maxLength={11}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="titulaireCompte">Titulaire du compte *</Label>
                <Input
                  id="titulaireCompte"
                  value={titulaireCompte}
                  onChange={(e) => setTitulaireCompte(e.target.value)}
                  placeholder="Nom du titulaire"
                  required
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="adresseFacturation">Adresse de facturation *</Label>
                <Input
                  id="adresseFacturation"
                  value={adresseFacturation}
                  onChange={(e) => setAdresseFacturation(e.target.value)}
                  placeholder="Adresse complète de facturation"
                  required
                />
              </div>
            </div>
          </div>

          {/* Note de sécurité */}
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">
              <span className="text-primary font-semibold">Note :</span> Toutes ces informations sont nécessaires pour votre activité professionnelle et la gestion de vos factures. Elles sont sécurisées et confidentielles.
            </p>
          </div>

          {/* Bouton */}
          <div className="flex gap-2 justify-end">
            {!isRequired && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Annuler
              </Button>
            )}
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Enregistrement...
                </>
              ) : (
                "Enregistrer"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
