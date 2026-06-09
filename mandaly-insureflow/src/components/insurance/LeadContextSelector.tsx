import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";

interface Lead {
  id: string;
  first_name: string | null;
  last_name: string | null;
  status: string;
  main_need: string | null;
  score: number;
}

interface LeadContextSelectorProps {
  selectedLeadId: string | null;
  onLeadSelect: (leadId: string | null) => void;
}

const statusLabels: { [key: string]: string } = {
  nouveau: "Nouveau",
  qualifie: "Qualifié",
  en_cours: "En cours",
  devis_envoye: "Devis envoyé",
  a_signer: "À signer",
  gagne: "Gagné",
  perdu: "Perdu",
};

const statusColors: { [key: string]: string } = {
  nouveau: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  qualifie: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  en_cours: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  devis_envoye: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  a_signer: "bg-green-500/10 text-green-500 border-green-500/20",
  gagne: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  perdu: "bg-red-500/10 text-red-500 border-red-500/20",
};

const needLabels: { [key: string]: string } = {
  sante: "Santé",
  prevoyance: "Prévoyance",
  retraite: "Retraite",
  epargne: "Épargne",
  assurance_vie: "Assurance Vie",
  protection_juridique: "Protection Juridique",
  mutuelle: "Mutuelle",
  prevoyance_entreprise: "Prévoyance Entreprise",
  autre: "Autre",
};

export function LeadContextSelector({
  selectedLeadId,
  onLeadSelect,
}: LeadContextSelectorProps) {
  const { userId } = useUserRole();
  const [open, setOpen] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const selectedLead = leads.find((lead) => lead.id === selectedLeadId);

  useEffect(() => {
    if (userId) {
      loadLeads();
    }
  }, [userId]);

  const loadLeads = async () => {
    if (!userId) return;

    setLoading(true);
    try {
      const { data, error } = await bff
        .from("leads")
        .select("id, first_name, last_name, status, main_need, score")
        .eq("owner_id", userId)
        .in("status", ["nouveau", "qualifie", "en_cours", "devis_envoye", "a_signer"])
        .order("score", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error("Erreur lors du chargement des leads:", error);
    } finally {
      setLoading(false);
    }
  };

  const getLeadDisplayName = (lead: Lead) => {
    const name = `${lead.first_name || ""} ${lead.last_name || ""}`.trim();
    return name || "Sans nom";
  };

  return (
    <div className="flex items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "w-[280px] justify-between glass-card border-border/30 hover:border-primary/30 transition-all",
              selectedLead && "border-primary/50"
            )}
          >
            {selectedLead ? (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="truncate">{getLeadDisplayName(selectedLead)}</span>
                <Badge
                  variant="secondary"
                  className={cn("text-xs shrink-0", statusColors[selectedLead.status])}
                >
                  {statusLabels[selectedLead.status]}
                </Badge>
              </div>
            ) : (
              "Sélectionner un client..."
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0 glass-card border-border/30">
          <Command>
            <CommandInput placeholder="Rechercher un client..." />
            <CommandEmpty>
              {loading ? "Chargement..." : "Aucun client trouvé."}
            </CommandEmpty>
            <CommandGroup className="max-h-[300px] overflow-auto">
              {leads.map((lead) => (
                <CommandItem
                  key={lead.id}
                  value={`${getLeadDisplayName(lead)} ${lead.main_need || ""}`}
                  onSelect={() => {
                    onLeadSelect(lead.id === selectedLeadId ? null : lead.id);
                    setOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      selectedLeadId === lead.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <div className="flex-1 flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {getLeadDisplayName(lead)}
                      </div>
                      {lead.main_need && (
                        <div className="text-xs text-muted-foreground">
                          {needLabels[lead.main_need] || lead.main_need}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="secondary"
                        className={cn("text-xs", statusColors[lead.status])}
                      >
                        {lead.score}
                      </Badge>
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {selectedLead && (
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0 hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onLeadSelect(null)}
          title="Retirer le contexte client"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
