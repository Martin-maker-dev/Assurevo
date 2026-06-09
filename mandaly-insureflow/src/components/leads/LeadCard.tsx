import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mail, Phone, ChevronDown, MoreVertical, Eye, GripVertical, Briefcase, Users, Euro, AlertCircle, MapPin, FileCheck, Target } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import CircularProgress from "./CircularProgress";
import { useState } from "react";

interface LeadCardProps {
  lead: any;
  onView?: (lead: any) => void;
  onEdit?: (lead: any) => void;
  onDelete?: (lead: any) => void;
  onStatusChange?: (leadId: string, newStatus: string) => void;
}

const sourceLabels: Record<string, string> = {
  website: "Site web",
  referral: "Recommandation",
  linkedin: "LinkedIn",
  cold_call: "Appel froid",
  email: "Email",
  other: "Autre",
};

const professionalStatusLabels: Record<string, string> = {
  salarie: "Salarié",
  independant: "Indépendant",
  profession_liberale: "Profession libérale",
  retraite: "Retraité",
  sans_emploi: "Sans emploi",
  etudiant: "Étudiant",
};

const maritalStatusLabels: Record<string, string> = {
  celibataire: "Célibataire",
  marie: "Marié(e)",
  pacse: "Pacsé(e)",
  divorce: "Divorcé(e)",
  veuf: "Veuf/Veuve",
};

const mainNeedLabels: Record<string, string> = {
  sante: "Santé",
  prevoyance: "Prévoyance",
  retraite: "Retraite",
  epargne: "Épargne",
  assurance_vie: "Assurance vie",
  protection_juridique: "Protection juridique",
  mutuelle: "Mutuelle",
  prevoyance_entreprise: "Prévoyance entreprise",
  autre: "Autre",
};

const statusLabels: Record<string, string> = {
  nouveau: "Nouveau",
  qualifie: "Qualifié",
  en_cours: "En cours",
  a_signer: "À signer",
  gagne: "Gagné",
  perdu: "Perdu",
};

const statusColors: Record<string, string> = {
  nouveau: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  qualifie: "bg-purple-500/10 text-purple-600 border-purple-500/30",
  en_cours: "bg-orange-500/10 text-orange-600 border-orange-500/30",
  a_signer: "bg-amber-500/10 text-amber-600 border-amber-500/30",
  gagne: "bg-green-500/10 text-green-600 border-green-500/30",
  perdu: "bg-red-500/10 text-red-600 border-red-500/30",
};

