import { Badge } from '@/components/ui/badge';
import { Clock, PenLine, CheckCircle2, XCircle, Send, FileCheck } from 'lucide-react';

interface BordereauSignatureStatusProps {
  status: string;
}

const STATUS_CONFIG: Record<string, { label: string; icon: typeof Clock; bgClass: string; textClass: string; borderClass: string }> = {
  none: {
    label: 'Non signé',
    icon: Clock,
    bgClass: 'bg-gray-500/15',
    textClass: 'text-gray-400',
    borderClass: 'border-gray-500/20',
  },
  pending_cabinet: {
    label: 'Signature cabinet',
    icon: PenLine,
    bgClass: 'bg-yellow-500/15',
    textClass: 'text-yellow-400',
    borderClass: 'border-yellow-500/20',
  },
  cabinet_signed: {
    label: 'Cabinet signé',
    icon: CheckCircle2,
    bgClass: 'bg-blue-500/15',
    textClass: 'text-blue-400',
    borderClass: 'border-blue-500/20',
  },
  pending_mandataire: {
    label: 'Signature mandataire',
    icon: Send,
    bgClass: 'bg-purple-500/15',
    textClass: 'text-purple-400',
    borderClass: 'border-purple-500/20',
  },
  completed: {
    label: 'Signé',
    icon: FileCheck,
    bgClass: 'bg-green-500/15',
    textClass: 'text-green-400',
    borderClass: 'border-green-500/20',
  },
  declined: {
    label: 'Refusé',
    icon: XCircle,
    bgClass: 'bg-red-500/15',
    textClass: 'text-red-400',
    borderClass: 'border-red-500/20',
  },
};

export default function BordereauSignatureStatus({ status }: BordereauSignatureStatusProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.none;
  const Icon = config.icon;

  return (
    <Badge className={`${config.bgClass} ${config.textClass} ${config.borderClass} text-[9px] font-black gap-1`}>
      <Icon className="w-3 h-3" />
      {config.label}
    </Badge>
  );
}
