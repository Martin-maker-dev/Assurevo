import { useEffect, useState } from 'react';
import { bff } from "@/lib/bff/client";
import { useNavigate, useParams } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Template {
  id: string;
  name: string;
  file_url: string;
  description: string | null;
}

export default function TemplateViewer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [template, setTemplate] = useState<Template | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTemplate = async () => {
      try {
        const { data, error } = await bff
          .from('pdf_templates')
          .select('id,name,file_url,description')
          .eq('id', id)
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          toast.error('Template introuvable');
          navigate('/templates');
          return;
        }
        setTemplate(data);
      } catch (e) {
        console.error(e);
        toast.error('Erreur lors du chargement du template');
        navigate('/templates');
      } finally {
        setLoading(false);
      }
    };
    fetchTemplate();
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (!template) return null;

  return (
    <div className="container mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">{template.name}</h1>
          {template.description && (
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">{template.description}</p>
          )}
        </div>
        <div>
          <a
            href={template.file_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-primary hover:underline"
          >
            Ouvrir dans cet onglet <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      <Card>
        <div className="w-full h-[80vh]">
          <iframe
            src={template.file_url}
            title={template.name}
            className="w-full h-full rounded-md"
          />
        </div>
      </Card>
    </div>
  );
}
