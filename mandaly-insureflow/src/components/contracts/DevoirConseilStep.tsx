import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { apiPost } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileText, Loader2, CheckCircle2, Send, Eye, AlertCircle, Download } from "lucide-react";
import { toast } from "sonner";
import { SignatureRequestForm } from "@/components/documents/SignatureRequestForm";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface DevoirConseilStepProps {
  contractId: string;
  leadId: string;
  onCompleted: () => void;
}

const DevoirConseilStep = ({ contractId, leadId, onCompleted }: DevoirConseilStepProps) => {
  const [generating, setGenerating] = useState(false);
  const [document, setDocument] = useState<any>(null);
  const [lead, setLead] = useState<any>(null);
  const [showSignatureForm, setShowSignatureForm] = useState(false);
  const [htmlContent, setHtmlContent] = useState<string>("");

  useEffect(() => {
    fetchExistingDocument();
    fetchLead();
  }, [contractId]);

  const fetchLead = async () => {
    try {
      const { data, error } = await bff
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .single();

      if (error) throw error;
      setLead(data);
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
        .eq("document_type", "devoir_conseil")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setDocument(data);

        // If document has a file_url and no docuseal_url, try to fetch the HTML content
        if (data.file_url && !data.docuseal_url && !htmlContent) {
          try {
            const response = await fetch(data.file_url);
            if (response.ok) {
              const html = await response.text();
              setHtmlContent(html);
            }
          } catch (fetchError) {
            console.error("Error fetching document HTML:", fetchError);
          }
        }

        // Don't auto-progress - let courtier click "Suivant" when ready
      }
    } catch (error) {
      console.error("Error fetching document:", error);
    }
  };

  const generateDevoirConseil = async () => {
    setGenerating(true);
    try {
      const data = await apiPost<{ documentId: string; fileUrl: string; docusealUrl?: string; html?: string }>(
        "/documents/generate-devoir-conseil",
        { contractId }
      );

      toast.success("Devoir de conseil généré avec succès");
      setDocument({
        id: data.documentId,
        file_url: data.fileUrl,
        docuseal_url: data.docusealUrl,
        signature_status: "pending"
      });
      setHtmlContent(data.html);

      // Mettre à jour le statut du contrat à devoir_conseil_genere
      await bff
        .from("contracts")
        .update({ status: "devoir_conseil_genere" })
        .eq("id", contractId);

    } catch (error: any) {
      console.error("Error generating devoir de conseil:", error);
      toast.error(error.message || "Erreur lors de la génération du document");
    } finally {
      setGenerating(false);
    }
  };

  const handleSignatureSuccess = async () => {
    toast.success("Demande de signature envoyée avec succès");
    setShowSignatureForm(false);

    // Mettre à jour le statut du contrat à devoir_conseil_envoye
    await bff
      .from("contracts")
      .update({ status: "devoir_conseil_envoye" })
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
        toast.success("Le devoir de conseil a été signé par le client !");
        await bff
          .from("contracts")
          .update({ status: "devoir_conseil_signe" })
          .eq("id", contractId);
      }
    }, 3000);

    return () => window.clearInterval(t);
  }, [document?.id, document?.signature_status, contractId]);

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      pending: { label: "En attente", variant: "secondary" },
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

  if (!document) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center border border-primary/20">
              <FileText className="w-10 h-10 text-primary" />
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold">Devoir de conseil</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Le devoir de conseil doit être généré et signé avant de continuer
            </p>
          </div>

          <Card className="p-6 bg-muted/30 border-border/50">
            <p className="text-sm text-muted-foreground">
              Le document sera automatiquement pré-rempli avec les informations du client et du cabinet.
              Une fois généré, vous pourrez l'envoyer en signature électronique.
            </p>
          </Card>

          <Button
            onClick={generateDevoirConseil}
            disabled={generating}
            className="bg-gradient-primary hover:opacity-90 shadow-glow"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Génération en cours...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 mr-2" />
                Générer le devoir de conseil
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  if (document.signature_status === "completed") {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-success/20 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-success" />
            </div>
          </div>

          <div className="text-center">
            <h3 className="text-lg font-semibold text-success">Devoir de conseil signé</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Le document a été signé avec succès par le client.
            </p>
          </div>

          {/* Document preview for signed document */}
          {htmlContent && (
            <Card className="p-6 bg-muted/30 border-border/50 overflow-hidden">
              <iframe
                srcDoc={htmlContent}
                className="w-full h-[500px] border-0 bg-white rounded"
                title="Aperçu du devoir de conseil signé"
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
                    link.download = document.name || "devoir-de-conseil";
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

          <Button onClick={onCompleted} className="w-full bg-gradient-primary hover:opacity-90">
            Suivant →
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Devoir de conseil</h3>
          {getStatusBadge(document.signature_status)}
        </div>

        {/* Document viewer - HTML preview only (no embedded signature for devoir_conseil) */}
        {htmlContent ? (
          <Card className="p-6 bg-muted/30 border-border/50">
            <div className="flex items-start gap-4">
              <FileText className="w-6 h-6 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-medium">Aperçu du document</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Document généré pour {lead?.first_name} {lead?.last_name}
                </p>
                <div className="mt-4 bg-background rounded-lg border border-border/50 overflow-hidden">
                  <iframe
                    srcDoc={htmlContent}
                    className="w-full h-[400px] border-0 bg-white rounded"
                    title="Aperçu du devoir de conseil"
                  />
                </div>
              </div>
            </div>
          </Card>
        ) : null}

        {/* Status messages */}
        {document.signature_status === "pending" && (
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

        {document.signature_status === "sent" && (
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

        {(document.signature_status === "viewed" || document.signature_status === "opened") && (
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

        {document.signature_status === "declined" && (
          <Card className="p-4 bg-destructive/10 border-destructive/20">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-destructive">Signature refusée</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Le client a refusé de signer le document. Vous pouvez regénérer ou contacter le client.
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          {document.signature_status === "pending" && !showSignatureForm && (
            <Button
              onClick={() => setShowSignatureForm(true)}
              className="bg-gradient-primary hover:opacity-90"
            >
              <Send className="w-4 h-4 mr-2" />
              Envoyer en signature
            </Button>
          )}

          {(document.signature_status === "declined" || document.signature_status === "expired") && (
            <Button
              onClick={generateDevoirConseil}
              disabled={generating}
              variant="outline"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Regénération...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Regénérer le document
                </>
              )}
            </Button>
          )}

          {htmlContent && (
            <Button
              variant="outline"
              onClick={() => {
                const blob = new Blob([htmlContent], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                window.open(url, '_blank');
              }}
            >
              <Eye className="w-4 h-4 mr-2" />
              Voir le document
            </Button>
          )}
        </div>

        {/* Signature form */}
        {showSignatureForm && lead && (
          <Card className="p-6 border-primary/20 bg-primary/5">
            <SignatureRequestForm
              documentId={document.id}
              contractId={contractId}
              documentType="devoir_conseil"
              clientEmail={lead.email}
              clientName={`${lead.first_name} ${lead.last_name}`}
              onSuccess={handleSignatureSuccess}
              onCancel={() => setShowSignatureForm(false)}
            />
          </Card>
        )}

        {/* Manual progression button - Always visible to allow courtier control */}
        <div className="pt-4 border-t border-border/50">
          <Button
            onClick={onCompleted}
            className="w-full bg-gradient-primary hover:opacity-90"
          >
            Suivant →
          </Button>
          <p className="text-xs text-muted-foreground text-center mt-2">
            Vous pouvez passer à l'étape suivante même si le document n'est pas encore signé
          </p>
        </div>
      </div>
    </div>
  );
};

export default DevoirConseilStep;
