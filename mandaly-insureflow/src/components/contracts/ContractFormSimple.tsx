import { useState, useEffect, useRef } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, ArrowLeft, Info } from "lucide-react";
import { toast } from "sonner";
import TopProductsSection from "./TopProductsSection";
import ProductsTable from "./ProductsTable";
import { cn } from "@/lib/utils";
import DevoirConseilStep from "./DevoirConseilStep";
import BulletinSouscriptionStep from "./BulletinSouscriptionStep";
import IntegrationRedirectStep from "./IntegrationRedirectStep";
import ExternalIntegrationModal from "./ExternalIntegrationModal";

interface ContractFormSimpleProps {
  onSuccess: () => void;
  contractId?: string;
}

const ContractFormSimple = ({ onSuccess, contractId }: ContractFormSimpleProps) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [createdContractId, setCreatedContractId] = useState<string | null>(contractId || null);
  const [createdLeadId, setCreatedLeadId] = useState<string | null>(null);
  const [showExternalModal, setShowExternalModal] = useState(false);
  const [rateSource, setRateSource] = useState<'none' | 'product' | 'team' | 'user'>('none');
  const formRef = useRef<HTMLFormElement>(null);

  const [formData, setFormData] = useState({
    contract_number: "",
    lead_id: "",
    premium_amount: "",
    commission_rate: "",
    start_date: new Date().toISOString().split('T')[0],
    notes: "",
  });

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    try {
      const user = await getUser();
      if (!user) return;

      const { data, error } = await bff
        .from("leads")
        .select("id, first_name, last_name, email, phone")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false});

      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error("Error fetching leads:", error);
    }
  };

  const commissionAmount = formData.premium_amount && formData.commission_rate
    ? (parseFloat(formData.premium_amount) * parseFloat(formData.commission_rate)) / 100
    : 0;

  const handleProductSelect = async (product: any) => {
    setSelectedProduct(product);

    // Auto-fill commission rate from barème
    const productId = product?.id || product?.productId;
    if (productId) {
      try {
        const user = await getUser();
        if (user) {
          // Get user's cabinet and team
          const { data: profile } = await bff.from('profiles').select('id').eq('user_id', user.id).single();
          if (profile) {
            const { data: membership } = await bff.from('profile_memberships')
              .select('cabinet_id, team_id').eq('profile_id', profile.id).maybeSingle();

            if (membership?.cabinet_id) {
              // Cascade: user > team > product default
              const today = new Date().toISOString().split('T')[0];
              const { data: templates } = await bff
                .from('commission_rate_templates')
                .select('*')
                .eq('cabinet_id', membership.cabinet_id)
                .eq('product_id', productId)
                .lte('effective_from', today)
                .or('effective_to.is.null,effective_to.gte.' + today);

              if (templates && templates.length > 0) {
                // User-specific
                let match = templates.find((t: any) => t.user_id === user.id);
                let source: 'user' | 'team' | 'product' = 'user';
                // Team-specific
                if (!match && membership.team_id) {
                  match = templates.find((t: any) => t.team_id === membership.team_id && !t.user_id);
                  source = 'team';
                }
                // Product default
                if (!match) {
                  match = templates.find((t: any) => !t.team_id && !t.user_id);
                  source = 'product';
                }

                if (match) {
                  setFormData(prev => ({ ...prev, commission_rate: String(match.initial_rate) }));
                  setRateSource(source);
                }
              }
            }
          }
        }
      } catch {
        // Silently fail — manual entry is always available
      }
    }

    // Si produit externe, afficher le modal de confirmation
    if (product.isExternal) {
      setShowExternalModal(true);
    } else {
      // Sinon, passer directement à l'étape 2
      setCurrentStep(2);
      toast.success(`Produit sélectionné: ${product.productName}`);
    }
  };

  const handleExternalModalConfirm = (dontShowAgain: boolean) => {
    setShowExternalModal(false);

    // Sauvegarder la préférence si nécessaire
    if (dontShowAgain) {
      localStorage.setItem(`hide-external-modal-${selectedProduct?.companyId}`, 'true');
    }

    // Passer à l'étape 2
    setCurrentStep(2);
    toast.success(`Produit sélectionné: ${selectedProduct?.productName}`);
  };

  const handleDevoirConseilCompleted = async () => {
    if (!createdContractId) {
      toast.error("Erreur: Aucun contrat créé");
      return;
    }

    try {
      const { data: doc, error } = await bff
        .from("documents")
        .select("signature_status, file_url")
        .eq("contract_id", createdContractId)
        .eq("document_type", "devoir_conseil")
        .maybeSingle();

      if (error) {
        console.error("Error fetching document:", error);
        toast.error("Erreur lors de la vérification du document");
        return;
      }

      if (!doc) {
        toast.error("Le devoir de conseil doit être généré avant de continuer");
        return;
      }

      if (doc.signature_status === "completed") {
        toast.success("Devoir de conseil signé !");
        if (createdLeadId) {
          await bff
            .from("leads")
            .update({ status: "devis_envoye" })
            .eq("id", createdLeadId);
        }
      } else if (["sent", "viewed", "opened"].includes(doc.signature_status || "")) {
        toast.success("Le devoir de conseil a été envoyé.");
      } else {
        toast.warning("Le devoir de conseil doit être envoyé en signature avant de continuer.");
        return;
      }

      // Passer à l'étape 4 (bulletin de souscription)
      setCurrentStep(4);
    } catch (error) {
      console.error("Error in validation:", error);
      toast.error("Erreur lors de la validation");
    }
  };

  const handleBulletinCompleted = async () => {
    if (!createdContractId) {
      toast.error("Erreur: Aucun contrat créé");
      return;
    }

    try {
      // Vérifier que le bulletin existe
      const { data: bulletinDoc, error } = await bff
        .from("documents")
        .select("id, signature_status, file_url")
        .eq("contract_id", createdContractId)
        .eq("document_type", "bulletin_souscription")
        .maybeSingle();

      if (error) {
        console.error("Error fetching bulletin:", error);
        toast.error("Erreur lors de la vérification du bulletin");
        return;
      }

      if (!bulletinDoc) {
        toast.error("Le bulletin de souscription doit être généré");
        return;
      }

      // Marquer le contrat comme actif
      await bff
        .from("contracts")
        .update({ status: "actif" })
        .eq("id", createdContractId);

      if (createdLeadId) {
        await bff
          .from("leads")
          .update({ status: "converti" })
          .eq("id", createdLeadId);
      }

      toast.success("Contrat créé avec succès !");
      setTimeout(() => onSuccess(), 500);
    } catch (error) {
      console.error("Error in handleBulletinCompleted:", error);
      toast.error("Erreur lors de la finalisation");
    }
  };

  const handleExternalIntegrationCompleted = async () => {
    if (!createdContractId) {
      toast.error("Erreur: Aucun contrat créé");
      return;
    }

    try {
      // Marquer le contrat comme terminé
      await bff
        .from("contracts")
        .update({ status: "actif" })
        .eq("id", createdContractId);

      if (createdLeadId) {
        await bff
          .from("leads")
          .update({ status: "converti" })
          .eq("id", createdLeadId);
      }

      toast.success("Souscription externe terminée avec succès !");
      setTimeout(() => onSuccess(), 500);
    } catch (error) {
      console.error("Error completing external integration:", error);
      toast.error("Erreur lors de la finalisation");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.lead_id) {
      toast.error("Veuillez sélectionner un client");
      return;
    }

    setLoading(true);

    try {
      const user = await getUser();
      if (!user) throw new Error("Non authentifié");

      const contractNumber = formData.contract_number.trim();
      if (!contractNumber) {
        toast.error("Veuillez saisir un numéro de contrat");
        setLoading(false);
        return;
      }

      const { data: contract, error: contractError } = await bff
        .from("contracts")
        .insert({
          contract_number: contractNumber,
          owner_id: user.id,
          lead_id: formData.lead_id,
          product_id: selectedProduct?.id || selectedProduct?.productId || null,
          company_id: selectedProduct?.company_id || selectedProduct?.companyId || null,
          premium_amount: parseFloat(formData.premium_amount),
          commission_rate: parseFloat(formData.commission_rate),
          commission_amount: commissionAmount,
          start_date: formData.start_date,
          notes: formData.notes,
          status: selectedProduct?.isExternal ? 'en_attente_souscription_externe' : 'en_attente_devoir_conseil',
        })
        .select()
        .single();

      if (contractError) {
        if ((contractError as any).code === '23505' || contractError.message?.includes('contracts_contract_number_key')) {
          toast.error("Ce numéro de contrat est déjà utilisé. Saisissez un autre numéro.");
          setTimeout(() => formRef.current?.querySelector<HTMLInputElement>('#contract_number')?.focus(), 0);
          setLoading(false);
          return;
        }
        throw contractError;
      }

      await bff
        .from("leads")
        .update({ status: "en_cours" })
        .eq("id", formData.lead_id);

      toast.success("Contrat créé avec succès !");
      setCreatedContractId(contract.id);
      setCreatedLeadId(formData.lead_id);
      setCurrentStep(3);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la création du contrat");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Déterminer le nombre d'étapes selon le type de produit
  const totalSteps = selectedProduct?.isExternal ? 3 : 4;

  return (
    <div className="space-y-6">
      {/* Progress indicator - 3 ou 4 étapes */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {/* Step 1: Produit */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
            currentStep === 1
              ? "bg-gradient-primary text-white shadow-glow"
              : currentStep > 1
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
          )}>
            {currentStep > 1 ? <Check className="w-4 h-4" /> : "1"}
          </div>
          <span className={cn(
            "text-sm font-light transition-colors hidden sm:inline",
            currentStep === 1 ? "text-foreground" : "text-muted-foreground"
          )}>
            Produit
          </span>
        </div>

        <div className="h-px w-8 sm:w-12 bg-border/50" />

        {/* Step 2: Détails */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
            currentStep === 2
              ? "bg-gradient-primary text-white shadow-glow"
              : currentStep > 2
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
          )}>
            {currentStep > 2 ? <Check className="w-4 h-4" /> : "2"}
          </div>
          <span className={cn(
            "text-sm font-light transition-colors hidden sm:inline",
            currentStep === 2 ? "text-foreground" : "text-muted-foreground"
          )}>
            Détails
          </span>
        </div>

        <div className="h-px w-8 sm:w-12 bg-border/50" />

        {/* Step 3: Devoir de Conseil OU Souscription externe */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
            currentStep === 3
              ? "bg-gradient-primary text-white shadow-glow"
              : currentStep > 3
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
          )}>
            {currentStep > 3 ? <Check className="w-4 h-4" /> : "3"}
          </div>
          <span className={cn(
            "text-sm font-light transition-colors hidden sm:inline",
            currentStep === 3 ? "text-foreground" : "text-muted-foreground"
          )}>
            {selectedProduct?.isExternal ? "Souscription" : "Devoir Conseil"}
          </span>
        </div>

        {/* Step 4: Bulletin (seulement pour produits internes) */}
        {!selectedProduct?.isExternal && (
          <>
            <div className="h-px w-8 sm:w-12 bg-border/50" />
            <div className="flex items-center gap-2">
              <div className={cn(
                "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
                currentStep === 4
                  ? "bg-gradient-primary text-white shadow-glow"
                  : "bg-muted text-muted-foreground"
              )}>
                4
              </div>
              <span className={cn(
                "text-sm font-light transition-colors hidden sm:inline",
                currentStep === 4 ? "text-foreground" : "text-muted-foreground"
              )}>
                Bulletin
              </span>
            </div>
          </>
        )}
      </div>

      {/* Step 1: Sélection produit */}
      {currentStep === 1 && (
        <div className="space-y-8 animate-fade-in">
          <TopProductsSection onSelectProduct={handleProductSelect} />

          <details className="group">
            <summary className="cursor-pointer list-none">
              <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground/60 hover:text-muted-foreground transition-colors">
                <span className="font-light">Voir tous les autres produits</span>
                <svg
                  className="w-4 h-4 transition-transform group-open:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </summary>
            <div className="pt-4 animate-fade-in">
              <ProductsTable onSelectProduct={handleProductSelect} />
            </div>
          </details>
        </div>
      )}

      {/* Step 2: Détails du contrat */}
      {currentStep === 2 && (
        <div className="space-y-6 animate-fade-in">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setCurrentStep(1)}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Changer de produit
          </Button>

          <div className="p-5 bg-gradient-to-br from-primary/5 to-background border border-primary/20 rounded-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center border border-primary/20">
                  <span className="text-base font-bold text-primary">
                    {selectedProduct?.company?.substring(0, 2).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{selectedProduct?.productName}</p>
                  <p className="text-xs text-muted-foreground font-light">{selectedProduct?.company}</p>
                  {selectedProduct?.isExternal && (
                    <span className="inline-block mt-1 text-[9px] bg-primary/10 text-primary px-2 py-0.5 rounded-md font-bold uppercase tracking-wider">
                      Externe Intégré
                    </span>
                  )}
                </div>
              </div>
              <Check className="w-5 h-5 text-primary" />
            </div>
          </div>

          <form onSubmit={handleSubmit} ref={formRef} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="lead_id" className="text-sm font-light">Client *</Label>
                <Select value={formData.lead_id} onValueChange={(value) => setFormData({ ...formData, lead_id: value })}>
                  <SelectTrigger className="h-11 glass-card border-border/30">
                    <SelectValue placeholder="Sélectionnez un client" />
                  </SelectTrigger>
                  <SelectContent className="glass-card border-border/30">
                    {leads.length === 0 ? (
                      <SelectItem value="no-leads" disabled>Aucun lead disponible</SelectItem>
                    ) : (
                      leads.map((lead) => (
                        <SelectItem key={lead.id} value={lead.id}>
                          {lead.first_name} {lead.last_name} {lead.email && `(${lead.email})`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="contract_number" className="text-sm font-light">Numéro de contrat *</Label>
                <Input
                  id="contract_number"
                  value={formData.contract_number}
                  onChange={(e) => setFormData({ ...formData, contract_number: e.target.value })}
                  required
                  placeholder="Saisissez le numéro de contrat"
                  className="h-11 glass-card border-border/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="premium_amount" className="text-sm font-light">Montant (€) *</Label>
                  <Input
                    id="premium_amount"
                    type="number"
                    step="0.01"
                    value={formData.premium_amount}
                    onChange={(e) => setFormData({ ...formData, premium_amount: e.target.value })}
                    required
                    placeholder="1500"
                    className="h-11 glass-card border-border/30"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="commission_rate" className="text-sm font-light">Commission (%) *</Label>
                    {rateSource !== 'none' && (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#c9a96e]/15 text-[#c9a96e]">
                        <Info className="w-3 h-3" />
                        Taux barème ({rateSource === 'user' ? 'agent' : rateSource === 'team' ? 'équipe' : 'produit'})
                      </span>
                    )}
                  </div>
                  <Input
                    id="commission_rate"
                    type="number"
                    step="0.01"
                    value={formData.commission_rate}
                    onChange={(e) => { setFormData({ ...formData, commission_rate: e.target.value }); setRateSource('none'); }}
                    required
                    placeholder="5"
                    className="h-11 glass-card border-border/30"
                  />
                </div>
              </div>

              {commissionAmount > 0 && (
                <div className="p-4 bg-success/5 border border-success/20 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-light text-muted-foreground">Commission totale</span>
                    <span className="text-lg font-semibold text-success">
                      {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(commissionAmount)}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="start_date" className="text-sm font-light">Date de début *</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  required
                  className="h-11 glass-card border-border/30"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-light">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Informations complémentaires..."
                  rows={3}
                  className="glass-card border-border/30"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-gradient-primary hover:opacity-90 shadow-glow text-sm font-light"
            >
              {loading ? "Création en cours..." : "Créer le contrat et continuer"}
            </Button>
          </form>
        </div>
      )}

      {/* Step 3: Devoir de conseil OU Redirection externe */}
      {currentStep === 3 && createdContractId && createdLeadId && (
        <>
          {selectedProduct?.isExternal ? (
            <IntegrationRedirectStep
              companyName={selectedProduct.company}
              productName={selectedProduct.productName}
              externalUrl={selectedProduct.externalUrl}
              onComplete={handleExternalIntegrationCompleted}
            />
          ) : (
            <DevoirConseilStep
              contractId={createdContractId}
              leadId={createdLeadId}
              onCompleted={handleDevoirConseilCompleted}
            />
          )}
        </>
      )}

      {/* Step 4: Bulletin de souscription (seulement pour produits internes) */}
      {currentStep === 4 && createdContractId && createdLeadId && !selectedProduct?.isExternal && (
        <BulletinSouscriptionStep
          contractId={createdContractId}
          leadId={createdLeadId}
          onCompleted={handleBulletinCompleted}
        />
      )}

      {/* Modal de confirmation externe */}
      {selectedProduct && (
        <ExternalIntegrationModal
          isOpen={showExternalModal}
          onClose={() => setShowExternalModal(false)}
          onConfirm={handleExternalModalConfirm}
          companyName={selectedProduct.company}
          productName={selectedProduct.productName}
        />
      )}
    </div>
  );
};

export default ContractFormSimple;
