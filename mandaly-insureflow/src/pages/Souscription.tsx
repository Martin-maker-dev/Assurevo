import { useState, useEffect } from 'react';
import { bff } from "@/lib/bff/client";
import { useParams, useNavigate } from 'react-router-dom';
import { FileText, Send, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { DocumentUploader } from '@/components/documents/DocumentUploader';
import { SignatureRequestForm } from '@/components/documents/SignatureRequestForm';
import { SignatureStatusTracker } from '@/components/documents/SignatureStatusTracker';
import { toast } from 'sonner';
import { PageHeader } from '@/components/PageHeader';

export default function Souscription() {
  const { contractId } = useParams<{ contractId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [contract, setContract] = useState<any>(null);
  const [lead, setLead] = useState<any>(null);
  const [product, setProduct] = useState<any>(null);
  const [company, setCompany] = useState<any>(null);
  const [document, setDocument] = useState<any>(null);
  const [fileUrl, setFileUrl] = useState<string>('');
  const [currentTab, setCurrentTab] = useState('upload');

  useEffect(() => {
    fetchContractData();
  }, [contractId]);

  const fetchContractData = async () => {
    if (!contractId) return;
    
    try {
      // Récupérer le contrat
      const { data: contractData, error: contractError } = await bff
        .from('contracts')
        .select('*')
        .eq('id', contractId)
        .single();

      if (contractError) throw contractError;
      setContract(contractData);

      // Récupérer le lead
      if (contractData.lead_id) {
        const { data: leadData } = await bff
          .from('leads')
          .select('*')
          .eq('id', contractData.lead_id)
          .single();
        setLead(leadData);
      }

      // Récupérer le produit
      if (contractData.product_id) {
        const { data: productData } = await bff
          .from('insurance_products')
          .select('*, insurance_companies(*)')
          .eq('id', contractData.product_id)
          .single();
        setProduct(productData);
        setCompany(productData?.insurance_companies);
      }

      // Récupérer le document s'il existe
      const { data: docData } = await bff
        .from('documents')
        .select('*')
        .eq('contract_id', contractId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (docData) {
        setDocument(docData);
        setFileUrl(docData.file_url);

        // Ne plus changer d'onglet automatiquement
        // L'utilisateur doit naviguer manuellement via les boutons
        // Si document envoyé, aller directement au suivi
        // if (docData.signature_request_id || docData.docuseal_submission_id) {
        //   setCurrentTab('status');
        // } else if (docData.file_url) {
        //   setCurrentTab('signature');
        // }
      }

    } catch (error: any) {
      console.error('Error fetching contract:', error);
      toast.error('Erreur', {
        description: 'Impossible de charger les données du contrat'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSuccess = (url: string) => {
    setFileUrl(url);
    fetchContractData();
    // Ne plus changer d'onglet automatiquement pour permettre la prévisualisation
    // setCurrentTab('signature');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="container mx-auto p-6">
        <p>Contrat introuvable</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <PageHeader
        title="Gestion de la souscription"
        subtitle={`Contrat ${contract.contract_number} - ${lead?.first_name} ${lead?.last_name}`}
      />

      <div>
        <Button variant="outline" onClick={() => navigate('/contrats')}>
          Retour aux contrats
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={currentTab} onValueChange={setCurrentTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="upload">
            <FileText className="w-4 h-4 mr-2" />
            Upload
          </TabsTrigger>
          <TabsTrigger value="signature" disabled={!fileUrl || !document?.id}>
            <Send className="w-4 h-4 mr-2" />
            Signature
          </TabsTrigger>
          <TabsTrigger value="status" disabled={!document?.signature_request_id && !document?.docuseal_submission_id}>
            <BarChart3 className="w-4 h-4 mr-2" />
            Suivi
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-6">
          <DocumentUploader
            contractId={contractId!}
            onUploadSuccess={handleUploadSuccess}
            onContinueToSignature={() => setCurrentTab('signature')}
            existingDocument={document}
          />
        </TabsContent>

        <TabsContent value="signature" className="space-y-6">
          {fileUrl && lead && document?.id ? (
            <SignatureRequestForm
              contractId={contractId!}
              documentId={document.id}
              clientEmail={lead.email}
              clientName={`${lead.first_name} ${lead.last_name}`}
              onSuccess={() => {
                fetchContractData();
                setCurrentTab('status');
              }}
            />
          ) : (
            <Card className="glass-card p-6">
              <div className="text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium mb-2">Aucun document sélectionné</p>
                <p>Veuillez d'abord uploader un document dans l'onglet Upload.</p>
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="status" className="space-y-6">
          {document?.id && (
            <SignatureStatusTracker
              documentId={document.id}
              contractId={contractId!}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
