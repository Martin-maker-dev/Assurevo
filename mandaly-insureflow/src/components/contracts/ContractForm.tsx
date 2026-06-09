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
import { Upload, X, FileText } from "lucide-react";
import { toast } from "sonner";
import TopProductsSection from "./TopProductsSection";
import ProductsTable from "./ProductsTable";


interface ContractFormProps {
  onSuccess: () => void;
}

const ContractForm = ({ onSuccess }: ContractFormProps) => {
  const [loading, setLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const formRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState({
    contract_number: `CTR-${Date.now()}`,
    lead_id: "",
    premium_amount: "",
    commission_rate: "",
    start_date: new Date().toISOString().split('T')[0],
    notes: "",
    selected_product: "",
    product_id: "",
    company_id: "",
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
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error("Error fetching leads:", error);
    }
  };

  // Calcul automatique de la commission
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

  const handleProductSelect = async (product: any) => {
    const scrollAndHighlight = () => {
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (formRef.current) {
          formRef.current.style.border = '2px solid hsl(var(--primary))';
          formRef.current.style.transition = 'all 0.3s ease';
          setTimeout(() => {
            if (formRef.current) {
              formRef.current.style.border = '';
            }
          }, 2000);
        }
      }, 100);
    };

    try {
      // 1) Chemin direct (depuis ProductsTable) si les IDs sont fournis
      if (product?.productId && product?.companyId) {
        setFormData((prev) => ({
          ...prev,
          selected_product: `${product.company} - ${product.productName || product.name}`,
          product_id: product.productId,
          company_id: product.companyId,
        }));
        scrollAndHighlight();
        toast.success(`Produit sélectionné: ${product.productName || product.name}`);
        return;
      }

      // 2) Chemin "Top produits" (résolution tolérante via le backend)
      const companyName: string | undefined = product?.company;
      const prodName: string | undefined = product?.productName || product?.name;

      if (!companyName || !prodName) {
        toast.error("Produit invalide. Sélectionnez-le depuis la liste complète.");
        return;
      }

      // Recherche de la compagnie (essai strict puis partiel)
      let { data: company } = await bff
        .from('insurance_companies')
        .select('id, name')
        .ilike('name', companyName)
        .maybeSingle();

      if (!company) {
        const { data: companies } = await bff
          .from('insurance_companies')
          .select('id, name')
          .ilike('name', `%${companyName}%`)
          .limit(1);
        company = companies?.[0] || null;
      }

      if (!company) {
        toast.error("Compagnie introuvable. Sélectionnez le produit via la liste complète.");
        return;
      }

      // Recherche du produit dans la compagnie
      let { data: foundProduct } = await bff
        .from('insurance_products')
        .select('id, company_id, name')
        .eq('company_id', company.id)
        .ilike('name', `%${prodName}%`)
        .limit(1)
        .maybeSingle();

      if (!foundProduct) {
        const { data: alternatives } = await bff
          .from('insurance_products')
          .select('id, company_id, name')
          .eq('company_id', company.id)
          .ilike('name', prodName)
          .limit(1);
        foundProduct = alternatives?.[0] || null;
      }

      if (!foundProduct) {
        toast.error("Produit non trouvé dans le catalogue. Sélectionnez-le via la liste complète.");
        return;
      }

      setFormData((prev) => ({
        ...prev,
        selected_product: `${company.name} - ${foundProduct.name}`,
        product_id: foundProduct.id,
        company_id: foundProduct.company_id,
      }));
      scrollAndHighlight();
      toast.success(`Produit sélectionné: ${foundProduct.name}`);
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de la sélection du produit");
    }
  };

  const uploadDocument = async (file: File, contractId: string) => {
    const user = await getUser();
    if (!user) return null;

    // Récupérer le profile.id de l'utilisateur
    let { data: profile } = await bff
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    // Si le profil n'existe pas, utiliser upsert
    if (!profile) {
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

    // Create document record
    const { error: docError } = await bff
      .from('documents')
      .insert({
        contract_id: contractId,
        created_by: profile.id,
        name: file.name,
        document_type: 'contract',
        file_url: publicUrl,
        file_size: file.size,
        mime_type: file.type,
      });

    if (docError) throw docError;

    return publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.lead_id) {
      toast.error("Veuillez sélectionner un client");
      return;
    }

    if (uploadedFiles.length === 0) {
      toast.error("Veuillez ajouter au moins une pièce jointe");
      return;
    }

    if (!formData.product_id || !formData.company_id) {
      toast.error("Veuillez sélectionner un produit depuis la liste");
      return;
    }

    setLoading(true);

    try {
      const user = await getUser();
      if (!user) throw new Error("Non authentifié");

      // Create contract avec commission calculée
      const { data: contract, error: contractError } = await bff
        .from("contracts")
        .insert({
          contract_number: formData.contract_number,
          owner_id: user.id,
          lead_id: formData.lead_id,
          product_id: formData.product_id || null,
          company_id: formData.company_id || null,
          premium_amount: parseFloat(formData.premium_amount),
          commission_rate: parseFloat(formData.commission_rate),
          commission_amount: commissionAmount,
          start_date: formData.start_date,
          notes: formData.notes,
          status: 'devis',
        })
        .select()
        .single();

      if (contractError) throw contractError;

      // Upload documents
      if (uploadedFiles.length > 0) {
        await Promise.all(
          uploadedFiles.map(file => uploadDocument(file, contract.id))
        );
      }

      toast.success("Contrat créé avec succès !");
      onSuccess();
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la création du contrat");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section Top Produits */}
      <TopProductsSection onSelectProduct={handleProductSelect} />

      {/* Section Tous les produits */}
      <ProductsTable onSelectProduct={handleProductSelect} />

      {/* Séparateur */}
      <div className="relative mt-12">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border/50" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-4 text-muted-foreground font-light">
            Détails du contrat
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div ref={formRef} className="space-y-4 rounded-lg transition-all duration-300">
          {formData.selected_product && (
            <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Produit sélectionné</span>
                  <p className="text-sm font-medium text-foreground mt-1">{formData.selected_product}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFormData(prev => ({ ...prev, selected_product: "" }))}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="lead_id">Client (Lead) *</Label>
            <Select value={formData.lead_id} onValueChange={(value) => setFormData({ ...formData, lead_id: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez un client" />
              </SelectTrigger>
              <SelectContent>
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
            <p className="text-xs text-muted-foreground">
              Vous devez d'abord créer un lead avant de pouvoir créer un contrat
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="contract_number">Numéro de contrat *</Label>
            <Input
              id="contract_number"
              value={formData.contract_number}
              onChange={(e) => setFormData({ ...formData, contract_number: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="premium_amount">Montant (€) *</Label>
              <Input
                id="premium_amount"
                type="number"
                step="0.01"
                value={formData.premium_amount}
                onChange={(e) => setFormData({ ...formData, premium_amount: e.target.value })}
                required
                placeholder="Ex: 1500"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="commission_rate">Taux de commission (%) *</Label>
              <Input
                id="commission_rate"
                type="number"
                step="0.01"
                value={formData.commission_rate}
                onChange={(e) => setFormData({ ...formData, commission_rate: e.target.value })}
                required
                placeholder="Ex: 5"
              />
            </div>
          </div>

          {commissionAmount > 0 && (
            <div className="p-4 bg-success/10 border border-success/20 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Commission totale :</span>
                <span className="text-lg font-bold text-success">
                  {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(commissionAmount)}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="start_date">Date de début *</Label>
            <Input
              id="start_date"
              type="date"
              value={formData.start_date}
              onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Informations complémentaires..."
              rows={3}
            />
          </div>

          {/* Upload de documents */}
          <div className="space-y-4">
            <Label>Pièces jointes *</Label>

            <Card className="p-4 border-dashed">
              <Label htmlFor="file-upload" className="cursor-pointer">
                <div className="flex flex-col items-center gap-2 py-4">
                  <Upload className="w-8 h-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Cliquez pour télécharger des documents
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PDF, DOCX, XLSX (max. 20MB)
                  </p>
                </div>
              </Label>
              <Input
                id="file-upload"
                type="file"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                accept=".pdf,.doc,.docx,.xls,.xlsx"
              />
            </Card>

            {uploadedFiles.length > 0 && (
              <div className="space-y-2">
                {uploadedFiles.map((file, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary" />
                      <span className="text-sm">{file.name}</span>
                      <span className="text-xs text-muted-foreground">
                        ({(file.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeFile(index)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <Button type="submit" disabled={loading} className="w-full bg-gradient-primary hover:opacity-90 shadow-glow">
          {loading ? "Création en cours..." : "Créer le contrat"}
        </Button>
      </form>
    </div>
  );
};

export default ContractForm;
