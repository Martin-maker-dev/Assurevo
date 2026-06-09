import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Mail, Phone, Star, MoreVertical, Eye, Pencil, Trash2, ArrowUpDown, ArrowUp, ArrowDown, LayoutGrid, List } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import LeadForm from "@/components/leads/LeadForm";
import LeadPipeline from "@/components/leads/LeadPipeline";
import { LeadActivityFeed } from "@/components/leads/LeadActivityFeed";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { useFilteredUserIds } from "@/hooks/useFilteredUserId";
import { TutorialButton } from "@/components/TutorialButton";
import { useProfessionalInfoCheck } from "@/hooks/useProfessionalInfoCheck";
import { ProfessionalInfoModal } from "@/components/ProfessionalInfoModal";
import { useUserRole } from "@/hooks/useUserRole";
import { PageHeader } from "@/components/PageHeader";

const Leads = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [leads, setLeads] = useState<any[]>([]);
  const [filteredLeads, setFilteredLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState<any>({});
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const { userIds, loading: idsLoading } = useFilteredUserIds();
  const { userId } = useUserRole();
  const { isComplete: isProfessionalInfoComplete, checkAndWarn, showModal, setShowModal, refetch: refetchProfessionalInfo } = useProfessionalInfoCheck();

  const sourceLabels: Record<string, string> = {
    website: "Site web",
    referral: "Recommandation",
    linkedin: "LinkedIn",
    cold_call: "Appel froid",
    email: "Email",
    other: "Autre",
  };

  const statusLabels: Record<string, string> = {
    nouveau: "Nouveau",
    qualifie: "Qualifié",
    en_cours: "En cours",
    a_signer: "À signer",
    gagne: "Gagné",
    perdu: "Perdu",
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      nouveau: "bg-muted-foreground/10 text-muted-foreground border-muted-foreground/20",
      qualifie: "bg-primary/10 text-primary border-primary/20",
      en_cours: "bg-accent/10 text-accent border-accent/20",
      a_signer: "bg-warning/10 text-warning border-warning/20",
      gagne: "bg-success/10 text-success border-success/20",
      perdu: "bg-destructive/10 text-destructive border-destructive/20",
    };
    return colors[status] || colors.nouveau;
  };

  useEffect(() => {
    if (!idsLoading && userIds.length > 0) {
      fetchLeads();
    }
    if (idsLoading || userIds.length === 0) return;
    const t = window.setInterval(() => {
      fetchLeads();
    }, 4000);
    return () => window.clearInterval(t);
  }, [userIds, idsLoading]);

  useEffect(() => {
    applyFilters();
  }, [leads, searchTerm, activeFilters, sortBy, sortOrder]);

  const fetchLeads = async () => {
    try {
      if (userIds.length === 0) return;

      const { data, error } = await bff
        .from("leads")
        .select("*")
        .in("owner_id", userIds)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (error: any) {
      toast.error("Erreur lors du chargement des leads");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...leads];

    if (searchTerm) {
      filtered = filtered.filter(
        (lead) =>
          lead.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          lead.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          lead.email?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (activeFilters.status) {
      filtered = filtered.filter((lead) => lead.status === activeFilters.status);
    }

    if (activeFilters.source) {
      filtered = filtered.filter((lead) => lead.source === activeFilters.source);
    }

    if (activeFilters.minScore) {
      filtered = filtered.filter((lead) => lead.score >= parseInt(activeFilters.minScore));
    }
    if (activeFilters.maxScore) {
      filtered = filtered.filter((lead) => lead.score <= parseInt(activeFilters.maxScore));
    }

    // Apply sorting
    if (sortBy) {
      filtered.sort((a, b) => {
        let aVal, bVal;

        switch (sortBy) {
          case "name":
            aVal = `${a.first_name} ${a.last_name}`.toLowerCase();
            bVal = `${b.first_name} ${b.last_name}`.toLowerCase();
            break;
          case "score":
            aVal = a.score || 0;
            bVal = b.score || 0;
            break;
          case "created_at":
            aVal = new Date(a.created_at).getTime();
            bVal = new Date(b.created_at).getTime();
            break;
          case "status":
            aVal = a.status || "";
            bVal = b.status || "";
            break;
          default:
            return 0;
        }

        if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
        if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
    }

    setFilteredLeads(filtered);
  };

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }
  };

  const getSortIcon = (column: string) => {
    if (sortBy !== column) {
      return <ArrowUpDown className="w-3.5 h-3.5 ml-1 text-muted-foreground/40" />;
    }
    return sortOrder === "asc"
      ? <ArrowUp className="w-3.5 h-3.5 ml-1 text-primary" />
      : <ArrowDown className="w-3.5 h-3.5 ml-1 text-primary" />;
  };


  const handleDeleteLead = async () => {
    if (!selectedLead) return;

    try {
      console.log("Tentative de suppression du lead:", selectedLead.id);

      const { data, error } = await bff
        .from("leads")
        .delete()
        .eq("id", selectedLead.id)
        .select();

      if (error) {
        console.error("Erreur de suppression:", error);
        throw error;
      }

      console.log("Lead supprimé avec succès:", data);
      toast.success("Lead supprimé avec succès");
      setDeleteDialogOpen(false);
      setSelectedLead(null);
      fetchLeads();
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la suppression du lead");
      console.error("Erreur complète:", error);
    }
  };

  const getScoreByStatus = (status: string): number => {
    const scoreMap: Record<string, number> = {
      nouveau: 0,
      qualifie: 50,
      en_cours: 70,
      gagne: 100,
      perdu: 0,
      devis_envoye: 60,
      a_signer: 85,
    };
    return scoreMap[status] || 0;
  };

  const handleStatusChangeInDialog = async (newStatus: string) => {
    if (!selectedLead) return;

    try {
      const newScore = getScoreByStatus(newStatus);
      const { error } = await bff
        .from("leads")
        .update({
          status: newStatus,
          score: newScore
        })
        .eq("id", selectedLead.id);

      if (error) throw error;

      toast.success("Statut mis à jour avec succès");
      setSelectedLead({ ...selectedLead, status: newStatus, score: newScore });
      fetchLeads();
    } catch (error: any) {
      toast.error("Erreur lors de la mise à jour du statut");
      console.error(error);
    }
  };

  const handleLeadMove = async (leadId: string, newStatus: string) => {
    const newScore = getScoreByStatus(newStatus);
    try {
      const { error } = await bff
        .from("leads")
        .update({ status: newStatus, score: newScore })
        .eq("id", leadId);
      if (error) throw error;
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: newStatus, score: newScore } : l));
    } catch {
      toast.error("Erreur lors du déplacement du lead");
    }
  };

  const stats = {
    total: leads.length,
    nouveau: leads.filter(l => l.status === 'nouveau').length,
    qualifie: leads.filter(l => l.status === 'qualifie').length,
    en_cours: leads.filter(l => l.status === 'en_cours').length,
    gagne: leads.filter(l => l.status === 'gagne').length,
    perdu: leads.filter(l => l.status === 'perdu').length,
  };

  return (
    <div className="min-h-screen bg-[#050505] p-6 md:p-8 space-y-6 animate-fade-in">
      {/* Header */}
      <PageHeader title="Leads" subtitle="Suivez vos performances et objectifs" />

      <div className="flex flex-wrap justify-end gap-2">
        <div className="flex border border-white/10 rounded-lg overflow-hidden">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setViewMode("table")}
            className={`h-9 px-3 rounded-none ${viewMode === "table" ? "bg-white/10 text-white" : "text-gray-500 hover:text-white"}`}
          >
            <List className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setViewMode("kanban")}
            className={`h-9 px-3 rounded-none ${viewMode === "kanban" ? "bg-white/10 text-white" : "text-gray-500 hover:text-white"}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </Button>
        </div>
        <TutorialButton
          videoUrl="https://www.tella.tv/video/tutoriel-comment-creer-un-lead-aibu"
          title="Tutoriel - Création d'un Lead"
          description="Découvrez comment créer et gérer vos leads efficacement"
        />
        <Button
          className="gap-2 h-10 px-5 bg-gradient-primary hover:opacity-90 text-sm font-light shadow-glow transition-all duration-300 hover:shadow-lg"
          onClick={() => {
            if (checkAndWarn()) {
              setDialogOpen(true);
            }
          }}
        >
          <Plus className="w-4 h-4" />
          Nouveau lead
        </Button>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl glass-card border-border/30">
            <DialogHeader>
              <DialogTitle className="font-light">Créer un nouveau lead</DialogTitle>
              <DialogDescription className="font-light">
                Ajoutez un nouveau prospect à votre pipeline
              </DialogDescription>
            </DialogHeader>
            <LeadForm
              onSuccess={() => {
                setDialogOpen(false);
                fetchLeads();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards - Premium Finary style */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="glass-card border-border/30 hover:border-primary/20 transition-all duration-300 cursor-pointer group overflow-hidden"
          onClick={() => setActiveFilters({ ...activeFilters, status: null })}>
          <div className="absolute inset-0 bg-gradient-primary opacity-0 group-hover:opacity-5 transition-opacity duration-300" />
          <CardHeader className="pb-2 px-4 pt-4 relative">
            <CardTitle className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Total
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-2xl font-light tracking-tight">{stats.total}</div>
            <div className={`mt-1 h-0.5 w-full rounded-full transition-all duration-300 ${!activeFilters.status ? 'bg-gradient-primary' : 'bg-transparent'}`} />
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 hover:border-muted-foreground/30 transition-all duration-300 cursor-pointer group overflow-hidden"
          onClick={() => setActiveFilters({ ...activeFilters, status: "nouveau" })}>
          <div className="absolute inset-0 bg-gradient-to-br from-muted-foreground/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <CardHeader className="pb-2 px-4 pt-4 relative">
            <CardTitle className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Nouveaux
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-2xl font-light tracking-tight text-muted-foreground">{stats.nouveau}</div>
            <div className={`mt-1 h-0.5 w-full rounded-full transition-all duration-300 ${activeFilters.status === 'nouveau' ? 'bg-muted-foreground' : 'bg-transparent'}`} />
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 hover:border-primary/30 transition-all duration-300 cursor-pointer group overflow-hidden"
          onClick={() => setActiveFilters({ ...activeFilters, status: "qualifie" })}>
          <div className="absolute inset-0 bg-gradient-primary opacity-0 group-hover:opacity-5 transition-opacity duration-300" />
          <CardHeader className="pb-2 px-4 pt-4 relative">
            <CardTitle className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Qualifiés
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-2xl font-light tracking-tight text-primary">{stats.qualifie}</div>
            <div className={`mt-1 h-0.5 w-full rounded-full transition-all duration-300 ${activeFilters.status === 'qualifie' ? 'bg-gradient-primary' : 'bg-transparent'}`} />
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 hover:border-accent/30 transition-all duration-300 cursor-pointer group overflow-hidden"
          onClick={() => setActiveFilters({ ...activeFilters, status: "en_cours" })}>
          <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <CardHeader className="pb-2 px-4 pt-4 relative">
            <CardTitle className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              En cours
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-2xl font-light tracking-tight text-accent">{stats.en_cours}</div>
            <div className={`mt-1 h-0.5 w-full rounded-full transition-all duration-300 ${activeFilters.status === 'en_cours' ? 'bg-accent' : 'bg-transparent'}`} />
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 hover:border-success/30 transition-all duration-300 cursor-pointer group overflow-hidden"
          onClick={() => setActiveFilters({ ...activeFilters, status: "gagne" })}>
          <div className="absolute inset-0 bg-gradient-success opacity-0 group-hover:opacity-5 transition-opacity duration-300" />
          <CardHeader className="pb-2 px-4 pt-4 relative">
            <CardTitle className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Gagnés
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-2xl font-light tracking-tight text-success">{stats.gagne}</div>
            <div className={`mt-1 h-0.5 w-full rounded-full transition-all duration-300 ${activeFilters.status === 'gagne' ? 'bg-gradient-success' : 'bg-transparent'}`} />
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 hover:border-destructive/30 transition-all duration-300 cursor-pointer group overflow-hidden"
          onClick={() => setActiveFilters({ ...activeFilters, status: "perdu" })}>
          <div className="absolute inset-0 bg-gradient-to-br from-destructive/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <CardHeader className="pb-2 px-4 pt-4 relative">
            <CardTitle className="text-xs font-light text-muted-foreground uppercase tracking-wider">
              Perdus
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-2xl font-light tracking-tight text-destructive/80">{stats.perdu}</div>
            <div className={`mt-1 h-0.5 w-full rounded-full transition-all duration-300 ${activeFilters.status === 'perdu' ? 'bg-destructive' : 'bg-transparent'}`} />
          </CardContent>
        </Card>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={!activeFilters.status ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveFilters({ ...activeFilters, status: null })}
          className={`h-8 text-xs font-light transition-all duration-300 ${!activeFilters.status
            ? 'bg-gradient-primary shadow-glow hover:opacity-90'
            : 'glass-card border-border/30 hover:border-primary/30'
            }`}
        >
          Tous ({stats.total})
        </Button>
        <Button
          variant={activeFilters.status === "nouveau" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveFilters({ ...activeFilters, status: "nouveau" })}
          className={`h-8 text-xs font-light transition-all duration-300 ${activeFilters.status === 'nouveau'
            ? 'bg-gradient-primary shadow-glow hover:opacity-90'
            : 'glass-card border-border/30 hover:border-primary/30'
            }`}
        >
          Nouveaux ({stats.nouveau})
        </Button>
        <Button
          variant={activeFilters.status === "qualifie" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveFilters({ ...activeFilters, status: "qualifie" })}
          className={`h-8 text-xs font-light transition-all duration-300 ${activeFilters.status === 'qualifie'
            ? 'bg-gradient-primary shadow-glow hover:opacity-90'
            : 'glass-card border-border/30 hover:border-primary/30'
            }`}
        >
          Qualifiés ({stats.qualifie})
        </Button>
        <Button
          variant={activeFilters.status === "en_cours" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveFilters({ ...activeFilters, status: "en_cours" })}
          className={`h-8 text-xs font-light transition-all duration-300 ${activeFilters.status === 'en_cours'
            ? 'bg-gradient-primary shadow-glow hover:opacity-90'
            : 'glass-card border-border/30 hover:border-primary/30'
            }`}
        >
          En cours ({stats.en_cours})
        </Button>
        <Button
          variant={activeFilters.status === "gagne" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveFilters({ ...activeFilters, status: "gagne" })}
          className={`h-8 text-xs font-light transition-all duration-300 ${activeFilters.status === 'gagne'
            ? 'bg-gradient-primary shadow-glow hover:opacity-90'
            : 'glass-card border-border/30 hover:border-primary/30'
            }`}
        >
          Gagnés ({stats.gagne})
        </Button>
        <Button
          variant={activeFilters.status === "perdu" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveFilters({ ...activeFilters, status: "perdu" })}
          className={`h-8 text-xs font-light transition-all duration-300 ${activeFilters.status === 'perdu'
            ? 'bg-gradient-primary shadow-glow hover:opacity-90'
            : 'glass-card border-border/30 hover:border-primary/30'
            }`}
        >
          Perdus ({stats.perdu})
        </Button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="flex-1 relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/40 group-focus-within:text-primary transition-colors" />
          <Input
            placeholder="Rechercher un lead..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-10 glass-card border-border/30 font-light focus:border-primary/30 transition-all"
          />
        </div>
      </div>

      {/* Content */}
      {viewMode === "kanban" ? (
        <LeadPipeline
          leads={filteredLeads}
          onLeadMove={handleLeadMove}
          onViewLead={(lead) => { setSelectedLead(lead); setViewDialogOpen(true); }}
          onEditLead={(lead) => { setSelectedLead(lead); setEditDialogOpen(true); }}
          onDeleteLead={(lead) => { setSelectedLead(lead); setDeleteDialogOpen(true); }}
        />
      ) : loading ? (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground font-light">Chargement des leads...</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <Card className="glass-card border-border/30">
          <CardContent className="text-center py-12">
            <p className="text-sm text-muted-foreground/60 mb-4 font-light">
              {searchTerm || Object.values(activeFilters).some(Boolean)
                ? "Aucun lead ne correspond aux filtres"
                : "Aucun lead pour le moment"}
            </p>
            {!searchTerm && !Object.values(activeFilters).some(Boolean) && (
              <Button onClick={() => {
                if (checkAndWarn()) {
                  setDialogOpen(true);
                }
              }} className="h-9 font-light">
                Créer mon premier lead
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="glass-card border-border/30 overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-card opacity-50 group-hover:opacity-70 transition-opacity duration-500" />
          <Table>
            <TableHeader>
              <TableRow className="border-border/30 hover:bg-transparent">
                <TableHead
                  className="font-light cursor-pointer hover:bg-muted/20 select-none transition-colors relative"
                  onClick={() => handleSort("name")}
                >
                  <div className="flex items-center gap-1">
                    Nom
                    {getSortIcon("name")}
                  </div>
                </TableHead>
                <TableHead className="font-light">Contact</TableHead>
                <TableHead
                  className="font-light cursor-pointer hover:bg-muted/20 select-none transition-colors"
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-1">
                    Statut
                    {getSortIcon("status")}
                  </div>
                </TableHead>
                <TableHead className="font-light">Source</TableHead>
                <TableHead
                  className="font-light cursor-pointer hover:bg-muted/20 select-none transition-colors"
                  onClick={() => handleSort("score")}
                >
                  <div className="flex items-center gap-1">
                    Score
                    {getSortIcon("score")}
                  </div>
                </TableHead>
                <TableHead
                  className="font-light cursor-pointer hover:bg-muted/20 select-none transition-colors"
                  onClick={() => handleSort("created_at")}
                >
                  <div className="flex items-center gap-1">
                    Date création
                    {getSortIcon("created_at")}
                  </div>
                </TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLeads.map((lead, index) => (
                <TableRow
                  key={lead.id}
                  className="border-border/30 hover:bg-muted/20 transition-all duration-200 group/row animate-fade-in"
                  style={{ animationDelay: `${index * 30}ms` }}
                >
                  <TableCell className="relative">
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-0 bg-gradient-primary group-hover/row:h-8 transition-all duration-300 rounded-r" />
                    <div className="pl-2">
                      <p className="font-medium text-sm">{lead.first_name} {lead.last_name}</p>
                      {lead.profession && (
                        <p className="text-xs text-muted-foreground/70">{lead.profession}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1.5">
                      {lead.email && (
                        <div className="flex items-center gap-2 text-xs group/email">
                          <div className="p-1 rounded bg-primary/10">
                            <Mail className="w-3 h-3 text-primary" />
                          </div>
                          <span className="truncate max-w-[200px] group-hover/email:text-primary transition-colors">{lead.email}</span>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="flex items-center gap-2 text-xs group/phone">
                          <div className="p-1 rounded bg-accent/10">
                            <Phone className="w-3 h-3 text-accent" />
                          </div>
                          <span className="group-hover/phone:text-accent transition-colors">{lead.phone}</span>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs font-medium border transition-all duration-200 ${getStatusColor(lead.status)}`}>
                      {statusLabels[lead.status] || lead.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {lead.source && (
                      <Badge variant="outline" className="text-xs glass-card border-border/30">
                        {sourceLabels[lead.source] || lead.source}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 group/score">
                      <div className="p-1 rounded bg-warning/10">
                        <Star className="w-3 h-3 text-warning fill-warning" />
                      </div>
                      <span className="text-sm font-medium group-hover/score:text-warning transition-colors">{lead.score}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-muted-foreground/70 font-light">
                      {new Date(lead.created_at).toLocaleDateString('fr-FR')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover/row:opacity-100 transition-opacity">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="glass-card border-border/30">
                        <DropdownMenuItem onClick={() => {
                          setSelectedLead(lead);
                          setViewDialogOpen(true);
                        }} className="gap-2">
                          <Eye className="w-4 h-4" />
                          Voir
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => {
                          setSelectedLead(lead);
                          setEditDialogOpen(true);
                        }} className="gap-2">
                          <Pencil className="w-4 h-4" />
                          Modifier
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedLead(lead);
                            setDeleteDialogOpen(true);
                          }}
                          className="text-destructive gap-2"
                        >
                          <Trash2 className="w-4 h-4" />
                          Supprimer
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* View Lead Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl glass-card border-border/30 p-0 overflow-hidden">
          {selectedLead && (
            <>
              {/* Lead header */}
              <div className="px-6 pt-6 pb-4 border-b border-white/5">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-[#c9a96e]/10 border border-[#c9a96e]/20 flex items-center justify-center text-[#c9a96e] font-black text-base">
                    {(selectedLead.first_name?.[0] || "?").toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-white text-base">{selectedLead.first_name} {selectedLead.last_name}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">{selectedLead.email || "—"} {selectedLead.phone ? `• ${selectedLead.phone}` : ""}</div>
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#c9a96e]/10 border border-[#c9a96e]/20 rounded-xl px-3 py-1.5">
                    <Star className="w-3.5 h-3.5 text-[#c9a96e]" />
                    <span className="text-[#c9a96e] font-black text-sm">{selectedLead.score ?? 0}</span>
                    <span className="text-gray-600 text-[10px]">/100</span>
                  </div>
                </div>
              </div>

              <Tabs defaultValue="details" className="flex-1">
                <TabsList className="w-full bg-transparent border-b border-white/5 rounded-none h-auto p-0 px-6">
                  {[
                    { value: "details", label: "Détails" },
                    { value: "activite", label: "Activité" },
                    { value: "score", label: "Score" },
                  ].map(({ value, label }) => (
                    <TabsTrigger
                      key={value}
                      value={value}
                      className="text-[10px] font-black uppercase tracking-widest py-3 px-4 rounded-none border-b-2 border-transparent data-[state=active]:border-[#c9a96e] data-[state=active]:text-white text-gray-500 bg-transparent"
                    >
                      {label}
                    </TabsTrigger>
                  ))}
                </TabsList>

                {/* ── DÉTAILS ── */}
                <TabsContent value="details" className="p-6 space-y-4 max-h-[420px] overflow-y-auto">
                  <div className="mb-2">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Statut</label>
                    <Select value={selectedLead.status} onValueChange={handleStatusChangeInDialog}>
                      <SelectTrigger className="w-full mt-1 h-9 font-light glass-card border-border/30">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="glass-card border-border/30">
                        <SelectItem value="nouveau">Nouveau</SelectItem>
                        <SelectItem value="qualifie">Qualifié</SelectItem>
                        <SelectItem value="en_cours">En cours</SelectItem>
                        <SelectItem value="devis_envoye">Devis envoyé</SelectItem>
                        <SelectItem value="a_signer">À signer</SelectItem>
                        <SelectItem value="gagne">Gagné</SelectItem>
                        <SelectItem value="perdu">Perdu</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: "Source", value: sourceLabels[selectedLead.source] || selectedLead.source || "—" },
                      selectedLead.date_of_birth && { label: "Âge", value: (() => { const b = new Date(selectedLead.date_of_birth); const a = new Date(); let age = a.getFullYear() - b.getFullYear(); if (a.getMonth() - b.getMonth() < 0 || (a.getMonth() - b.getMonth() === 0 && a.getDate() < b.getDate())) age--; return `${age} ans`; })() },
                      selectedLead.professional_status && { label: "Statut pro", value: { salarie: "Salarié", independant: "Indépendant", profession_liberale: "Profession libérale", retraite: "Retraité", sans_emploi: "Sans emploi", etudiant: "Étudiant" }[selectedLead.professional_status] || selectedLead.professional_status },
                      selectedLead.marital_status && { label: "Situation", value: ({ celibataire: "Célibataire", marie: "Marié(e)", pacse: "Pacsé(e)", divorce: "Divorcé(e)", veuf: "Veuf/Veuve" } as any)[selectedLead.marital_status] || selectedLead.marital_status },
                      selectedLead.children_count > 0 && { label: "Enfants", value: selectedLead.children_count },
                      selectedLead.annual_revenue && { label: "Revenu annuel", value: `${selectedLead.annual_revenue.toLocaleString("fr-FR")} €` },
                      { label: "Créé le", value: new Date(selectedLead.created_at).toLocaleDateString("fr-FR") },
                    ].filter(Boolean).map(({ label, value }: any) => (
                      <div key={label} className="py-2 border-b border-white/[0.04]">
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{label}</div>
                        <div className="text-[12px] text-white mt-0.5">{value}</div>
                      </div>
                    ))}
                  </div>
                  {selectedLead.notes && (
                    <div className="pt-2">
                      <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Notes</div>
                      <p className="text-[11px] text-gray-300 leading-relaxed">{selectedLead.notes}</p>
                    </div>
                  )}
                </TabsContent>

                {/* ── ACTIVITÉ ── */}
                <TabsContent value="activite" className="p-6">
                  <LeadActivityFeed leadId={selectedLead.id} currentUserId={userId} />
                </TabsContent>

                {/* ── SCORE ── */}
                <TabsContent value="score" className="p-6 space-y-4">
                  {(() => {
                    const s = selectedLead.score ?? 0;
                    const scoreColor = s >= 70 ? "text-green-400" : s >= 40 ? "text-yellow-400" : "text-red-400";
                    const scoreBarColor = s >= 70 ? "bg-green-400" : s >= 40 ? "bg-yellow-400" : "bg-red-400";
                    const statusScore = getScoreByStatus(selectedLead.status);
                    const hasEmail = selectedLead.email ? 15 : 0;
                    const hasPhone = selectedLead.phone ? 10 : 0;
                    const hasRevenue = selectedLead.annual_revenue ? 10 : 0;
                    const hasProfStatus = selectedLead.professional_status ? 10 : 0;
                    const breakdown = [
                      { label: "Avancement pipeline", value: statusScore, max: 85, desc: `Statut : ${statusLabels[selectedLead.status] || selectedLead.status}` },
                      { label: "Email renseigné", value: hasEmail, max: 15, desc: selectedLead.email || "Non renseigné" },
                      { label: "Téléphone renseigné", value: hasPhone, max: 10, desc: selectedLead.phone || "Non renseigné" },
                      { label: "Revenu annuel", value: hasRevenue, max: 10, desc: selectedLead.annual_revenue ? `${selectedLead.annual_revenue.toLocaleString("fr-FR")} €` : "Non renseigné" },
                      { label: "Statut professionnel", value: hasProfStatus, max: 10, desc: selectedLead.professional_status || "Non renseigné" },
                    ];
                    return (
                      <>
                        <div className="flex items-center gap-4">
                          <div className={`text-5xl font-black ${scoreColor}`}>{s}</div>
                          <div>
                            <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Score global</div>
                            <div className="w-32 h-2 bg-white/10 rounded-full mt-2 overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${scoreBarColor}`} style={{ width: `${s}%` }} />
                            </div>
                            <div className="text-[10px] text-gray-600 mt-1">{s >= 70 ? "Lead chaud 🔥" : s >= 40 ? "Lead tiède" : "Lead froid"}</div>
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Détail du score</div>
                          {breakdown.map(({ label, value, max, desc }) => (
                            <div key={label} className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-gray-300">{label}</span>
                                <span className={`text-[11px] font-black ${value > 0 ? "text-[#c9a96e]" : "text-gray-600"}`}>{value}/{max}</span>
                              </div>
                              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                                <div className="h-full bg-[#c9a96e]/60 rounded-full" style={{ width: `${(value / max) * 100}%` }} />
                              </div>
                              <div className="text-[9px] text-gray-600">{desc}</div>
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Lead Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl glass-card border-border/30">
          <DialogHeader>
            <DialogTitle className="font-light">Modifier le lead</DialogTitle>
          </DialogHeader>
          {selectedLead && (
            <LeadForm
              lead={selectedLead}
              onSuccess={() => {
                setEditDialogOpen(false);
                setSelectedLead(null);
                fetchLeads();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="glass-card border-border/30">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-light">Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription className="font-light">
              Êtes-vous sûr de vouloir supprimer ce lead ? Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedLead(null)} className="font-light">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteLead} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-light">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal des informations professionnelles */}
      <ProfessionalInfoModal
        open={showModal}
        onOpenChange={setShowModal}
        userId={userId || undefined}
        isRequired={false}
        onComplete={() => {
          refetchProfessionalInfo();
          setShowModal(false);
        }}
      />
    </div>
  );
};


export default Leads;
