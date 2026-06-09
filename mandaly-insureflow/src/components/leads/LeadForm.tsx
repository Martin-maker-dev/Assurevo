import { useState, useMemo } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { LeadDocumentUploader } from "./LeadDocumentUploader";
import { useProfessionalInfoCheck } from "@/hooks/useProfessionalInfoCheck";
import { ProfessionalInfoModal } from "@/components/ProfessionalInfoModal";
import { useUserRole } from "@/hooks/useUserRole";

interface LeadFormProps {
  lead?: any;
  onSuccess: () => void;
}

const LeadForm = ({ lead, onSuccess }: LeadFormProps) => {
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const { userId } = useUserRole();
  const { checkAndWarn, showModal, setShowModal, refetch: refetchProfessionalInfo } = useProfessionalInfoCheck();
  const [formData, setFormData] = useState({
    civility: lead?.civility || "",
    first_name: lead?.first_name || "",
    last_name: lead?.last_name || "",
    date_of_birth: lead?.date_of_birth || "",
    email: lead?.email || "",
    phone: lead?.phone || "",
    mobile: lead?.mobile || "",
    city: lead?.city || "",
    postal_code: lead?.postal_code || "",
    professional_status: lead?.professional_status || "",
    profession: lead?.profession || "",
    professional_fund: lead?.professional_fund || "",
    marital_status: lead?.marital_status || "",
    matrimonial_regime: lead?.matrimonial_regime || "",
    main_need: lead?.main_need || "",
    need_comment: lead?.need_comment || "",
    children_count: lead?.children_count || 0,
    annual_revenue: lead?.annual_revenue || "",
    source: lead?.source || "website",
    notes: lead?.notes || "",
    cni_document_id: lead?.cni_document_id || "",
    rib_document_id: lead?.rib_document_id || "",
    proof_of_address_document_id: lead?.proof_of_address_document_id || "",
  });

  // Calcul automatique de l'âge
  const calculatedAge = useMemo(() => {
    if (!formData.date_of_birth) return null;
    const birthDate = new Date(formData.date_of_birth);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }, [formData.date_of_birth]);

  // Formatage du revenu annuel
  const formatRevenue = (value: string) => {
    const number = parseFloat(value.replace(/\s/g, ''));
    if (isNaN(number)) return "";
    return new Intl.NumberFormat('fr-FR').format(number);
  };

  const handleNextStep = () => {
    // Validation de l'étape 1
    if (!formData.civility) {
      toast.error("La civilité est obligatoire");
      return;
    }
    if (!formData.first_name.trim()) {
      toast.error("Le prénom est obligatoire");
      return;
    }
    if (!formData.last_name.trim()) {
      toast.error("Le nom est obligatoire");
      return;
    }
    if (!formData.phone.trim()) {
      toast.error("Le téléphone est obligatoire");
      return;
    }
    if (!formData.email.trim()) {
      toast.error("L'email est obligatoire");
      return;
    }
    if (!formData.date_of_birth) {
      toast.error("La date de naissance est obligatoire");
      return;
    }
    if (!formData.city.trim()) {
      toast.error("La ville est obligatoire");
      return;
    }
    if (!formData.postal_code.trim() || !/^\d{5}$/.test(formData.postal_code)) {
      toast.error("Le code postal doit contenir 5 chiffres");
      return;
    }
    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextStep2 = () => {
    // Validation de l'étape 2 (tous les champs professionnels sont optionnels)
    // Seuls les champs familiaux restent obligatoires
    if (!formData.marital_status) {
      toast.error("La situation familiale est obligatoire");
      return;
    }
    if (!formData.matrimonial_regime) {
      toast.error("Le régime matrimonial est obligatoire");
      return;
    }
    setCurrentStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextStep3 = () => {
    // Validation de l'étape 3 (tous les champs sont optionnels)
    setCurrentStep(4);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePreviousStep = () => {
    setCurrentStep(prev => prev - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Vérifier que les informations professionnelles sont complètes
    if (!checkAndWarn()) {
      return;
    }

    // Les documents sont optionnels

    setLoading(true);

    try {
      const user = await getUser();
      if (!user) throw new Error("Non authentifié");

      const leadData = {
        civility: formData.civility,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        mobile: formData.mobile.trim() || null,
        date_of_birth: formData.date_of_birth,
        city: formData.city.trim(),
        postal_code: formData.postal_code.trim(),
        professional_status: formData.professional_status || null,
        profession: formData.profession.trim() || null,
        professional_fund: formData.professional_fund.trim() || null,
        marital_status: formData.marital_status,
        matrimonial_regime: formData.matrimonial_regime,
        main_need: formData.main_need || null,
        need_comment: formData.need_comment.trim() || null,
        children_count: parseInt(formData.children_count.toString()),
        annual_revenue: formData.annual_revenue ? parseFloat(formData.annual_revenue.toString().replace(/\s/g, '')) : null,
        source: formData.source,
        notes: formData.notes.trim() || null,
        cni_document_id: formData.cni_document_id || null,
        rib_document_id: formData.rib_document_id || null,
        proof_of_address_document_id: formData.proof_of_address_document_id || null,
        owner_id: user.id,
      };

      if (lead) {
        // Update
        const { error } = await bff
          .from("leads")
          .update(leadData)
          .eq("id", lead.id);

        if (error) throw error;
        toast.success("Lead mis à jour avec succès !");
      } else {
        // Create
        const { error } = await bff
          .from("leads")
          .insert(leadData);

        if (error) throw error;
        toast.success("Lead créé avec succès !");
      }

      onSuccess();
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'enregistrement");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
      {/* Indicateur de progression */}
      <div className="flex items-center justify-center gap-2 mb-4 flex-shrink-0">
        <div className={`flex items-center justify-center h-10 w-10 rounded-full font-bold text-lg transition-all ${currentStep === 1 ? 'bg-primary text-primary-foreground scale-110' : 'bg-primary/20 text-primary'
          }`}>
          1
        </div>
        <div className={`h-1 w-12 transition-all ${currentStep >= 2 ? 'bg-primary' : 'bg-primary/20'}`}></div>
        <div className={`flex items-center justify-center h-10 w-10 rounded-full font-bold text-lg transition-all ${currentStep === 2 ? 'bg-primary text-primary-foreground scale-110' : 'bg-primary/20 text-primary'
          }`}>
          2
        </div>
        <div className={`h-1 w-12 transition-all ${currentStep >= 3 ? 'bg-primary' : 'bg-primary/20'}`}></div>
        <div className={`flex items-center justify-center h-10 w-10 rounded-full font-bold text-lg transition-all ${currentStep === 3 ? 'bg-primary text-primary-foreground scale-110' : 'bg-primary/20 text-primary'
          }`}>
          3
        </div>
        <div className={`h-1 w-12 transition-all ${currentStep >= 4 ? 'bg-primary' : 'bg-primary/20'}`}></div>
        <div className={`flex items-center justify-center h-10 w-10 rounded-full font-bold text-lg transition-all ${currentStep === 4 ? 'bg-primary text-primary-foreground scale-110' : 'bg-primary/20 text-primary'
          }`}>
          4
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex-1 overflow-hidden">
        {/* ÉTAPE 1: Informations personnelles */}
        {currentStep === 1 && (
          <div className="h-full flex flex-col rounded-lg border-2 border-primary/20 bg-card shadow-lg animate-in fade-in slide-in-from-left-4 duration-300">
            <div className="p-4 border-b border-border flex-shrink-0">
              <h3 className="text-xl font-bold">Informations personnelles</h3>
              <p className="text-sm text-muted-foreground">Coordonnées et identité du lead</p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="civility">Civilité *</Label>
                  <Select
                    value={formData.civility}
                    onValueChange={(v) => setFormData({ ...formData, civility: v })}
                  >
                    <SelectTrigger id="civility" className="h-11">
                      <SelectValue placeholder="Sélectionnez" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="m">M.</SelectItem>
                      <SelectItem value="mme">Mme</SelectItem>
                      <SelectItem value="mlle">Mlle</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="first_name">Prénom *</Label>
                  <Input
                    id="first_name"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    placeholder="Jean"
                    className="h-11"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last_name">Nom *</Label>
                  <Input
                    id="last_name"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    placeholder="Dupont"
                    className="h-11"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="phone">Téléphone *</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="01 23 45 67 89"
                    className="h-11"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="jean.dupont@email.com"
                    className="h-11"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="date_of_birth">Date de naissance *</Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      id="date_of_birth"
                      type="date"
                      value={formData.date_of_birth}
                      onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                      className="flex-1 h-11"
                      required
                    />
                    {calculatedAge !== null && (
                      <span className="text-sm text-muted-foreground whitespace-nowrap font-medium">
                        {calculatedAge} ans
                      </span>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mobile">Mobile</Label>
                  <Input
                    id="mobile"
                    type="tel"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    placeholder="06 12 34 56 78"
                    className="h-11"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="city">Ville *</Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Paris"
                    className="h-11"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="postal_code">Code postal *</Label>
                  <Input
                    id="postal_code"
                    value={formData.postal_code}
                    onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                    placeholder="75001"
                    maxLength={5}
                    className="h-11"
                    required
                  />
                </div>
              </div>

            </div>

            <div className="p-4 border-t border-border flex-shrink-0">
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleNextStep}
                  className="h-10 px-6"
                >
                  Suivant
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 2: Situation professionnelle, familiale et financière */}
        {currentStep === 2 && (
          <div className="h-full flex flex-col rounded-lg border-2 border-primary/20 bg-card shadow-lg animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="p-4 border-b border-border flex-shrink-0">
              <h3 className="text-xl font-bold">Situation professionnelle, familiale et financière</h3>
              <p className="text-sm text-muted-foreground">Profil professionnel et financier</p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Situation familiale */}
              <div className="space-y-4">
                <h4 className="font-semibold text-lg flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Situation familiale
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="marital_status">Situation familiale *</Label>
                    <Select
                      value={formData.marital_status}
                      onValueChange={(v) => setFormData({ ...formData, marital_status: v })}
                    >
                      <SelectTrigger id="marital_status" className="h-11">
                        <SelectValue placeholder="Sélectionnez une situation" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="celibataire">Célibataire</SelectItem>
                        <SelectItem value="marie">Marié</SelectItem>
                        <SelectItem value="pacse">Pacsé</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="matrimonial_regime">Régime matrimonial *</Label>
                    <Select
                      value={formData.matrimonial_regime}
                      onValueChange={(v) => setFormData({ ...formData, matrimonial_regime: v })}
                    >
                      <SelectTrigger id="matrimonial_regime" className="h-11">
                        <SelectValue placeholder="Sélectionnez un régime" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="communaute_reduite_acquets">Communauté réduite aux acquêts</SelectItem>
                        <SelectItem value="separation_biens">Séparation de biens</SelectItem>
                        <SelectItem value="communaute_universelle">Communauté universelle</SelectItem>
                        <SelectItem value="participation_acquets">Participation aux acquêts</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="children_count">Nombre d'enfants</Label>
                  <Input
                    id="children_count"
                    type="number"
                    min="0"
                    max="20"
                    value={formData.children_count}
                    onChange={(e) => setFormData({ ...formData, children_count: parseInt(e.target.value) || 0 })}
                    className="h-11"
                  />
                </div>
              </div>

              <Separator />

              {/* Situation professionnelle */}
              <div className="space-y-4">
                <h4 className="font-semibold text-lg flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Situation professionnelle
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="professional_status">Statut professionnel</Label>
                    <Select
                      value={formData.professional_status}
                      onValueChange={(v) => setFormData({ ...formData, professional_status: v })}
                    >
                      <SelectTrigger id="professional_status" className="h-11">
                        <SelectValue placeholder="Sélectionnez un statut" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="salarie">Salarié</SelectItem>
                        <SelectItem value="independant">Indépendant</SelectItem>
                        <SelectItem value="entrepreneur">Entrepreneur</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profession">Profession</Label>
                    <Input
                      id="profession"
                      value={formData.profession}
                      onChange={(e) => setFormData({ ...formData, profession: e.target.value })}
                      placeholder="Ingénieur, Médecin, Artisan..."
                      className="h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="professional_fund">Caisse professionnelle</Label>
                  <Select
                    value={formData.professional_fund}
                    onValueChange={(v) => setFormData({ ...formData, professional_fund: v })}
                  >
                    <SelectTrigger id="professional_fund" className="h-11">
                      <SelectValue placeholder="Sélectionnez une caisse" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="URSSAF">URSSAF</SelectItem>
                      <SelectItem value="RSI">RSI</SelectItem>
                      <SelectItem value="MSA">MSA</SelectItem>
                      <SelectItem value="CIPAV">CIPAV</SelectItem>
                      <SelectItem value="CARPIMKO">CARPIMKO</SelectItem>
                      <SelectItem value="CARMF">CARMF</SelectItem>
                      <SelectItem value="CARPV">CARPV</SelectItem>
                      <SelectItem value="CAVOM">CAVOM</SelectItem>
                      <SelectItem value="CAVP">CAVP</SelectItem>
                      <SelectItem value="CARCDSF">CARCDSF</SelectItem>
                      <SelectItem value="CAVEC">CAVEC</SelectItem>
                      <SelectItem value="CAVAMAC">CAVAMAC</SelectItem>
                      <SelectItem value="CNBF">CNBF</SelectItem>
                      <SelectItem value="Autre">Autre</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              {/* Informations financières */}
              <div className="space-y-4">
                <h4 className="font-semibold text-lg flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary"></span>
                  Informations financières
                </h4>

                <div className="space-y-2">
                  <Label htmlFor="annual_revenue">Revenu annuel (€)</Label>
                  <Input
                    id="annual_revenue"
                    type="number"
                    min="0"
                    step="1000"
                    value={formData.annual_revenue}
                    onChange={(e) => setFormData({ ...formData, annual_revenue: e.target.value })}
                    placeholder="45000"
                    className="h-11"
                  />
                  {formData.annual_revenue && (
                    <p className="text-sm text-muted-foreground font-medium">
                      {formatRevenue(formData.annual_revenue.toString())} €
                    </p>
                  )}
                </div>
              </div>

            </div>

            <div className="p-4 border-t border-border flex-shrink-0">
              <div className="flex justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePreviousStep}
                  className="h-10 px-6"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Retour
                </Button>
                <Button
                  type="button"
                  onClick={handleNextStep2}
                  className="h-10 px-6"
                >
                  Suivant
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 3: Besoins et notes */}
        {currentStep === 3 && (
          <div className="h-full flex flex-col rounded-lg border-2 border-primary/20 bg-card shadow-lg animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="p-4 border-b border-border flex-shrink-0">
              <h3 className="text-xl font-bold">Besoins et notes</h3>
              <p className="text-sm text-muted-foreground">Besoin principal et informations complémentaires</p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="main_need">Besoin principal</Label>
                <Select
                  value={formData.main_need}
                  onValueChange={(v) => setFormData({ ...formData, main_need: v })}
                >
                  <SelectTrigger id="main_need" className="h-11">
                    <SelectValue placeholder="Sélectionnez le besoin principal" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sante">Santé</SelectItem>
                    <SelectItem value="prevoyance">Prévoyance</SelectItem>
                    <SelectItem value="retraite">Retraite</SelectItem>
                    <SelectItem value="epargne">Épargne</SelectItem>
                    <SelectItem value="assurance_vie">Assurance vie</SelectItem>
                    <SelectItem value="protection_juridique">Protection juridique</SelectItem>
                    <SelectItem value="mutuelle">Mutuelle</SelectItem>
                    <SelectItem value="prevoyance_entreprise">Prévoyance entreprise</SelectItem>
                    <SelectItem value="autre">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="need_comment">Commentaire sur le besoin</Label>
                <Textarea
                  id="need_comment"
                  rows={4}
                  value={formData.need_comment}
                  onChange={(e) => setFormData({ ...formData, need_comment: e.target.value })}
                  placeholder="Décrivez en détail le besoin du client, ses attentes, objectifs..."
                  className="resize-none"
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="source">Source</Label>
                <Select value={formData.source} onValueChange={(v) => setFormData({ ...formData, source: v })}>
                  <SelectTrigger id="source" className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="website">Site web</SelectItem>
                    <SelectItem value="referral">Recommandation</SelectItem>
                    <SelectItem value="linkedin">LinkedIn</SelectItem>
                    <SelectItem value="cold_call">Appel froid</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="other">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes complémentaires</Label>
                <Textarea
                  id="notes"
                  rows={4}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Informations complémentaires sur le lead, historique des échanges..."
                  className="resize-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-border flex-shrink-0">
              <div className="flex justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePreviousStep}
                  className="h-10 px-6"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Retour
                </Button>
                <Button
                  type="button"
                  onClick={handleNextStep3}
                  className="h-10 px-6"
                >
                  Suivant
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 4: Documents */}
        {currentStep === 4 && (
          <div className="h-full flex flex-col rounded-lg border-2 border-primary/20 bg-card shadow-lg animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="p-4 border-b border-border flex-shrink-0">
              <h3 className="text-xl font-bold">Documents</h3>
              <p className="text-sm text-muted-foreground">Tous les documents sont optionnels</p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <LeadDocumentUploader
                leadId={lead?.id}
                documentType="cni"
                label="Carte Nationale d'Identité (CNI) (optionnel)"
                onDocumentUploaded={(docId) => setFormData({ ...formData, cni_document_id: docId })}
                currentDocumentId={formData.cni_document_id}
                required={false}
              />

              <LeadDocumentUploader
                leadId={lead?.id}
                documentType="rib"
                label="RIB (Relevé d'Identité Bancaire) (optionnel)"
                onDocumentUploaded={(docId) => setFormData({ ...formData, rib_document_id: docId })}
                currentDocumentId={formData.rib_document_id}
                required={false}
              />

              <LeadDocumentUploader
                leadId={lead?.id}
                documentType="proof_of_address"
                label="Justificatif de domicile (optionnel)"
                onDocumentUploaded={(docId) => setFormData({ ...formData, proof_of_address_document_id: docId })}
                currentDocumentId={formData.proof_of_address_document_id}
                required={false}
              />
            </div>

            <div className="p-4 border-t border-border flex-shrink-0">
              <div className="flex justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePreviousStep}
                  className="h-10 px-6"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Retour
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 px-6"
                >
                  {loading ? "Enregistrement..." : lead ? "Mettre à jour le lead" : "Créer le lead"}
                </Button>
              </div>
            </div>
          </div>
        )
        }
      </form >

      {/* Modal des informations professionnelles */}
      <ProfessionalInfoModal
        open={showModal}
        onOpenChange={setShowModal}
        userId={userId || undefined}
        isRequired={false}
        onComplete={() => {
          refetchProfessionalInfo();
          setShowModal(false);
        }}
      />
    </div>
  );
};

export default LeadForm;