const LeadCard = ({ lead, onView, onEdit, onDelete, onStatusChange }: LeadCardProps) => {
  const [statusOpen, setStatusOpen] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lead.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // Calculer l'âge si date de naissance disponible
  const getAge = () => {
    if (!lead.date_of_birth) return null;
    const today = new Date();
    const birthDate = new Date(lead.date_of_birth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const age = getAge();
  const isIncomplete = !lead.professional_status || !lead.marital_status || !lead.cni_document_id || !lead.rib_document_id || !lead.proof_of_address_document_id || !lead.main_need;

  const hasAllDocuments = lead.cni_document_id && lead.rib_document_id && lead.proof_of_address_document_id;

  const handleStatusChange = (newStatus: string) => {
    onStatusChange?.(lead.id, newStatus);
    setStatusOpen(false);
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      className="group hover:shadow-xl transition-all duration-500 border-0 bg-gradient-to-br from-card via-card to-muted/5 backdrop-blur-xl overflow-hidden relative shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
    >
      {/* Premium gradient border */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
      
      <CardContent className="p-5 relative">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div 
              {...listeners}
              className="cursor-grab active:cursor-grabbing p-1.5 hover:bg-primary/10 rounded-lg transition-all duration-200"
            >
              <GripVertical className="w-4 h-4 text-muted-foreground/70" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-semibold text-base text-foreground truncate">
                  {lead.first_name} {lead.last_name}
                </h4>
                {age && (
                  <span className="text-xs text-muted-foreground font-medium">({age} ans)</span>
                )}
                {isIncomplete && (
                  <Badge variant="outline" className="text-xs border-warning/50 text-warning bg-warning/5">
                    <AlertCircle className="w-3 h-3 mr-1" />
                    Incomplet
                  </Badge>
                )}
              </div>
              {lead.profession && (
                <p className="text-sm text-muted-foreground truncate font-medium">{lead.profession}</p>
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 hover:bg-primary/10 shrink-0 rounded-lg"
                >
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-50 bg-background/95 backdrop-blur-xl border-border/50">
                <DropdownMenuItem onClick={() => onView?.(lead)} className="cursor-pointer">
                  <Eye className="w-4 h-4 mr-2" />
                  Voir les détails
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onEdit?.(lead)} className="cursor-pointer">
                  Modifier
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => onDelete?.(lead)}
                  className="text-destructive cursor-pointer"
                >
                  Supprimer
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Contact Info */}
          <div className="space-y-2 pl-1">
            {lead.email && (
              <div className="flex items-center gap-2.5 text-sm group/item">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0 group-hover/item:scale-110 transition-transform">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="truncate text-foreground/80 font-medium">{lead.email}</span>
              </div>
            )}
            {lead.phone && (
              <div className="flex items-center gap-2.5 text-sm group/item">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0 group-hover/item:scale-110 transition-transform">
                  <Phone className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-foreground/80 font-medium">{lead.phone}</span>
              </div>
            )}
            {(lead.city || lead.postal_code) && (
              <div className="flex items-center gap-2.5 text-sm group/item">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0 group-hover/item:scale-110 transition-transform">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                </div>
                <span className="text-foreground/80 font-medium">
                  {lead.city}{lead.postal_code && ` (${lead.postal_code})`}
                </span>
              </div>
            )}
          </div>

          {/* Professional & Personal Info */}
          {(lead.professional_status || lead.marital_status || lead.annual_revenue || lead.main_need) && (
            <div className="space-y-2 pl-1 pt-2.5 border-t border-border/40">
              {lead.professional_status && (
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0">
                    <Briefcase className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <span className="text-foreground/80 font-medium">{professionalStatusLabels[lead.professional_status]}</span>
                </div>
              )}
              {lead.marital_status && (
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0">
                    <Users className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <span className="text-foreground/80 font-medium">
                    {maritalStatusLabels[lead.marital_status]}
                    {lead.children_count > 0 && ` • ${lead.children_count} enfant${lead.children_count > 1 ? 's' : ''}`}
                  </span>
                </div>
              )}
              {lead.annual_revenue && (
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0">
                    <Euro className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <span className="text-foreground/80 font-medium">{lead.annual_revenue.toLocaleString('fr-FR')} €/an</span>
                </div>
              )}
              {lead.main_need && (
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 shrink-0">
                    <Target className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <span className="text-foreground/80 font-medium">{mainNeedLabels[lead.main_need]}</span>
                </div>
              )}
              {hasAllDocuments && (
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-green-500/10 to-green-500/5 shrink-0">
                    <FileCheck className="w-3.5 h-3.5 text-green-600" />
                  </div>
                  <span className="text-green-600 font-medium">Documents complets</span>
                </div>
              )}
            </div>
          )}

          {/* Status & Score Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-border/50 gap-3">
            {/* Status Badge with Popover */}
            <Popover open={statusOpen} onOpenChange={setStatusOpen}>
              <PopoverTrigger asChild>
                <button className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 hover:scale-105 ${statusColors[lead.status] || statusColors.nouveau}`}>
                  {statusLabels[lead.status] || "Nouveau"}
                  <ChevronDown className="w-3 h-3" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-1 bg-background/95 backdrop-blur-xl border-border/50" align="start">
                <div className="space-y-0.5">
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <button
                      key={value}
                      onClick={() => handleStatusChange(value)}
                      className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors hover:bg-accent ${
                        lead.status === value ? 'bg-accent font-semibold' : ''
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            {/* Circular Score */}
            <div className="flex items-center gap-3">
              <CircularProgress value={lead.score} max={100} size={48} strokeWidth={4} />
              {lead.source && (
                <Badge variant="outline" className="text-xs font-medium px-2.5 py-1 border-border/50 bg-muted/30 text-foreground">
                  {sourceLabels[lead.source] || lead.source}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default LeadCard;
