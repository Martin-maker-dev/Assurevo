import { useState } from "react";
import { bff } from "@/lib/bff/client";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import ContractFormSteps from "@/components/contracts/ContractFormSteps";
import { FileText, Clock, CheckCircle, XCircle, AlertCircle, Eye, Plus, File } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useFilteredProfileIds } from "@/hooks/useFilteredProfileIds";

export default function Souscriptions() {
  const navigate = useNavigate();
  const { profileIds } = useFilteredProfileIds();
  const [dialogOpen, setDialogOpen] = useState(false);

  // Récupérer tous les documents de l'utilisateur avec leurs contrats
  const { data: documents, isLoading, refetch } = useQuery({
    queryKey: ["documents", profileIds],
    queryFn: async () => {
      let query = bff
        .from("documents")
        .select(`
          *,
          contracts (
            id,
            contract_number,
            premium_amount,
            lead_id,
            product_id
          ),
          leads (
            first_name,
            last_name,
            email
          )
        `)
        .order("created_at", { ascending: false });

      if (profileIds && profileIds.length > 0) {
        query = query.in("created_by", profileIds);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!profileIds && profileIds.length > 0,
  });

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      pending: { label: "En attente", variant: "secondary" as const, icon: Clock },
      sent: { label: "Envoyé", variant: "default" as const, icon: AlertCircle },
      opened: { label: "Ouvert", variant: "default" as const, icon: Eye },
      signed: { label: "Signé", variant: "default" as const, icon: CheckCircle },
      completed: { label: "Complété", variant: "default" as const, icon: CheckCircle },
      declined: { label: "Refusé", variant: "destructive" as const, icon: XCircle },
      expired: { label: "Expiré", variant: "destructive" as const, icon: XCircle },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  const getClientName = (doc: any) => {
    if (doc.leads) {
      return `${doc.leads.first_name} ${doc.leads.last_name}`;
    }
    return "Client non spécifié";
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Souscriptions</h1>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">
            Gérez vos documents et signatures électroniques
          </p>
        </div>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 h-10 px-5 bg-gradient-primary hover:opacity-90 shadow-glow">
              <Plus className="w-4 h-4" />
              Nouveau contrat
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Nouveau contrat</DialogTitle>
              <DialogDescription>
                Sélectionnez un produit puis complétez les détails
              </DialogDescription>
            </DialogHeader>
            <ContractFormSteps 
              onSuccess={() => {
                setDialogOpen(false);
                refetch();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {!documents || documents.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="w-16 h-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucun document</h3>
            <p className="text-muted-foreground text-center mb-4">
              Vous n'avez pas encore de documents de souscription.
            </p>
            <Button onClick={() => navigate("/contrats")}>
              Voir les contrats
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {documents.map((doc) => (
            <Card key={doc.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">
                      {getClientName(doc)}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Contrat #{doc.contracts?.contract_number || "N/A"}
                    </p>
                  </div>
                  {getStatusBadge(doc.signature_status || "pending")}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 mb-4">
                  {/* Miniature PDF */}
                  <div className="flex justify-center md:justify-start">
                    <div className="w-full max-w-[200px] aspect-[3/4] bg-muted rounded-lg flex items-center justify-center border-2 border-border">
                      <File className="w-16 h-16 text-muted-foreground" />
                    </div>
                  </div>

                  {/* Informations */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Document</p>
                      <p className="text-sm">{doc.name}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Prime</p>
                      <p className="text-sm">
                        {doc.contracts?.premium_amount 
                          ? `${doc.contracts.premium_amount}€` 
                          : "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Date de création</p>
                      <p className="text-sm">
                        {format(new Date(doc.created_at), "dd MMM yyyy", { locale: fr })}
                      </p>
                    </div>
                  </div>
                </div>

                {doc.sent_at && (
                  <div className="mb-4">
                    <p className="text-sm text-muted-foreground">
                      Envoyé le {format(new Date(doc.sent_at), "dd MMM yyyy à HH:mm", { locale: fr })}
                    </p>
                  </div>
                )}

                {doc.signed_at && (
                  <div className="mb-4">
                    <p className="text-sm text-success">
                      Signé le {format(new Date(doc.signed_at), "dd MMM yyyy à HH:mm", { locale: fr })}
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={() => navigate(`/souscription/${doc.contract_id}`)}
                    className="flex-1"
                  >
                    Voir les détails
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => window.open(doc.file_url, "_blank")}
                  >
                    Télécharger
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
