import { useState } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { FileSignature, Send, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface SignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  contractNumber: string;
  clientEmail?: string;
}

const SignatureDialog = ({
  open,
  onOpenChange,
  contractId,
  contractNumber,
  clientEmail,
}: SignatureDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<"docusign" | "yousign">("yousign");
  const [signerEmail, setSignerEmail] = useState(clientEmail || "");
  const [signerName, setSignerName] = useState("");

  const handleSendForSignature = async () => {
    if (!signerEmail || !signerName) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }

    setLoading(true);

    try {
      // Update contract status
      const { error: updateError } = await bff
        .from("contracts")
        .update({ 
          status: "en_attente_signature",
        })
        .eq("id", contractId);

      if (updateError) throw updateError;

      // In production, here you would:
      // 1. Call the signature provider API (DocuSign/Yousign)
      // 2. Create a signature request
      // 3. Store the signature_request_id in the documents table
      
      toast.success("Demande de signature envoyée avec succès !");
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'envoi");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-primary" />
            Demande de signature électronique
          </DialogTitle>
          <DialogDescription>
            Envoyez le contrat {contractNumber} pour signature
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              La signature électronique nécessite une intégration avec un fournisseur
              (DocuSign ou Yousign). Contactez-nous pour activer cette fonctionnalité.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="provider">Fournisseur de signature</Label>
            <Select value={provider} onValueChange={(v: any) => setProvider(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yousign">
                  Yousign (Recommandé en France)
                </SelectItem>
                <SelectItem value="docusign">
                  DocuSign (International)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signer-name">Nom du signataire</Label>
            <Input
              id="signer-name"
              placeholder="Jean Dupont"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signer-email">Email du signataire</Label>
            <Input
              id="signer-email"
              type="email"
              placeholder="jean.dupont@example.com"
              value={signerEmail}
              onChange={(e) => setSignerEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2 pt-2">
            <h4 className="text-sm font-medium">Ce qui va se passer :</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li className="flex items-start gap-2">
                <span>1.</span>
                <span>Le client recevra un email avec un lien sécurisé</span>
              </li>
              <li className="flex items-start gap-2">
                <span>2.</span>
                <span>Il pourra signer électroniquement le document</span>
              </li>
              <li className="flex items-start gap-2">
                <span>3.</span>
                <span>Vous serez notifié dès la signature</span>
              </li>
              <li className="flex items-start gap-2">
                <span>4.</span>
                <span>Le contrat signé sera archivé automatiquement</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1"
          >
            Annuler
          </Button>
          <Button
            onClick={handleSendForSignature}
            disabled={loading}
            className="flex-1 gap-2"
          >
            <Send className="w-4 h-4" />
            {loading ? "Envoi..." : "Envoyer pour signature"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SignatureDialog;
