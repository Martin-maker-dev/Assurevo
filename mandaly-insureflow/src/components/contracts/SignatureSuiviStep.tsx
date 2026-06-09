import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { apiPost } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileText, CheckCircle2, Download, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { getCommissionLawLabel } from "@/lib/constants/commissionLaw";

interface SignatureSuiviStepProps {
  contractId: string;
  onClose: () => void;
}

const SignatureSuiviStep = ({ contractId, onClose }: SignatureSuiviStepProps) => {
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [contract, setContract] = useState<any>(null);

  useEffect(() => {
    fetchData();

    // Polling pour rafraîchir les données toutes les 3 secondes
    const pollInterval = setInterval(() => {
      fetchData();
    }, 3000);

    return () => {
      clearInterval(pollInterval);
    };
  }, [contractId]);

  const fetchData = async () => {
    try {
      // Fetch contract
      const { data: contractData, error: contractError } = await bff
        .from("contracts")
        .select("*, lead:leads(*), company:insurance_companies(*)")
        .eq("id", contractId)
        .single();

      if (contractError) throw contractError;
      setContract(contractData);

      // Fetch both documents
      const { data: docs, error: docsError } = await bff
        .from("documents")
        .select("*")
        .eq("contract_id", contractId)
        .in("document_type", ["devoir_conseil", "bulletin_souscription"])
        .order("created_at", { ascending: true });

      if (docsError) throw docsError;
      setDocuments(docs || []);

      // Update contract status to bulletin_signe if both documents are signed
      const allSigned = docs?.length >= 2 && docs?.every(doc => doc.signature_status === "completed");
      if (allSigned && contractData.status !== "bulletin_signe") {
        console.log('All documents signed, updating to bulletin_signe...');
        const { error: updateError } = await bff
          .from("contracts")
          .update({
            status: "bulletin_signe"
          })
          .eq("id", contractId);

        if (updateError) {
          console.error('Error updating contract to bulletin_signe:', updateError);
        } else {
          toast.success("Tous les documents sont signés !");
        }
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Erreur lors du chargement des données");
    }
  };

  const sendToCompany = async () => {
    setLoading(true);
    try {
      await apiPost("/documents/send-to-company", { contractId });

      toast.success("Contrat envoyé à la compagnie avec succès");

      // Update contract status
      await bff
        .from("contracts")
        .update({ status: "en_cours" })
        .eq("id", contractId);

      // Refresh parent data
      await fetchData();

      onClose();
    } catch (error: any) {
      console.error("Error sending to company:", error);
      toast.error(error.message || "Erreur lors de l'envoi à la compagnie");
    } finally {
      setLoading(false);
    }
  };

  const getDocumentLabel = (type: string) => {
    return type === "devoir_conseil" ? "Devoir de conseil" : "Bulletin de souscription";
  };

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

  const allDocumentsSigned = documents.every(doc => doc.signature_status === "completed");

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Success header */}
      {allDocumentsSigned && (
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="h-24 w-24 rounded-full bg-success/20 flex items-center justify-center">
              <CheckCircle2 className="w-12 h-12 text-success" />
            </div>
          </div>

          <div>
            <h3 className="text-xl font-semibold text-success">Souscription complétée !</h3>
            <p className="text-sm text-muted-foreground mt-2">
              Tous les documents ont été signés avec succès
            </p>
          </div>
        </div>
      )}

      {/* Contract info */}
      {contract && (
        <Card className="p-6 bg-gradient-to-br from-primary/5 to-background border border-primary/20">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Informations du contrat</h4>
              <Badge variant="outline">{contract.contract_number}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Client</p>
                <p className="font-medium">{contract.lead?.first_name} {contract.lead?.last_name}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Compagnie</p>
                <p className="font-medium">{contract.company?.name || "N/A"}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Prime annuelle</p>
                <p className="font-medium">
                  {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(contract.premium_amount)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Commission</p>
                <p className="font-medium">
                  {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(contract.commission_amount)}
                </p>
              </div>
              {contract.commission_law_code && (
                <div className="col-span-2">
                  <p className="text-muted-foreground text-xs">Loi de commission</p>
                  <p className="font-medium">{getCommissionLawLabel(contract.commission_law_code)}</p>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Documents list */}
      <div className="space-y-4">
        <h4 className="text-sm font-semibold">Documents signés</h4>

        {documents.map((doc) => (
          <Card key={doc.id} className="p-4 bg-muted/30 border-border/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 flex-1">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${doc.signature_status === "completed"
                  ? "bg-success/20"
                  : "bg-muted"
                  }`}>
                  {doc.signature_status === "completed" ? (
                    <CheckCircle2 className="w-5 h-5 text-success" />
                  ) : (
                    <FileText className="w-5 h-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{getDocumentLabel(doc.document_type)}</p>
                  <p className="text-xs text-muted-foreground">
                    {doc.signed_at
                      ? `Signé le ${new Date(doc.signed_at).toLocaleDateString('fr-FR')}`
                      : "En attente de signature"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {getStatusBadge(doc.signature_status)}

                {doc.file_url && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => window.open(doc.file_url, '_blank')}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-4">
        {allDocumentsSigned && (
          <>
            {/* TEMPORAIREMENT DÉSACTIVÉ */}
            {/* <Button
              onClick={sendToCompany}
              disabled={loading}
              className="flex-1 bg-gradient-primary hover:opacity-90"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Envoi en cours...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Envoyer à la compagnie
                </>
              )}
            </Button> */}

            <Button
              onClick={onClose}
              className="w-full bg-gradient-primary hover:opacity-90"
            >
              Terminer
            </Button>
          </>
        )}

        {!allDocumentsSigned && (
          <div className="w-full">
            <Card className="p-4 bg-orange-500/10 border-orange-500/20">
              <p className="text-sm text-center text-orange-500">
                En attente de la signature de tous les documents
              </p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default SignatureSuiviStep;
