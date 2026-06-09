import { useState } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { apiPost } from '@/lib/apiClient';
import { toast } from 'sonner';

interface SignatureRequestFormProps {
  contractId: string;
  documentId: string;
  documentType?: string;
  clientEmail: string;
  clientName: string;
  templateId?: string; // Optional: DocuSeal template ID to reuse
  onSuccess: () => void;
  onCancel?: () => void;
}

export const SignatureRequestForm = ({
  contractId,
  documentId,
  documentType,
  clientEmail,
  clientName,
  templateId,
  onSuccess,
  onCancel
}: SignatureRequestFormProps) => {
  const [loading, setLoading] = useState(false);
  const [customMessage, setCustomMessage] = useState(
    `Bonjour,\n\nVeuillez signer votre contrat d'assurance.\n\nCordialement`
  );
  const [sendCopy, setSendCopy] = useState(false);
  const [sendSMS, setSendSMS] = useState(false);
  const [expirationDays, setExpirationDays] = useState('7');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation critique : vérifier que documentId existe
    if (!documentId) {
      toast.error('Document manquant', {
        description: 'Veuillez d\'abord sélectionner un document à envoyer en signature'
      });
      return;
    }

    setLoading(true);

    try {
      // Get current user profile for agent info (needed for bulletin_souscription)
      const user = await getUser();
      if (!user) throw new Error("Non authentifié");

      let { data: profile } = await bff
        .from("profiles")
        .select("first_name, last_name, email")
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
          .select("first_name, last_name, email")
          .single();

        if (profileError) {
          // Essayer de récupérer le profil existant
          const { data: retryProfile } = await bff
            .from("profiles")
            .select("first_name, last_name, email")
            .eq("user_id", user.id)
            .single();

          if (!retryProfile) throw new Error("Impossible de créer ou récupérer le profil");
          profile = retryProfile;
        } else {
          profile = newProfile;
        }
      }

      // Fetch document metadata for bulletin pre-filling
      let formData = null;
      if (documentType === 'bulletin_souscription') {
        try {
          const { data: document, error } = await bff
            .from("documents")
            .select("metadata")
            .eq("id", documentId)
            .single();

          if (!error && document?.metadata) {
            formData = document.metadata;
            console.log('Retrieved form data from document metadata for pre-filling');
          } else if (error && !error.message.includes('metadata')) {
            console.error('Error fetching document metadata:', error);
          }
        } catch (err) {
          console.log('Metadata column not available yet, skipping pre-fill');
        }
      }

      // Calculer la date d'expiration
      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + parseInt(expirationDays));

      const data = await apiPost<{ docusealUrl?: string }>('/docuseal/send-signature', {
        contractId,
        documentId,
        documentType,
        clientEmail,
        clientName,
        agentEmail: profile.email || user.email,
        agentName: profile.first_name && profile.last_name ? `${profile.first_name} ${profile.last_name}` : 'Agent',
        customMessage,
        sendCopy,
        sendSMS,
        templateId,
        expirationDate: expirationDate.toISOString(),
        formData,
      });

      // Update document with DocuSeal URL if returned
      if (data?.docusealUrl) {
        await bff
          .from('documents')
          .update({ docuseal_url: data.docusealUrl })
          .eq('id', documentId);
      }

      const isBulletin = documentType === 'bulletin_souscription';
      toast.success('Document envoyé en signature', {
        description: isBulletin
          ? `Le bulletin a été envoyé à vous (${profile.first_name} ${profile.last_name}) et au client (${clientName})`
          : `Un email a été envoyé à ${clientEmail}`
      });

      onSuccess();
    } catch (error: any) {
      console.error('Signature request error:', error);
      toast.error('Erreur d\'envoi', {
        description: error.message || 'Impossible d\'envoyer le document en signature'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="glass-card p-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold mb-4">
            Envoi en signature électronique
          </h3>
          <div className="space-y-2 text-sm">
            <p><span className="font-medium">Client :</span> {clientName}</p>
            <p><span className="font-medium">Email :</span> {clientEmail}</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="message">Message personnalisé</Label>
          <Textarea
            id="message"
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            rows={5}
            placeholder="Votre message au client..."
          />
          <p className="text-xs text-muted-foreground">
            Le lien de signature sera automatiquement ajouté à la fin du message
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="sendCopy"
              checked={sendCopy}
              onCheckedChange={(checked) => setSendCopy(checked as boolean)}
            />
            <Label htmlFor="sendCopy" className="cursor-pointer">
              Recevoir une copie par email
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="sendSMS"
              checked={sendSMS}
              onCheckedChange={(checked) => setSendSMS(checked as boolean)}
            />
            <Label htmlFor="sendSMS" className="cursor-pointer">
              Notifier le client par SMS
            </Label>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="expiration">Date d'expiration</Label>
          <Select value={expirationDays} onValueChange={setExpirationDays}>
            <SelectTrigger id="expiration">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">3 jours</SelectItem>
              <SelectItem value="7">7 jours</SelectItem>
              <SelectItem value="14">14 jours</SelectItem>
              <SelectItem value="30">30 jours</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
              Annuler
            </Button>
          )}
          <Button type="submit" disabled={loading}>
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                Envoi en cours...
              </>
            ) : (
              <>
                <Send className="mr-2 w-4 h-4" />
                Envoyer en signature
              </>
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
};
