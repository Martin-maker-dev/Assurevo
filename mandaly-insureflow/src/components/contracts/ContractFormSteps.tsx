import { useState, useEffect, useRef } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Upload, X, FileText, Check, ArrowLeft, Info } from "lucide-react";
import { toast } from "sonner";
import TopProductsSection from "./TopProductsSection";
import ProductsTable from "./ProductsTable";
import { TopProduct } from "@/lib/constants/top-products";
import { cn } from "@/lib/utils";
import DevoirConseilStep from "./DevoirConseilStep";
import BulletinSouscriptionStep from "./BulletinSouscriptionStep";
import SignatureSuiviStep from "./SignatureSuiviStep";
import ExternalBulletinStep from "./ExternalBulletinStep";
import ExternalIntegrationModal from "./ExternalIntegrationModal";
import { findExternalProductConfig, isExternalIntegrated } from "@/lib/constants/external-products";
import { useProfessionalInfoCheck } from "@/hooks/useProfessionalInfoCheck";
import { ProfessionalInfoModal } from "@/components/ProfessionalInfoModal";
import { useUserRole } from "@/hooks/useUserRole";

interface ContractFormStepsProps {
  onSuccess: () => void;
  contractId?: string; // Optional: for editing existing contracts
}

const ContractFormSteps = ({ onSuccess, contractId }: ContractFormStepsProps) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [createdContractId, setCreatedContractId] = useState<string | null>(contractId || null);
  const [hasInitiallyDetectedStep, setHasInitiallyDetectedStep] = useState(false);
  const [createdLeadId, setCreatedLeadId] = useState<string | null>(null);
  const [productCategory, setProductCategory] = useState<string>("");
  const formRef = useRef<HTMLFormElement>(null);
  const [showExternalModal, setShowExternalModal] = useState(false);
  const [pendingProduct, setPendingProduct] = useState<any>(null);
  const [rateSource, setRateSource] = useState<'none' | 'product' | 'team' | 'user'>('none');
  const { userId } = useUserRole();
  const { checkAndWarn, showModal: showProfessionalModal, setShowModal: setShowProfessionalModal, refetch: refetchProfessionalInfo } = useProfessionalInfoCheck();

  const [formData, setFormData] = useState({
    contract_number: "",
    lead_id: "",
    premium_amount: "",
    commission_rate: "",
    start_date: new Date().toISOString().split('T')[0],
    notes: "",
    document_type: "devoir_conseil" as "devoir_conseil" | "bulletin_souscription",
  });

  useEffect(() => {
    fetchLeads();
    if (contractId) {
      detectCurrentStep();
    }
  }, [contractId]);

  const detectCurrentStep = async () => {
    if (!contractId) return;

    // Allow initial detection, then prevent auto-navigation on steps 4 & 5
    if (hasInitiallyDetectedStep && (currentStep === 4 || currentStep === 5)) {
      console.log('⏸️ Skipping auto-detect - user is at step', currentStep);
      return;
    }

    try {
      // Fetch contract details with category info
      const { data: contract, error: contractError } = await bff
        .from("contracts")
        .select(`
          *, 
          insurance_products(*, category:insurance_categories(id, name, code)), 
          insurance_companies(*), 
          lead_id
        `)
        .eq("id", contractId)
        .single();

      if (contractError) throw contractError;

      setCreatedLeadId(contract.lead_id);

      const productData = contract.insurance_products || {
        id: contract.product_id,
        productName: "Produit sélectionné",
        company: contract.insurance_companies?.name || "Compagnie"
      };

      setSelectedProduct({
        ...productData,
        company: contract.insurance_companies?.name || productData.company?.name || "Compagnie",
        productName: productData.name || productData.productName,
      });

      // Récupérer le nom de la catégorie pour la vérification externe
      if (contract.insurance_products?.category?.name) {
        setProductCategory(contract.insurance_products.category.name);
      }

      // Check for documents to determine current step
      const { data: documents } = await bff
        .from("documents")
        .select("document_type, signature_status")
        .eq("contract_id", contractId)
        .order("created_at", { ascending: false });

      if (!documents || documents.length === 0) {
        // No documents yet, go to step 3 (devoir de conseil) - only if not already there
        if (currentStep < 3) setCurrentStep(3);
        return;
      }

      // Check if devoir de conseil exists
      const devoirConseil = documents.find(d => d.document_type === "devoir_conseil");
      const bulletin = documents.find(d => d.document_type === "bulletin_souscription");

      if (bulletin?.signature_status === 'completed') {
        // Bulletin signed, go to step 5 (suivi final) - only if not already at steps 4 or 5
        // CRITICAL: Don't auto-advance if user is actively working on step 4
        if (currentStep < 4) setCurrentStep(5);
      } else if (bulletin && currentStep < 4) {
        // Bulletin exists but not signed, go to step 4 only if coming from earlier steps
        // Don't auto-advance if already at step 4
        setCurrentStep(4);
      } else if (devoirConseil) {
        // Devoir exists - check if it has been sent or signed
        // Only skip to step 4 if devoir has been sent/signed
        const devoirSentOrSigned = ['sent', 'viewed', 'opened', 'completed'].includes(devoirConseil.signature_status || '');

        if (devoirSentOrSigned && !bulletin && currentStep < 4) {
          // Devoir sent/signed but no bulletin, go to step 4
          setCurrentStep(4);
        } else if (currentStep < 3) {
          // Devoir exists but not sent, stay at step 3
          setCurrentStep(3);
        }
      } else if (currentStep < 3) {
        // No devoir yet, start at step 3 only if before that
        setCurrentStep(3);
      }

      // Mark that initial detection is complete
      setHasInitiallyDetectedStep(true);
    } catch (error) {
      console.error("Error detecting current step:", error);
      setCurrentStep(1);
      setHasInitiallyDetectedStep(true);
    }
  };

  const fetchLeads = async () => {
    try {
      const user = await getUser();
      if (!user) return;

      const { data, error } = await bff
        .from("leads")
        .select("id, first_name, last_name, email, phone")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error("Error fetching leads:", error);
    }
  };

  const commissionAmount = formData.premium_amount && formData.commission_rate
    ? (parseFloat(formData.premium_amount) * parseFloat(formData.commission_rate)) / 100
    : 0;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setUploadedFiles(prev => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleProductSelect = async (product: TopProduct | any) => {
    // Récupérer la catégorie du produit pour la vérification externe
    let categoryName = "";
    if (product.category_id) {
      try {
        const { data: category } = await bff
          .from("insurance_categories")
          .select("name")
          .eq("id", product.category_id)
          .single();

        if (category) {
          categoryName = category.name;
          setProductCategory(category.name);
        }
      } catch (error) {
        console.error("Error fetching category:", error);
      }
    } else if (product.category?.name) {
      categoryName = product.category.name;
      setProductCategory(product.category.name);
    }

    // Auto-fill commission rate from barème
    const productId = product?.id || product?.productId;
    if (productId) {
      try {
        const authUser = await getUser();
        if (authUser) {
          const { data: userProfile } = await bff.from('profiles').select('id').eq('user_id', authUser.id).single();
          if (userProfile) {
            const { data: membership } = await bff.from('profile_memberships')
              .select('cabinet_id, team_id').eq('profile_id', userProfile.id).maybeSingle();
            if (membership?.cabinet_id) {
              const today = new Date().toISOString().split('T')[0];
              const { data: templates } = await bff
                .from('commission_rate_templates')
                .select('*')
                .eq('cabinet_id', membership.cabinet_id)
                .eq('product_id', productId)
                .lte('effective_from', today)
                .or('effective_to.is.null,effective_to.gte.' + today);

              if (templates && templates.length > 0) {
                let match = templates.find((t: any) => t.user_id === authUser.id);
                let source: 'user' | 'team' | 'product' = 'user';
                if (!match && membership.team_id) {
                  match = templates.find((t: any) => t.team_id === membership.team_id && !t.user_id);
                  source = 'team';
                }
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
        // Silently fail — manual entry always available
      }
    }

    // Vérifier si le produit est externe intégré
    const companyName = product.company || product.company?.name || "";
    const externalConfig = findExternalProductConfig(companyName, categoryName);
    const isExternal = externalConfig?.type === 'external_integrated' && !!externalConfig.externalUrl;

    // Vérifier si l'utilisateur a demandé à ne plus voir la modale pour ce partenaire
    const dontShowKey = `dont-show-external-modal-${companyName.toLowerCase().replace(/\s+/g, '-')}`;
    const dontShowAgain = localStorage.getItem(dontShowKey) === 'true';

    if (isExternal && !dontShowAgain) {
      // Afficher la modale de confirmation
      setPendingProduct(product);
      setShowExternalModal(true);
    } else {
      // Produit non externe ou utilisateur a choisi de ne plus voir la modale
      setSelectedProduct(product);
      setCurrentStep(2);
      toast.success(`Produit sélectionné: ${product.productName || product.name}`);
    }
  };

  const handleExternalModalConfirm = (dontShowAgain: boolean) => {
    if (!pendingProduct) return;

    // Sauvegarder la préférence si demandé
    if (dontShowAgain) {
      const companyName = pendingProduct.company || pendingProduct.company?.name || "";
      const dontShowKey = `dont-show-external-modal-${companyName.toLowerCase().replace(/\s+/g, '-')}`;
      localStorage.setItem(dontShowKey, 'true');
    }

    // Continuer avec la sélection du produit
    setSelectedProduct(pendingProduct);
    setShowExternalModal(false);
    setPendingProduct(null);
    setCurrentStep(2);
    toast.success(`Produit sélectionné: ${pendingProduct.productName || pendingProduct.name}`);
  };

  const handleExternalModalClose = () => {
    setShowExternalModal(false);
    setPendingProduct(null);
  };

  const handleDevoirConseilCompleted = async () => {
    // Validation: Check document status before progressing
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

      // Vérifier l'état de signature sans forcer de mise à jour
      // Les statuts sont déjà gérés automatiquement par DevoirConseilStep
      if (doc.signature_status === "completed") {
        toast.success("Devoir de conseil signé ! Passez au bulletin de souscription.");
        // Mettre à jour le lead seulement
        if (createdLeadId) {
          await bff
            .from("leads")
            .update({ status: "devis_envoye" })
            .eq("id", createdLeadId);
        }
      } else if (doc.signature_status === "sent" || doc.signature_status === "viewed" || doc.signature_status === "opened") {
        toast.success("Le devoir de conseil a été envoyé. Vous pouvez continuer au bulletin de souscription.");
      } else if (doc.signature_status === "pending") {
        toast.warning("Le devoir de conseil doit être envoyé en signature avant de continuer.");
        return;
      } else {
        toast.warning("Le devoir de conseil doit être envoyé en signature avant de continuer.");
        return;
      }

      // Passer à l'étape 4
      setCurrentStep(4);
    } catch (error) {
      console.error("Error in validation:", error);
      toast.error("Erreur lors de la validation");
    }
  };

  const handleBulletinCompleted = async () => {
    // Vérifier que le bulletin existe avant de permettre le passage à l'étape suivante
    if (!createdContractId) {
      toast.error("Erreur: Aucun contrat créé");
      return;
    }

    try {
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
        toast.error("Le bulletin de souscription doit être généré avant de passer au suivi");
        return;
      }

      // Document existe, on peut passer au suivi
      console.log("✅ Bulletin found, moving to step 5");
      setCurrentStep(5);
    } catch (error) {
      console.error("Error in handleBulletinCompleted:", error);
      toast.error("Erreur lors de la validation");
    }
  };

  const handleWorkflowComplete = () => {
    // Small delay to ensure DB is updated
    setTimeout(() => {
      onSuccess();
    }, 500);
  };

  const uploadDocument = async (file: File, contractId: string, documentType: string) => {
    const user = await getUser();
    if (!user) return null;

    let { data: profile } = await bff
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    // Si le profil n'existe pas, utiliser upsert
    if (!profile) {
      // Extraire first_name et last_name depuis user_metadata ou email
      const emailName = user.email?.split('@')[0] || 'Utilisateur';
      const firstName = user.user_metadata?.first_name || emailName;
      const lastName = user.user_metadata?.last_name || '';

      const { data: newProfile, error: profileError } = await bff
        .from("profiles")
        .upsert({
          user_id: user.id,
          email: user.email,
          first_name: firstName,
          last_name: lastName
        }, {
          onConflict: 'user_id'
        })
        .select("id")
        .single();

      if (profileError) {
        // Essayer de récupérer le profil existant
        const { data: retryProfile } = await bff
          .from("profiles")
          .select("id")
          .eq("user_id", user.id)
          .single();

        if (!retryProfile) throw new Error("Impossible de créer ou récupérer le profil");
        profile = retryProfile;
      } else {
        profile = newProfile;
      }
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${contractId}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await bff.storage
      .from('documents')
      .upload(fileName, file);

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = bff.storage
      .from('documents')
      .getPublicUrl(fileName);

    const { error: docError } = await bff
      .from('documents')
      .insert({
        contract_id: contractId,
        created_by: profile.id,
        name: file.name,
        document_type: documentType,
        file_url: publicUrl,
        file_size: file.size,
        mime_type: file.type,
      });

    if (docError) throw docError;

    return publicUrl;
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Vérifier que les informations professionnelles sont complètes
    if (!checkAndWarn()) {
      return;
    }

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
          product_id: selectedProduct?.id || null,
          company_id: selectedProduct?.company_id || null,
          premium_amount: parseFloat(formData.premium_amount),
          commission_rate: parseFloat(formData.commission_rate),
          commission_amount: commissionAmount,
          start_date: formData.start_date,
          notes: formData.notes,
          status: 'en_attente_devoir_conseil',
        })
        .select()
        .single();

      if (contractError) {
        if ((contractError as any).code === '23505' || contractError.message?.includes('contracts_contract_number_key')) {
          toast.error("Ce numéro de contrat est déjà utilisé. Saisissez un autre texte.");
          setTimeout(() => formRef.current?.querySelector<HTMLInputElement>('#contract_number')?.focus(), 0);
          setLoading(false);
          return;
        }
        throw contractError;
      }

      // Mettre à jour le statut du lead à "en_cours" car on démarre le processus
      await bff
        .from("leads")
        .update({ status: "en_cours" })
        .eq("id", formData.lead_id);

      toast.success("Contrat créé avec succès !");
      setCreatedContractId(contract.id);
      setCreatedLeadId(formData.lead_id);
      setCurrentStep(3); // Go to devoir de conseil step
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la création du contrat");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Modale de confirmation pour produits externes */}
      <ExternalIntegrationModal
        isOpen={showExternalModal}
        onClose={handleExternalModalClose}
        onConfirm={handleExternalModalConfirm}
        companyName={pendingProduct?.company || pendingProduct?.company?.name || ""}
        productName={pendingProduct?.productName || pendingProduct?.name || ""}
      />

      {/* Progress indicator - 4 steps */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {/* Step 1: Product */}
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

        {/* Step 2: Details */}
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

        {/* Step 3: Devoir de conseil */}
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
            Conseil
          </span>
        </div>

        <div className="h-px w-8 sm:w-12 bg-border/50" />

        {/* Step 4: Bulletin */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
            currentStep === 4
              ? "bg-gradient-primary text-white shadow-glow"
              : currentStep > 4
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
          )}>
            {currentStep > 4 ? <Check className="w-4 h-4" /> : "4"}
          </div>
          <span className={cn(
            "text-sm font-light transition-colors hidden sm:inline",
            currentStep === 4 ? "text-foreground" : "text-muted-foreground"
          )}>
            Bulletin
          </span>
        </div>

        <div className="h-px w-8 sm:w-12 bg-border/50" />

        {/* Step 5: Suivi */}
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium transition-all duration-300",
            currentStep === 5
              ? "bg-gradient-primary text-white shadow-glow"
              : "bg-muted text-muted-foreground"
          )}>
            5
          </div>
          <span className={cn(
            "text-sm font-light transition-colors hidden sm:inline",
            currentStep === 5 ? "text-foreground" : "text-muted-foreground"
          )}>
            Suivi
          </span>
        </div>
      </div>

      {/* Step 1: Sélection produit */}
      {currentStep === 1 && (
        <div className="space-y-8 animate-fade-in">
          {/* Top Produits - Premium */}
          <TopProductsSection onSelectProduct={handleProductSelect} />

          {/* Autres produits - Discret */}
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
          {/* Bouton retour */}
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

          {/* Produit sélectionné */}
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
                </div>
              </div>
              <Check className="w-5 h-5 text-primary" />
            </div>
          </div>

          {/* Formulaire */}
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
                  placeholder="Saisissez le numéro de contrat (texte libre)"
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

      {/* Step 3: Devoir de conseil */}
      {currentStep === 3 && createdContractId && createdLeadId && (
        <DevoirConseilStep
          contractId={createdContractId}
          leadId={createdLeadId}
          onCompleted={handleDevoirConseilCompleted}
        />
      )}

      {/* Step 4: Bulletin de souscription */}
      {currentStep === 4 && createdContractId && createdLeadId && (() => {
        // Vérifier si le produit est externe intégré
        const companyName = selectedProduct?.company || selectedProduct?.company?.name || "";
        const externalConfig = findExternalProductConfig(companyName, productCategory);
        const isExternal = externalConfig?.type === 'external_integrated' && !!externalConfig.externalUrl;

        if (isExternal && externalConfig) {
          return (
            <ExternalBulletinStep
              contractId={createdContractId}
              leadId={createdLeadId}
              companyName={companyName}
              productName={selectedProduct?.productName || selectedProduct?.name || "Produit"}
              externalUrl={externalConfig.externalUrl}
              onCompleted={handleBulletinCompleted}
            />
          );
        }

        return (
          <BulletinSouscriptionStep
            contractId={createdContractId}
            leadId={createdLeadId}
            onCompleted={handleBulletinCompleted}
          />
        );
      })()}

      {/* Step 5: Suivi */}
      {currentStep === 5 && createdContractId && (
        <SignatureSuiviStep
          contractId={createdContractId}
          onClose={handleWorkflowComplete}
        />
      )}

      {/* Modal des informations professionnelles */}
      <ProfessionalInfoModal
        open={showProfessionalModal}
        onOpenChange={setShowProfessionalModal}
        userId={userId || undefined}
        isRequired={false}
        onComplete={() => {
          refetchProfessionalInfo();
          setShowProfessionalModal(false);
        }}
      />
    </div>
  );
};

export default ContractFormSteps;
