import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileText, Loader2, CheckCircle2, Send, Eye, AlertCircle, Download } from "lucide-react";
import { toast } from "sonner";
import { SignatureRequestForm } from "@/components/documents/SignatureRequestForm";
import { Badge } from "@/components/ui/badge";
import { BulletinSouscriptionForm } from "@/components/contracts/BulletinSouscriptionForm";
import { type BulletinSouscriptionFormData } from "@/lib/validations/bulletin";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import DocusealBulletinEmbed from "./DocusealBulletinEmbed";
import DocuSealViewer from "@/components/documents/DocuSealViewer";
import DOMPurify from "dompurify";

interface BulletinSouscriptionStepProps {
  contractId: string;
  leadId: string;
  onCompleted: () => void;
}

/** Leads store civility as m/mme/mlle; bulletin Zod expects Femme | Homme. */
function mapLeadCivilityToBulletin(
  civility: string | null | undefined
): "Femme" | "Homme" | undefined {
  if (!civility) return undefined;
  const v = String(civility).toLowerCase();
  if (v === "m") return "Homme";
  if (v === "mme" || v === "mlle") return "Femme";
  if (civility === "Homme" || v === "homme") return "Homme";
  if (civility === "Femme" || v === "femme") return "Femme";
  return undefined;
}

