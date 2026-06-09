import { useState, useCallback, useEffect } from 'react';
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { Upload, FileCheck, Loader2, Library, FileText, X, Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface DocumentUploaderProps {
  contractId: string;
  onUploadSuccess: (fileUrl: string) => void;
  onContinueToSignature?: () => void;
  existingDocument?: any;
}

interface UploadedDocument {
  name: string;
  url: string;
  size: number;
}

export const DocumentUploader = ({ contractId, onUploadSuccess, onContinueToSignature, existingDocument }: DocumentUploaderProps) => {
  const navigate = useNavigate();
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedDocument, setUploadedDocument] = useState<UploadedDocument | null>(null);

  // Charger le document existant au montage du composant
  useEffect(() => {
    if (existingDocument?.file_url) {
      setUploadedDocument({
        name: existingDocument.name || 'Document',
        url: existingDocument.file_url,
        size: existingDocument.file_size || 0
      });
    }
  }, [existingDocument]);

  const validateFile = (file: File): boolean => {
    if (file.type !== 'application/pdf') {
      toast.error('Format invalide', {
        description: 'Seuls les fichiers PDF sont acceptés'
      });
      return false;
    }
    
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      toast.error('Fichier trop volumineux', {
        description: 'La taille maximale est de 10 MB'
      });
      return false;
    }
    
    return true;
  };

  const uploadFile = async (file: File) => {
    if (!validateFile(file)) return;
    
    setUploading(true);
    setUploadProgress(0);
    
    try {
      const fileExt = file.name.split('.').pop();
      // Sanitize filename: remove accents, special chars, spaces
      const sanitizedName = file.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9.-]/g, '_');
      const fileName = `${Date.now()}_${sanitizedName}`;
      const filePath = `${contractId}/original/${fileName}`;
      
      // Simuler la progression (Supabase ne fournit pas de progression en temps réel)
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 200);
      
      const { data, error } = await bff.storage
        .from('documents')
        .upload(filePath, file, {
          upsert: false,
          contentType: 'application/pdf'
        });
      
      clearInterval(progressInterval);
      setUploadProgress(100);
      
      if (error) throw error;
      
      // Obtenir l'URL publique
      const { data: { publicUrl } } = bff.storage
        .from('documents')
        .getPublicUrl(filePath);
      
      // Get the current user's profile ID
      const user = await getUser();
      if (!user) throw new Error('User not authenticated');

      const { data: profile } = await bff
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!profile) throw new Error('Profile not found');

      // Créer l'entrée dans la table documents
      const { error: dbError } = await bff
        .from('documents')
        .insert({
          contract_id: contractId,
          name: file.name,
          file_url: publicUrl,
          file_size: file.size,
          mime_type: file.type,
          document_type: 'contract',
          signature_status: 'pending',
          requires_signature: true,
          created_by: profile.id
        });
      
      if (dbError) throw dbError;
      
      toast.success('Document téléchargé', {
        description: 'Le document est prêt pour signature'
      });

      // Stocker les informations du document uploadé pour la prévisualisation
      setUploadedDocument({
        name: file.name,
        url: publicUrl,
        size: file.size
      });

      onUploadSuccess(publicUrl);
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error('Erreur de téléchargement', {
        description: error.message || 'Une erreur est survenue'
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const handleRemoveDocument = () => {
    setUploadedDocument(null);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      uploadFile(file);
    }
  }, [contractId]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFile(file);
    }
  };

  return (
    <Card className="glass-card p-8">
      {uploadedDocument ? (
        // Prévisualisation du document uploadé
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Document téléchargé</h3>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRemoveDocument}
              className="hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {/* Aperçu du document */}
          <div className="border-2 border-border rounded-lg overflow-hidden">
            <iframe
              src={uploadedDocument.url}
              className="w-full h-[600px]"
              title="Prévisualisation du document"
            />
          </div>

          {/* Informations du document */}
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-3">
              <FileText className="w-8 h-8 text-primary" />
              <div>
                <p className="font-medium">{uploadedDocument.name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatFileSize(uploadedDocument.size)}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(uploadedDocument.url, '_blank')}
            >
              Ouvrir en plein écran
            </Button>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-4 pt-4 border-t border-border">
            {onContinueToSignature && (
              <Button
                onClick={onContinueToSignature}
                size="lg"
                className="w-full"
              >
                <Send className="w-4 h-4 mr-2" />
                Continuer vers la signature
              </Button>
            )}

            <div className="text-center">
              <p className="text-sm text-muted-foreground mb-3">
                Vous souhaitez télécharger un autre document ?
              </p>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload-new"
              />
              <label htmlFor="file-upload-new">
                <Button variant="outline" asChild>
                  <span>
                    <Upload className="w-4 h-4 mr-2" />
                    Télécharger un nouveau document
                  </span>
                </Button>
              </label>
            </div>
          </div>
        </div>
      ) : (
        // Zone de téléchargement initiale
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            border-2 border-dashed rounded-lg p-12 text-center transition-all
            ${isDragging
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/50'
            }
            ${uploading ? 'pointer-events-none opacity-60' : ''}
          `}
        >
          {uploading ? (
            <div className="space-y-4">
              <Loader2 className="w-12 h-12 mx-auto animate-spin text-primary" />
              <div className="space-y-2">
                <p className="text-sm font-medium">Téléchargement en cours...</p>
                <Progress value={uploadProgress} className="h-2" />
                <p className="text-xs text-muted-foreground">{uploadProgress}%</p>
              </div>
            </div>
          ) : (
            <>
              <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">
                Document de souscription
              </h3>
              <p className="text-sm text-muted-foreground mb-6">
                Glissez votre PDF ici ou cliquez pour parcourir
              </p>
              <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground mb-6">
                <div className="flex items-center gap-2">
                  <FileCheck className="w-4 h-4" />
                  <span>Format : PDF uniquement</span>
                </div>
                <span>Taille max : 10 MB</span>
              </div>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-center">
                <label htmlFor="file-upload">
                  <Button asChild>
                    <span>Parcourir mes fichiers</span>
                  </Button>
                </label>
                <span className="text-sm text-muted-foreground">ou</span>
                <Button
                  variant="outline"
                  onClick={() => navigate('/templates')}
                  className="gap-2"
                >
                  <Library className="w-4 h-4" />
                  Bibliothèque de templates
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
};
