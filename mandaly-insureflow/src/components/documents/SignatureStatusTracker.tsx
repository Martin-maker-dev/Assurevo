import { useEffect, useState } from 'react';
import { bff } from "@/lib/bff/client";
import { CheckCircle2, Clock, Mail, FileCheck, XCircle, Calendar } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { SignatureStatus } from '@/lib/yousign/types';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface SignatureStatusTrackerProps {
  documentId: string;
  contractId: string;
}

interface TimelineStep {
  status: SignatureStatus;
  label: string;
  icon: React.ReactNode;
  completed: boolean;
  date?: string;
}

export const SignatureStatusTracker = ({ documentId, contractId }: SignatureStatusTrackerProps) => {
  const [currentStatus, setCurrentStatus] = useState<SignatureStatus>('pending');
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [signedAt, setSignedAt] = useState<string | null>(null);

  useEffect(() => {
    fetchStatus();
    
    // Polling toutes les 30 secondes
    const interval = setInterval(fetchStatus, 30000);
    
    return () => clearInterval(interval);
  }, [documentId]);

  const fetchStatus = async () => {
    const { data, error } = await bff
      .from('documents')
      .select('signature_status, sent_at, signed_at')
      .eq('id', documentId)
      .single();

    if (!error && data) {
      setCurrentStatus(data.signature_status as SignatureStatus);
      setSentAt(data.sent_at);
      setSignedAt(data.signed_at);
    }
  };

  const getStatusBadge = (status: SignatureStatus) => {
    const statusConfig = {
      pending: { label: 'En attente', variant: 'secondary' as const },
      sent: { label: 'Envoyé', variant: 'default' as const },
      opened: { label: 'Ouvert', variant: 'default' as const },
      signed: { label: 'Signé', variant: 'default' as const },
      completed: { label: 'Complété', variant: 'default' as const },
      declined: { label: 'Refusé', variant: 'destructive' as const },
      expired: { label: 'Expiré', variant: 'destructive' as const },
      canceled: { label: 'Annulé', variant: 'secondary' as const },
    };

    const config = statusConfig[status];
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const timeline: TimelineStep[] = [
    {
      status: 'sent',
      label: 'Document envoyé',
      icon: <Mail className="w-5 h-5" />,
      completed: ['sent', 'opened', 'signed', 'completed'].includes(currentStatus),
      date: sentAt || undefined
    },
    {
      status: 'opened',
      label: 'Document ouvert par le client',
      icon: <FileCheck className="w-5 h-5" />,
      completed: ['opened', 'signed', 'completed'].includes(currentStatus),
    },
    {
      status: 'signed',
      label: 'Document signé',
      icon: <CheckCircle2 className="w-5 h-5" />,
      completed: ['signed', 'completed'].includes(currentStatus),
      date: signedAt || undefined
    },
    {
      status: 'completed',
      label: 'Signature complétée',
      icon: <CheckCircle2 className="w-5 h-5" />,
      completed: currentStatus === 'completed',
    },
  ];

  const formatDate = (date: string) => {
    return format(new Date(date), 'dd/MM/yyyy à HH:mm', { locale: fr });
  };

  return (
    <Card className="glass-card p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Statut de la signature</h3>
          {getStatusBadge(currentStatus)}
        </div>

        {/* Timeline */}
        <div className="space-y-6">
          {timeline.map((step, index) => (
            <div key={step.status} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div
                  className={`
                    w-10 h-10 rounded-full flex items-center justify-center
                    ${step.completed 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-muted text-muted-foreground'
                    }
                  `}
                >
                  {step.completed ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    step.icon
                  )}
                </div>
                {index < timeline.length - 1 && (
                  <div
                    className={`
                      w-0.5 h-12 mt-2
                      ${step.completed ? 'bg-primary' : 'bg-border'}
                    `}
                  />
                )}
              </div>
              
              <div className="flex-1 pt-2">
                <p className={`font-medium ${step.completed ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {step.label}
                </p>
                {step.date && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {formatDate(step.date)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        {currentStatus === 'sent' || currentStatus === 'opened' ? (
          <div className="flex gap-2 pt-4 border-t">
            <Button variant="outline" size="sm">
              Renvoyer un rappel
            </Button>
            <Button variant="outline" size="sm">
              Annuler la signature
            </Button>
          </div>
        ) : null}

        {/* Messages d'état */}
        {currentStatus === 'declined' && (
          <div className="flex items-start gap-2 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
            <XCircle className="w-5 h-5 text-destructive mt-0.5" />
            <div>
              <p className="font-medium text-destructive">Signature refusée</p>
              <p className="text-sm text-muted-foreground mt-1">
                Le client a refusé de signer le document.
              </p>
            </div>
          </div>
        )}

        {currentStatus === 'expired' && (
          <div className="flex items-start gap-2 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
            <Calendar className="w-5 h-5 text-destructive mt-0.5" />
            <div>
              <p className="font-medium text-destructive">Délai expiré</p>
              <p className="text-sm text-muted-foreground mt-1">
                La demande de signature a expiré.
              </p>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};
