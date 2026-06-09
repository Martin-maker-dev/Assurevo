import { useState, useEffect } from 'react';
import { bff } from "@/lib/bff/client";
import { Search, ExternalLink, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Template {
  id: string;
  name: string;
  category: string;
  company_name: string | null;
  file_url: string;
  description: string | null;
}

const categories = [
  { value: 'all', label: 'Tous' },
  { value: 'mutuelle', label: 'Mutuelles' },
  { value: 'per', label: 'PER' },
  { value: 'assurance_vie', label: 'Assurance Vie' },
  { value: 'prevoyance', label: 'Prévoyance' },
  { value: 'dependance', label: 'Dépendance' },
  { value: 'emprunteur', label: 'Emprunteur' },
  { value: 'obseques', label: 'Obsèques' },
  { value: 'autres', label: 'Autres' },
];

export default function TemplateLibrary() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const { data, error } = await bff
        .from('pdf_templates')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setTemplates(data || []);
    } catch (error: any) {
      console.error('Error fetching templates:', error);
      toast.error('Erreur', {
        description: 'Impossible de charger les templates'
      });
    } finally {
      setLoading(false);
    }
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
      <div>
        <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Bibliothèque de Templates</h1>
        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">
          Tous les fichiers disponibles
        </p>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom du fichier</TableHead>
              <TableHead>Lien</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {templates.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-center text-muted-foreground py-8">
                  Aucun template trouvé
                </TableCell>
              </TableRow>
            ) : (
              templates.map(template => (
                <TableRow key={template.id}>
                  <TableCell className="font-medium">{template.name}</TableCell>
                  <TableCell>
                    <button
                      onClick={() => navigate(`/templates/view/${template.id}`)}
                      className="inline-flex items-center gap-2 text-primary hover:underline cursor-pointer bg-transparent border-0"
                    >
                      Ouvrir <ExternalLink className="w-4 h-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