const BulletinSouscriptionStep = ({ contractId, leadId, onCompleted }: BulletinSouscriptionStepProps) => {
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [document, setDocument] = useState<any>(null);
  const [lead, setLead] = useState<any>(null);
  const [contract, setContract] = useState<any>(null);
  const [showSignatureForm, setShowSignatureForm] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [generatedHTML, setGeneratedHTML] = useState<string>("");
  const [defaultFormValues, setDefaultFormValues] = useState<Partial<BulletinSouscriptionFormData> | undefined>();

  useEffect(() => {
    fetchExistingDocument();
    fetchLead();
    fetchContract();
  }, [contractId]);

  const fetchContract = async () => {
    try {
      const { data, error } = await bff
        .from("contracts")
        .select(`
          *,
          insurance_products (
            id,
            name,
            category_id,
            category:insurance_categories(name)
          ),
          insurance_companies (
            id,
            name
          )
        `)
        .eq("id", contractId)
        .single();

      if (error) throw error;
      setContract(data);
    } catch (error) {
      console.error("Error fetching contract:", error);
    }
  };

  const fetchLead = async () => {
    try {
      const { data, error } = await bff
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .single();

      if (error) throw error;
      setLead(data);

      // Pre-fill form only with available lead data (no hardcoded test data)
      if (data) {
        setDefaultFormValues({
          adherent: {
            civilite: mapLeadCivilityToBulletin(data.civility),
            nomUsage: data.last_name,
            prenom: data.first_name,
            nomNaissance: data.last_name,
            dateNaissance: data.date_of_birth,
            profession: data.profession,
            adresse: data.address,
            codePostal: data.postal_code,
            ville: data.city,
            telephoneMobile: data.phone,
            email: data.email,
          },
          lieuSignature: data.city,
        });
      }
    } catch (error) {
      console.error("Error fetching lead:", error);
    }
  };

  const fetchExistingDocument = async () => {
    try {
      const { data, error } = await bff
        .from("documents")
        .select("*")
        .eq("contract_id", contractId)
        .eq("document_type", "bulletin_souscription")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setDocument(data);
        // Don't auto-complete - let user click "Suivant" when ready
      }
    } catch (error) {
      console.error("Error fetching document:", error);
    }
  };

  const handleGenerateBulletin = async (formData: BulletinSouscriptionFormData) => {
    setGenerating(true);
    try {
      const user = await getUser();
      if (!user) throw new Error("Non authentifié");

      // Get agent profile info
      let { data: profile } = await bff
        .from("profiles")
        .select("id, first_name, last_name, email")
        .eq("user_id", user.id)
        .single();

      // Si le profil n'existe pas, utiliser upsert pour le créer ou le mettre à jour
      if (!profile) {
        console.log('Profil non trouvé, tentative de création avec upsert...', {
          user_id: user.id,
          email: user.email
        });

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
          .select("id, first_name, last_name, email")
          .single();

        if (profileError) {
          console.error('Erreur upsert profil:', profileError);
          // En dernier recours, essayer de récupérer le profil à nouveau
          const { data: retryProfile } = await bff
            .from("profiles")
            .select("id, first_name, last_name, email")
            .eq("user_id", user.id)
            .single();

          if (retryProfile) {
            profile = retryProfile;
            console.log('Profil récupéré après erreur:', profile);
          } else {
            throw new Error(`Impossible de créer ou récupérer le profil: ${profileError.message}`);
          }
        } else {
          profile = newProfile;
          console.log('Profil créé avec succès:', profile);
        }
      }

      // Note: Dans cette approche, on ne génère plus de PDF ici
      // Le bulletin sera rempli directement dans DocuSeal via le template
      // On crée un record de document avec les données du formulaire dans metadata
      // Ces données seront utilisées pour pré-remplir le template DocuSeal

      // Prepare document data with metadata
      console.log('📝 Saving bulletin with form data:');
      console.log('  - Top level fields:', Object.keys(formData).length);
      console.log('  - Has adherent:', !!formData.adherent);
      console.log('  - Adherent fields:', formData.adherent ? Object.keys(formData.adherent).length : 0);
      console.log('  - Full form data:', JSON.stringify(formData, null, 2));

      const documentInsert: any = {
        name: `Bulletin de souscription - ${contract?.contract_number || contractId}`,
        contract_id: contractId,
        lead_id: leadId,
        created_by: profile.id,
        document_type: "bulletin_souscription",
        signature_status: "pending",
        signature_provider: "docuseal",
        metadata: formData, // Store form data for pre-filling DocuSeal
      };

      const { data: documentData, error: docError } = await bff
        .from("documents")
        .insert(documentInsert)
        .select()
        .single();

      if (docError) {
        console.error('❌ Error creating document:', docError);
        // Check if metadata column issue
        if (docError.message?.includes('metadata')) {
          console.error('⚠️ Metadata column may not exist. Run migration 20250201000000_add_documents_metadata.sql');
        }
        throw docError;
      }

      console.log('✅ Document created with ID:', documentData.id);
      console.log('Metadata saved:', !!documentData.metadata);

      toast.success("Document créé avec succès. Vous pouvez maintenant le signer.");
      setDocument(documentData);
      setShowForm(false);

      // Mettre à jour le statut du contrat à bulletin_genere
      await bff
        .from("contracts")
        .update({ status: "bulletin_genere" })
        .eq("id", contractId);

      // Force immediate refresh
      await fetchExistingDocument();
    } catch (error: any) {
      console.error("Error creating bulletin document:", error);
      toast.error(error.message || "Erreur lors de la création du document");
    } finally {
      setGenerating(false);
    }
  };

  const handleSignatureSuccess = async () => {
    toast.success("Demande de signature envoyée avec succès");
    setShowSignatureForm(false);

    // Mettre à jour le statut du contrat à bulletin_envoye
    await bff
      .from("contracts")
      .update({ status: "bulletin_envoye" })
      .eq("id", contractId);

    // Refresh document to get updated status
    await fetchExistingDocument();
  };

  useEffect(() => {
    if (!document?.id || document.signature_status === "completed") return;

    const docId = document.id as string;
    const t = window.setInterval(async () => {
      const { data: updatedDoc } = await bff
        .from("documents")
        .select("*")
        .eq("id", docId)
        .maybeSingle();

      if (!updatedDoc) return;
      setDocument(updatedDoc);

      if (updatedDoc.signature_status === "completed") {
        toast.success("Le bulletin de souscription a été signé !");
        await bff
          .from("contracts")
          .update({ status: "bulletin_signe" })
          .eq("id", contractId);
      }
    }, 3000);

    return () => window.clearInterval(t);
  }, [document?.id, document?.signature_status, contractId]);

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      pending: { label: "En attente", variant: "secondary" },
      agent_signed: { label: "Signé par l'agent", variant: "default" },
      sent: { label: "Envoyé", variant: "default" },
      viewed: { label: "Consulté", variant: "default" },
      opened: { label: "En cours", variant: "default" },
      completed: { label: "Signé", variant: "default" },
      declined: { label: "Refusé", variant: "destructive" },
      expired: { label: "Expiré", variant: "destructive" }
    };

    const config = statusConfig[status] || { label: status, variant: "outline" };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  // Show form if no document exists
  if (!document && !showForm) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center border border-primary/20">
              <FileText className="w-10 h-10 text-primary" />
            </div>
          </div>

          <div className="text-center">
            <h3 className="text-lg font-semibold">Bulletin de souscription</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Complétez le formulaire ci-dessous pour générer le bulletin de souscription
            </p>
          </div>

          <Button
            onClick={() => setShowForm(true)}
            className="w-full bg-gradient-primary hover:opacity-90"
          >
            <FileText className="w-4 h-4 mr-2" />
            Remplir le bulletin de souscription
          </Button>
        </div>
      </div>
    );
  }

  // Show form
  if (showForm && !document) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Bulletin de souscription</h3>
          <Button variant="ghost" onClick={() => setShowForm(false)}>
            Annuler
          </Button>
        </div>

        <BulletinSouscriptionForm
          contractId={contractId}
          defaultValues={defaultFormValues}
          onSubmit={handleGenerateBulletin}
          isLoading={generating}
        />
      </div>
    );
  }

  // If contract status is bulletin_envoye - show success message
  if (contract?.status === "bulletin_envoye") {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-primary/20 flex items-center justify-center border border-primary/20">
              <CheckCircle2 className="w-10 h-10 text-primary" />
            </div>
          </div>

          <div className="text-center">
            <h3 className="text-lg font-semibold text-primary">Bulletin envoyé au client avec succès</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Le bulletin a été envoyé à {lead?.email} pour signature.
            </p>
          </div>

          <Card className="p-4 bg-primary/5 border-primary/20">
            <div className="flex items-start gap-3">
              <Send className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-primary">En attente de signature du client</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Le client recevra une notification dès qu'il aura signé le document.
                </p>
              </div>
            </div>
          </Card>

          {/* Document info */}
          {document && (
            <Card className="p-6 bg-muted/30 border-border/50">
              <div className="flex items-start gap-4">
                <FileText className="w-6 h-6 text-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-medium">{document.name}</h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    Envoyé à {lead?.first_name} {lead?.last_name} ({lead?.email})
                  </p>
                  {document.sent_at && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Le {format(new Date(document.sent_at), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Action buttons */}
          {document?.file_url && (
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="outline"
                onClick={() => window.open(document.file_url, '_blank')}
                className="flex-1"
              >
                <Eye className="w-4 h-4 mr-2" />
                Voir le document
              </Button>
            </div>
          )}

          <Button
            onClick={onCompleted}
            className="w-full bg-gradient-primary hover:opacity-90"
          >
            Suivant : Passer au suivi →
          </Button>
        </div>
      </div>
    );
  }

  // If document exists and pending or agent_signed - show DocuSeal embed for agent to review/sign
  if (document && (document.signature_status === "pending" || document.signature_status === "agent_signed")) {
    return (
      <div className="space-y-6 animate-fade-in">
        <DocusealBulletinEmbed
          contractId={contractId}
          leadId={leadId}
          documentId={document.id}
          onCompleted={async () => {
            console.log('🔄 DocuSeal embed completed, refreshing document...');
            await fetchExistingDocument();
            await fetchContract(); // Refresh contract to get updated status
            console.log('✅ Document refreshed, new status:', document?.signature_status);
          }}
        />
      </div>
    );
  }

  if (document && document.signature_status === "completed") {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-success/20 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-success" />
            </div>
          </div>

          <div className="text-center">
            <h3 className="text-lg font-semibold text-success">Bulletin de souscription signé</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Le document a été signé avec succès par le client.
            </p>
          </div>

          {/* Document preview for signed document */}
          {generatedHTML && (
            <Card className="p-6 bg-muted/30 border-border/50 max-h-[500px] overflow-auto">
              <div
                className="prose prose-sm max-w-none dark:prose-invert"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(generatedHTML, {
                    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'div', 'span', 'table', 'tr', 'td', 'th', 'thead', 'tbody'],
                    ALLOWED_ATTR: ['class', 'style']
                  })
                }}
              />
            </Card>
          )}

          {/* Document info */}
          <Card className="p-6 bg-muted/30 border-border/50">
            <div className="flex items-start gap-4">
              <FileText className="w-6 h-6 text-success flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-medium">{document.name}</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Signé par {lead?.first_name} {lead?.last_name} le{" "}
                  {document.signed_at && format(new Date(document.signed_at), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
                </p>
              </div>
            </div>
          </Card>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            {document.file_url && (
              <>
                <Button
                  variant="outline"
                  onClick={() => window.open(document.file_url, '_blank')}
                  className="flex-1"
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Voir le document signé
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const link = document.createElement("a");
                    link.href = document.file_url;
                    link.download = document.name || "bulletin-souscription";
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  className="flex-1"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Télécharger
                </Button>
              </>
            )}
          </div>

          <Button
            onClick={onCompleted}
            className="w-full bg-gradient-primary hover:opacity-90"
          >
            Suivant : Passer au suivi →
          </Button>
        </div>
      </div>
    );
  }

  // Document exists but not signed
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Bulletin de souscription</h3>
          {document && getStatusBadge(document.signature_status)}
        </div>

        {/* Document viewer - DocuSeal or HTML preview */}
        {document?.docuseal_url ? (
          <Card className="p-6 bg-muted/30 border-border/50">
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <FileText className="w-6 h-6 text-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-medium">Document interactif</h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    Visualisez et signez le bulletin directement ci-dessous
                  </p>
                </div>
              </div>
              <DocuSealViewer
                docusealUrl={document.docuseal_url}
                onComplete={async () => {
                  toast.success("Bulletin signé avec succès !");
                  await fetchExistingDocument();
                }}
                className="min-h-[600px]"
              />
            </div>
          </Card>
        ) : generatedHTML ? (
          <Card className="p-6 bg-muted/30 border-border/50 max-h-[500px] overflow-auto">
            <div
              className="prose prose-sm max-w-none dark:prose-invert"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(generatedHTML, {
                  ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'div', 'span', 'table', 'tr', 'td', 'th', 'thead', 'tbody'],
                  ALLOWED_ATTR: ['class', 'style']
                })
              }}
            />
          </Card>
        ) : null}

        {/* Document info */}
        {document && (
          <Card className="p-6 bg-muted/30 border-border/50">
            <div className="flex items-start gap-4">
              <FileText className="w-6 h-6 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-medium">{document.name}</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Généré pour {lead?.first_name} {lead?.last_name}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Status messages */}
        {document && document.signature_status === "pending" && (
          <Card className="p-4 bg-blue-500/10 border-blue-500/20">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-500">Document prêt à être envoyé</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Cliquez sur le bouton ci-dessous pour envoyer le document en signature au client
                </p>
              </div>
            </div>
          </Card>
        )}

        {document && document.signature_status === "sent" && (
          <Card className="p-4 bg-orange-500/10 border-orange-500/20">
            <div className="flex items-start gap-3">
              <Send className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-orange-500">En attente de signature</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Le document a été envoyé à {lead?.email}. En attente de la signature du client.
                </p>
              </div>
            </div>
          </Card>
        )}

        {document && (document.signature_status === "viewed" || document.signature_status === "opened") && (
          <Card className="p-4 bg-purple-500/10 border-purple-500/20">
            <div className="flex items-start gap-3">
              <Eye className="w-5 h-5 text-purple-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-purple-500">Document consulté</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Le client a ouvert le document et est en train de le signer.
                </p>
              </div>
            </div>
          </Card>
        )}

        {document && document.signature_status === "agent_signed" && (
          <Card className="p-4 bg-green-500/10 border-green-500/20">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-green-500">Bulletin signé par vous</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Vous avez signé le bulletin avec succès. Cliquez sur "Envoyer au client" pour qu'il puisse également signer.
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Actions */}
        {document && (
          <div className="flex gap-3">
            {(document.signature_status === "pending" || document.signature_status === "agent_signed") && !showSignatureForm && (
              <Button
                onClick={() => setShowSignatureForm(true)}
                className="bg-gradient-primary hover:opacity-90"
              >
                <Send className="w-4 h-4 mr-2" />
                Envoyer au client pour signature
              </Button>
            )}

            {document.file_url && (
              <Button
                variant="outline"
                onClick={() => window.open(document.file_url, '_blank')}
              >
                <Eye className="w-4 h-4 mr-2" />
                Voir le document
              </Button>
            )}
          </div>
        )}

        {/* Signature form */}
        {showSignatureForm && lead && document && (
          <Card className="p-6 border-primary/20 bg-primary/5">
            <SignatureRequestForm
              documentId={document.id}
              contractId={contractId}
              documentType="bulletin_souscription"
              clientEmail={lead.email}
              clientName={`${lead.first_name} ${lead.last_name}`}
              onSuccess={handleSignatureSuccess}
              onCancel={() => setShowSignatureForm(false)}
            />
          </Card>
        )}

        {/* Manual progression button - Only enabled if document exists */}
        <div className="pt-4 border-t border-border/50">
          <Button
            onClick={onCompleted}
            disabled={!document}
            className="w-full bg-gradient-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Suivant : Passer au suivi →
          </Button>
          {!document ? (
            <p className="text-xs text-amber-500 text-center mt-2 font-medium">
              ⚠️ Vous devez d'abord générer le bulletin de souscription
            </p>
          ) : (
            <p className="text-xs text-muted-foreground text-center mt-2">
              Le bulletin a été créé. Vous pouvez maintenant passer au suivi.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default BulletinSouscriptionStep;
