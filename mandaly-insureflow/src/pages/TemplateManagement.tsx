import { useState, useEffect } from 'react';
import { bff } from "@/lib/bff/client";
import { Plus, Trash2, Edit, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const categories = [
  { value: 'mutuelle', label: 'Mutuelles' },
  { value: 'per', label: 'PER' },
  { value: 'assurance_vie', label: 'Assurance Vie' },
  { value: 'prevoyance', label: 'Prévoyance' },
  { value: 'dependance', label: 'Dépendance' },
  { value: 'emprunteur', label: 'Emprunteur' },
  { value: 'obseques', label: 'Obsèques' },
  { value: 'autres', label: 'Autres' },
];

interface Template {
  id: string;
  name: string;
  category: string;
  company_name: string | null;
  file_url: string;
  description: string | null;
  is_active: boolean;
}

export default function TemplateManagement() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [uploading, setUploading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    category: '',
    company_name: '',
    description: '',
    is_active: true
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const { data, error } = await bff
        .from('pdf_templates')
        .select('*')
        .order('name');

      if (error) throw error;
      setTemplates(data || []);
    } catch (error: any) {
      console.error('Error fetching templates:', error);
      toast.error('Erreur', { description: 'Impossible de charger les templates' });
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      setSelectedFile(file);
    } else {
      toast.error('Format invalide', { description: 'Seuls les fichiers PDF sont acceptés' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editingTemplate && !selectedFile) {
      toast.error('Fichier requis', { description: 'Veuillez sélectionner un fichier PDF' });
      return;
    }

    setUploading(true);

    try {
      let fileUrl = editingTemplate?.file_url || '';

      // Upload file if new template or file changed
      if (selectedFile) {
        const fileName = `${Date.now()}_${selectedFile.name}`;
        const filePath = `templates/${fileName}`;

        const { error: uploadError } = await bff.storage
          .from('templates')
          .upload(filePath, selectedFile, {
            contentType: 'application/pdf',
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = bff.storage
          .from('templates')
          .getPublicUrl(filePath);

        fileUrl = publicUrl;
      }

      if (editingTemplate) {
        // Update existing template
        const { error } = await bff
          .from('pdf_templates')
          .update({
            ...formData,
            file_url: fileUrl
          })
          .eq('id', editingTemplate.id);

        if (error) throw error;
        toast.success('Template modifié');
      } else {
        // Create new template
        const { error } = await bff
          .from('pdf_templates')
          .insert({
            ...formData,
            file_url: fileUrl
          });

        if (error) throw error;
        toast.success('Template créé');
      }

      setDialogOpen(false);
      resetForm();
      fetchTemplates();
    } catch (error: any) {
      console.error('Error saving template:', error);
      toast.error('Erreur', { description: error.message });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce template ?')) return;

    try {
      const { error } = await bff
        .from('pdf_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Template supprimé');
      fetchTemplates();
    } catch (error: any) {
      console.error('Error deleting template:', error);
      toast.error('Erreur', { description: error.message });
    }
  };

  const handleToggleActive = async (id: string, is_active: boolean) => {
    try {
      const { error } = await bff
        .from('pdf_templates')
        .update({ is_active: !is_active })
        .eq('id', id);

      if (error) throw error;
      toast.success(is_active ? 'Template désactivé' : 'Template activé');
      fetchTemplates();
    } catch (error: any) {
      console.error('Error toggling template:', error);
      toast.error('Erreur', { description: error.message });
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      category: '',
      company_name: '',
      description: '',
      is_active: true
    });
    setSelectedFile(null);
    setEditingTemplate(null);
  };

  const openEditDialog = (template: Template) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      category: template.category,
      company_name: template.company_name || '',
      description: template.description || '',
      is_active: template.is_active
    });
    setDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Gestion des Templates</h1>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">Administration des templates PDF</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Ajouter un template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingTemplate ? 'Modifier le template' : 'Nouveau template'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nom du template *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Catégorie *</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez une catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="company_name">Compagnie d'assurance</Label>
                <Input
                  id="company_name"
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  placeholder="Swiss Life, AXA, etc."
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="file">Fichier PDF {!editingTemplate && '*'}</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                  required={!editingTemplate}
                />
                {editingTemplate && (
                  <p className="text-xs text-muted-foreground">
                    Laissez vide pour conserver le fichier actuel
                  </p>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label htmlFor="is_active">Actif</Label>
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={uploading}>
                  {uploading ? 'Enregistrement...' : editingTemplate ? 'Modifier' : 'Créer'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Catégorie</TableHead>
              <TableHead>Compagnie</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {templates.map(template => (
              <TableRow key={template.id}>
                <TableCell className="font-medium">{template.name}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{template.category}</Badge>
                </TableCell>
                <TableCell>{template.company_name || '-'}</TableCell>
                <TableCell>
                  <Switch
                    checked={template.is_active}
                    onCheckedChange={() => handleToggleActive(template.id, template.is_active)}
                  />
                </TableCell>
                <TableCell className="text-right space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditDialog(template)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(template.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
