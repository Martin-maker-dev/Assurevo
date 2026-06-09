import { CheckCircle2, Clock, Eye, FileSignature, XCircle, AlertCircle, Send } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface SignatureStatusProps {
  status: string;
  className?: string;
}

export const SignatureStatus = ({ status, className = '' }: SignatureStatusProps) => {
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'pending':
        return {
          label: 'En attente',
          icon: Clock,
          variant: 'secondary' as const,
          className: 'bg-gray-500/10 text-gray-500 border-gray-500/20'
        };
      case 'sent':
        return {
          label: 'Envoyé',
          icon: Send,
          variant: 'default' as const,
          className: 'bg-blue-500/10 text-blue-500 border-blue-500/20'
        };
      case 'viewed':
        return {
          label: 'Consulté',
          icon: Eye,
          variant: 'default' as const,
          className: 'bg-purple-500/10 text-purple-500 border-purple-500/20'
        };
      case 'opened':
        return {
          label: 'En cours de signature',
          icon: FileSignature,
          variant: 'default' as const,
          className: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
        };
      case 'signed':
      case 'completed':
        return {
          label: 'Signé',
          icon: CheckCircle2,
          variant: 'default' as const,
          className: 'bg-green-500/10 text-green-500 border-green-500/20'
        };
      case 'declined':
        return {
          label: 'Refusé',
          icon: XCircle,
          variant: 'destructive' as const,
          className: 'bg-red-500/10 text-red-500 border-red-500/20'
        };
      case 'expired':
        return {
          label: 'Expiré',
          icon: AlertCircle,
          variant: 'destructive' as const,
          className: 'bg-orange-500/10 text-orange-500 border-orange-500/20'
        };
      default:
        return {
          label: status,
          icon: Clock,
          variant: 'secondary' as const,
          className: 'bg-gray-500/10 text-gray-500 border-gray-500/20'
        };
    }
  };

  const config = getStatusConfig(status);
  const Icon = config.icon;

  return (
    <Badge
      variant={config.variant}
      className={`${config.className} ${className} flex items-center gap-1.5`}
    >
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </Badge>
  );
};
