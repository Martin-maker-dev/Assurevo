import { useState } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Upload, FileText, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";

type DocumentType = 'cni' | 'rib' | 'proof_of_address';

interface LeadDocumentUploaderProps {
  leadId?: string;
  documentType: DocumentType;
  onDocumentUploaded: (documentId: string) => void;
  currentDocumentId?: string;
  label: string;
  required?: boolean;
}

const documentTypeLabels: Record<DocumentType, string> = {
  cni: 'Carte Nationale d\'Identité',
  rib: 'RIB',
  proof_of_address: 'Justificatif de domicile'
};

export function LeadDocumentUploader({
  leadId,
  documentType,
  onDocumentUploaded,
  currentDocumentId,
  label,
  required = true
}: LeadDocumentUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const sanitizeFilename = (filename: string): string => {
    return filename
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9.-]/g, "_")
      .replace(/_{2,}/g, "_");
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validation
    if (file.type !== "application/pdf") {
      toast.error("Seuls les fichiers PDF sont acceptés");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Le fichier ne doit pas dépasser 10 MB");
      return;
    }

    setUploading(true);

    try {
      // Get current user profile
      const user = await getUser();
      if (!user) {
        toast.error("Vous devez être connecté pour uploader des documents");
        return;
      }

      const { data: profile } = await bff
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!profile) {
        toast.error("Profil utilisateur non trouvé");
        return;
      }

      // Sanitize filename
      const sanitizedName = sanitizeFilename(file.name);
      const timestamp = Date.now();
      const filename = `${timestamp}_${sanitizedName}`;

      // Upload to storage
      const storagePath = leadId
        ? `leads/${leadId}/${documentType}/${filename}`
        : `leads/temp/${documentType}/${filename}`;

      const { data: uploadData, error: uploadError } = await bff.storage
        .from("documents")
        .upload(storagePath, file, {
          upsert: false,
          contentType: "application/pdf"
        });

      if (uploadError) {
        console.error("Upload error:", uploadError);
        toast.error("Erreur lors de l'upload du fichier");
        return;
      }

      // Get public URL
      const { data: { publicUrl } } = bff.storage
        .from("documents")
        .getPublicUrl(storagePath);

      // Create document record in database
      const { data: documentData, error: dbError } = await bff
        .from("documents")
        .insert({
          lead_id: leadId || null,
          name: file.name,
          file_url: publicUrl,
          file_size: file.size,
          mime_type: file.type,
          created_by: profile.id
        })
        .select()
        .single();

      if (dbError) {
        console.error("Database error:", dbError);
        toast.error("Erreur lors de l'enregistrement du document");
        return;
      }

      setUploadedFile({
        id: documentData.id,
        name: file.name
      });

      onDocumentUploaded(documentData.id);
      toast.success(`${documentTypeLabels[documentType]} uploadé avec succès`);
    } catch (error) {
      console.error("Error uploading document:", error);
      toast.error("Une erreur est survenue lors de l'upload");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    setUploadedFile(null);
    onDocumentUploaded('');
  };

  const isUploaded = uploadedFile || currentDocumentId;

  return (
    <div className="space-y-2">
      <Label>
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </Label>

      <div className="border-2 border-dashed rounded-lg p-4 text-center hover:border-primary/50 transition-colors">
        {isUploaded ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check className="h-5 w-5 text-green-500" />
              <FileText className="h-5 w-5" />
              <span className="text-sm">{uploadedFile?.name || 'Document uploadé'}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemove}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
            <div>
              <label htmlFor={`upload-${documentType}`}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  asChild
                >
                  <span className="cursor-pointer">
                    {uploading ? "Upload en cours..." : "Choisir un fichier"}
                  </span>
                </Button>
              </label>
              <input
                id={`upload-${documentType}`}
                type="file"
                accept="application/pdf"
                onChange={handleFileUpload}
                className="hidden"
                disabled={uploading}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              PDF uniquement, max 10 MB
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
