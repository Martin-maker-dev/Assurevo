import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, Eye, Calendar, User } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface ContractDocumentsViewerProps {
  contractId: string;
}

export function ContractDocumentsViewer({ contractId }: ContractDocumentsViewerProps) {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDocuments();
  }, [contractId]);

  const fetchDocuments = async () => {
    try {
      const { data, error } = await bff
        .from("documents")
        .select(`
          *,
          profiles:created_by (
            first_name,
            last_name,
            email
          )
        `)
        .eq("contract_id", contractId)
        .in("document_type", ["devoir_conseil", "bulletin_souscription"])
        .order("created_at", { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (error) {
      console.error("Error fetching documents:", error);
    } finally {
      setLoading(false);
    }
  };

  const getDocumentTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      devoir_conseil: "Devoir de conseil",
      bulletin_souscription: "Bulletin de souscription",
    };
    return labels[type] || type;
  };

  const getDocumentTypeIcon = (type: string) => {
    // Different colors for different document types
    if (type === "devoir_conseil") {
      return "text-blue-500 bg-blue-500/10";
    }
    if (type === "bulletin_souscription") {
      return "text-purple-500 bg-purple-500/10";
    }
    return "text-primary bg-primary/10";
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<
      string,
      { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
    > = {
      pending: { label: "En attente", variant: "secondary" },
      sent: { label: "Envoyé", variant: "default" },
      viewed: { label: "Consulté", variant: "default" },
      opened: { label: "En cours", variant: "default" },
      completed: { label: "Signé", variant: "default" },
      declined: { label: "Refusé", variant: "destructive" },
      expired: { label: "Expiré", variant: "destructive" },
    };

    const config = statusConfig[status] || { label: status, variant: "outline" };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Documents du contrat</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (documents.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Documents du contrat</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <FileText className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">
              Aucun document disponible pour ce contrat
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Documents du contrat
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {documents.map((doc) => (
            <Card key={doc.id} className="border-border/50 bg-muted/30">
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div
                    className={`flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center ${getDocumentTypeIcon(
                      doc.document_type
                    )}`}
                  >
                    <FileText className="w-6 h-6" />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold">
                          {getDocumentTypeLabel(doc.document_type)}
                        </h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          {doc.name}
                        </p>
                      </div>
                      <div className="flex-shrink-0">
                        {getStatusBadge(doc.signature_status)}
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          {doc.created_at
                            ? format(new Date(doc.created_at), "d MMM yyyy 'à' HH:mm", {
                              locale: fr,
                            })
                            : "Date inconnue"}
                        </span>
                      </div>

                      {doc.profiles && (
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5" />
                          <span>{doc.profiles.first_name && doc.profiles.last_name ? `${doc.profiles.first_name} ${doc.profiles.last_name}` : doc.profiles.email}</span>
                        </div>
                      )}

                      {doc.signed_at && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-success">✓</span>
                          <span>
                            Signé le{" "}
                            {format(new Date(doc.signed_at), "d MMM yyyy", {
                              locale: fr,
                            })}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 mt-3">
                      {doc.file_url && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(doc.file_url, "_blank")}
                          >
                            <Eye className="w-3.5 h-3.5 mr-1.5" />
                            Voir
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const link = document.createElement("a");
                              link.href = doc.file_url;
                              link.download = doc.name || "document";
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                            }}
                          >
                            <Download className="w-3.5 h-3.5 mr-1.5" />
                            Télécharger
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
