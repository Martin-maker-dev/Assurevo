import { useState, useEffect, useCallback } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, ChevronDown, File, CheckCircle2, Clock, AlertTriangle, CalendarClock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ContractFormSteps from "@/components/contracts/ContractFormSteps";
import EditContractDialog from "@/components/contracts/EditContractDialog";
import LeadSearchBar from "@/components/contracts/LeadSearchBar";
import { toast } from "sonner";
import { useFilteredProfileIds } from "@/hooks/useFilteredProfileIds";
import { getCommissionLawLabel } from "@/lib/constants/commissionLaw";
import { TutorialButton } from "@/components/TutorialButton";
import { useProfessionalInfoCheck } from "@/hooks/useProfessionalInfoCheck";
import { ProfessionalInfoModal } from "@/components/ProfessionalInfoModal";
import { useUserRole } from "@/hooks/useUserRole";
import { PageHeader } from "@/components/PageHeader";

const statusConfig = {
  en_attente_devoir_conseil: { label: "En attente devoir conseil", color: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
  devoir_conseil_genere: { label: "Devoir conseil généré", color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20" },
  devoir_conseil_envoye: { label: "Devoir conseil envoyé", color: "bg-purple-500/10 text-purple-600 border-purple-500/20" },
  devoir_conseil_signe: { label: "Devoir conseil signé", color: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20" },
  bulletin_genere: { label: "Bulletin généré", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  bulletin_envoye: { label: "Bulletin envoyé", color: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
  bulletin_signe: { label: "Bulletin signé", color: "bg-green-500/10 text-green-600 border-green-500/20" },
  resilie: { label: "Résilié", color: "bg-destructive/10 text-destructive border-destructive/20" },
  expire: { label: "Expiré", color: "bg-muted/50 text-muted-foreground border-muted" },
  annule: { label: "Annulé", color: "bg-destructive/10 text-destructive border-destructive/20" },
};

const Contracts = () => {
  const [leadSearchTerm, setLeadSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [companyFilter, setCompanyFilter] = useState<string | null>(null);
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialog, setEditDialog] = useState<{ open: boolean; contract: any } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; contractId: string } | null>(null);
  const [continueWorkflowDialog, setContinueWorkflowDialog] = useState<{ open: boolean; contractId: string } | null>(null);
  const { profileIds } = useFilteredProfileIds();
  const { userId } = useUserRole();
  const { checkAndWarn, showModal, setShowModal, refetch: refetchProfessionalInfo } = useProfessionalInfoCheck();

  const fetchContracts = useCallback(async () => {
    try {
      const user = await getUser();
      if (!user) return;

      let contractsQuery = bff
        .from("contracts")
        .select(`
          *,
          lead:leads(first_name, last_name, email),
          product:insurance_products(
            name,
            category:insurance_categories(name)
          ),
          company:insurance_companies(name)
        `)
        .order("created_at", { ascending: false });

      contractsQuery = contractsQuery.eq("owner_id", user.id);

      const { data: contractsData, error: contractsError } = await contractsQuery;
      if (contractsError) throw contractsError;

      setContracts(contractsData || []);
    } catch (error) {
      console.error("Error fetching contracts:", error);
      toast.error("Erreur lors du chargement des contrats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContracts();

    // Polling automatique plus fréquent (2 secondes) pour voir les changements rapidement
    const pollInterval = setInterval(() => {
      fetchContracts();
    }, 2000);

    return () => {
      clearInterval(pollInterval);
    };
  }, [fetchContracts]);

  const handleDelete = async (contractId: string) => {
    try {
      const { error } = await bff
        .from("contracts")
        .delete()
        .eq("id", contractId);

      if (error) throw error;

      toast.success("Contrat supprimé");
      fetchContracts();
      setDeleteDialog(null);
    } catch (error: any) {
      toast.error("Erreur lors de la suppression");
      console.error(error);
    }
  };

  const handleStatusChange = async (contractId: string, newStatus: string) => {
    try {
      const { error } = await bff
        .from("contracts")
        .update({ status: newStatus })
        .eq("id", contractId);

      if (error) throw error;

      toast.success("Statut mis à jour");
      fetchContracts();
    } catch (error: any) {
      toast.error("Erreur lors de la mise à jour");
      console.error(error);
    }
  };

  const handleToggleCommissionPaid = async (contractId: string, currentPaidStatus: boolean) => {
    try {
      const { error } = await bff
        .from("contracts")
        .update({ commission_paid: !currentPaidStatus })
        .eq("id", contractId);

      if (error) throw error;

      toast.success(!currentPaidStatus ? "Commission marquée comme payée" : "Commission marquée comme non payée");
      fetchContracts();
    } catch (error: any) {
      toast.error("Erreur lors de la mise à jour du statut de paiement");
      console.error(error);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
  };

  const filteredContracts = contracts.filter(contract => {
    const matchesSearch = !leadSearchTerm ||
      `${contract.lead?.first_name} ${contract.lead?.last_name}`.toLowerCase().includes(leadSearchTerm.toLowerCase()) ||
      contract.contract_number?.toLowerCase().includes(leadSearchTerm.toLowerCase()) ||
      contract.product?.name?.toLowerCase().includes(leadSearchTerm.toLowerCase());
    const matchesStatus = !statusFilter || contract.status === statusFilter;
    const matchesCompany = !companyFilter || contract.company?.name === companyFilter;

    return matchesSearch && matchesStatus && matchesCompany;
  });

  const companies = [...new Set(contracts.map(c => c.company?.name).filter(Boolean))];

  return (
    <div className="min-h-screen bg-background p-6 md:p-8 space-y-6 animate-fade-in">
      {/* Header */}
      <PageHeader title="Contrats & Souscriptions" subtitle="Suivez vos performances et objectifs" />

      <div className="flex justify-end gap-2">
        <TutorialButton
          videoUrl="https://www.tella.tv/video/tutoriel-creation-dun-contrat-a6k4"
          title="Tutoriel - Création d'un Contrat"
          description="Apprenez à créer et gérer vos contrats d'assurance"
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
          Nouveau contrat
        </Button>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto glass-card border-border/30">
            <DialogHeader>
              <DialogTitle className="font-light text-xl">Nouveau contrat</DialogTitle>
              <DialogDescription className="font-light">
                Créez un nouveau contrat et démarrez le processus de souscription
              </DialogDescription>
            </DialogHeader>
            <ContractFormSteps
              onSuccess={() => {
                setDialogOpen(false);
                fetchContracts();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card className="glass-card border-border/30 overflow-hidden relative group hover:border-primary/20 transition-all duration-300">
          <div className="absolute inset-0 bg-gradient-card opacity-30 group-hover:opacity-50 transition-opacity duration-500" />
          <CardHeader className="pb-3 relative">
            <CardTitle className="text-xs font-light uppercase tracking-wider text-muted-foreground/80">Total Contrats</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-xl font-light tracking-tight">{contracts.length}</div>
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 overflow-hidden relative group hover:border-success/20 transition-all duration-300">
          <div className="absolute inset-0 bg-gradient-card opacity-30 group-hover:opacity-50 transition-opacity duration-500" />
          <CardHeader className="pb-3 relative">
            <CardTitle className="text-xs font-light uppercase tracking-wider text-muted-foreground/80">Contrats actifs</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-xl font-light tracking-tight bg-gradient-success bg-clip-text text-transparent">
              {contracts.filter(c => c.status === 'bulletin_signe').length}
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-border/30 overflow-hidden relative group hover:border-success/20 transition-all duration-300">
          <div className="absolute inset-0 bg-gradient-card opacity-30 group-hover:opacity-50 transition-opacity duration-500" />
          <CardHeader className="pb-3 relative">
            <CardTitle className="text-xs font-light uppercase tracking-wider text-muted-foreground/80">Volume Total</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 relative">
            <div className="text-xl font-light tracking-tight bg-gradient-success bg-clip-text text-transparent">
              {formatCurrency(contracts.reduce((sum, c) => sum + (parseFloat(c.premium_amount) || 0), 0))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Renewal Alerts */}
      {(() => {
        const today = new Date();
        const in30days = new Date(today);
        in30days.setDate(today.getDate() + 30);
        const expiring = contracts.filter(c => {
          if (!c.end_date) return false;
          const d = new Date(c.end_date);
          return d >= today && d <= in30days && c.status !== 'resilie' && c.status !== 'annule';
        });
        const expired = contracts.filter(c => {
          if (!c.end_date) return false;
          return new Date(c.end_date) < today && c.status !== 'resilie' && c.status !== 'annule' && c.status !== 'expire';
        });
        if (expiring.length === 0 && expired.length === 0) return null;
        return (
          <div className="space-y-2">
            {expired.length > 0 && (
              <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="text-[11px] font-black text-red-400 uppercase tracking-widest mb-1">
                    {expired.length} contrat{expired.length > 1 ? "s" : ""} expiré{expired.length > 1 ? "s" : ""}
                  </div>
                  <div className="space-y-1">
                    {expired.slice(0, 3).map(c => (
                      <div key={c.id} className="text-[10px] text-red-300">
                        {c.lead?.first_name} {c.lead?.last_name} — {c.product?.name || c.contract_number} · Expiré le {new Date(c.end_date).toLocaleDateString("fr-FR")}
                      </div>
                    ))}
                    {expired.length > 3 && <div className="text-[10px] text-red-400">+{expired.length - 3} autre{expired.length - 3 > 1 ? "s" : ""}…</div>}
                  </div>
                </div>
              </div>
            )}
            {expiring.length > 0 && (
              <div className="flex items-start gap-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
                <CalendarClock className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="text-[11px] font-black text-yellow-400 uppercase tracking-widest mb-1">
                    {expiring.length} contrat{expiring.length > 1 ? "s" : ""} expirant dans 30 jours
                  </div>
                  <div className="space-y-1">
                    {expiring.slice(0, 3).map(c => {
                      const days = Math.ceil((new Date(c.end_date).getTime() - today.getTime()) / 86400000);
                      return (
                        <div key={c.id} className="text-[10px] text-yellow-300">
                          {c.lead?.first_name} {c.lead?.last_name} — {c.product?.name || c.contract_number} · Dans {days} jour{days > 1 ? "s" : ""}
                        </div>
                      );
                    })}
                    {expiring.length > 3 && <div className="text-[10px] text-yellow-400">+{expiring.length - 3} autre{expiring.length - 3 > 1 ? "s" : ""}…</div>}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Filters */}
      <div className="space-y-3">
        <LeadSearchBar
          value={leadSearchTerm}
          onChange={setLeadSearchTerm}
        />

        {/* Filtre par statut */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground font-light uppercase tracking-wider">Statut:</span>
          <Badge
            variant={statusFilter === null ? "default" : "outline"}
            className={`cursor-pointer h-7 px-3 text-xs font-light border transition-all duration-300 ${statusFilter === null
              ? 'bg-gradient-primary shadow-glow'
              : 'glass-card border-border/30 hover:border-primary/30'
              }`}
            onClick={() => setStatusFilter(null)}
          >
            Tous ({contracts.length})
          </Badge>
          {Object.entries(statusConfig).map(([status, config]) => {
            const count = contracts.filter(c => c.status === status).length;
            if (count === 0) return null;

            return (
              <Badge
                key={status}
                variant={statusFilter === status ? "default" : "outline"}
                className={`cursor-pointer h-7 px-3 text-xs font-light border transition-all duration-300 ${statusFilter === status
                  ? 'bg-gradient-primary shadow-glow'
                  : 'glass-card border-border/30 hover:border-primary/30'
                  }`}
                onClick={() => setStatusFilter(status)}
              >
                {config.label} ({count})
              </Badge>
            );
          })}
        </div>

        {/* Filtre par compagnie */}
        {companies.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground font-light uppercase tracking-wider">Compagnie:</span>
            <Badge
              variant={companyFilter === null ? "default" : "outline"}
              className={`cursor-pointer h-7 px-3 text-xs font-light border transition-all duration-300 ${companyFilter === null
                ? 'bg-gradient-primary shadow-glow'
                : 'glass-card border-border/30 hover:border-primary/30'
                }`}
              onClick={() => setCompanyFilter(null)}
            >
              Toutes
            </Badge>
            {companies.map((company) => {
              const count = contracts.filter(c => c.company?.name === company).length;
              return (
                <Badge
                  key={company}
                  variant={companyFilter === company ? "default" : "outline"}
                  className={`cursor-pointer h-7 px-3 text-xs font-light border transition-all duration-300 ${companyFilter === company
                    ? 'bg-gradient-primary shadow-glow'
                    : 'glass-card border-border/30 hover:border-primary/30'
                    }`}
                  onClick={() => setCompanyFilter(company)}
                >
                  {company} ({count})
                </Badge>
              );
            })}
          </div>
        )}
      </div>

      {/* Contracts List */}
      {loading ? (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground font-light">Chargement...</p>
        </div>
      ) : filteredContracts.length === 0 ? (
        <Card className="glass-card border-border/30">
          <CardContent className="text-center py-12">
            <File className="w-10 h-10 mx-auto text-muted-foreground/40 mb-4" />
            <p className="text-sm text-muted-foreground/60 font-light">
              {leadSearchTerm ? "Aucun contrat trouvé" : "Aucun contrat pour le moment"}
            </p>
            {!leadSearchTerm && (
              <Button className="mt-4 h-9 font-light" onClick={() => {
                if (checkAndWarn()) {
                  setDialogOpen(true);
                }
              }}>
                Créer mon premier contrat
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredContracts.map((contract, index) => {
            return (
              <Card
                key={contract.id}
                className="glass-card border-border/30 hover:border-primary/20 transition-all duration-300 group overflow-hidden relative animate-fade-in"
                style={{ animationDelay: `${index * 30}ms` }}
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="absolute inset-0 bg-gradient-card opacity-30 group-hover:opacity-50 transition-opacity duration-500" />
                <CardContent className="p-5 relative">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-3 flex-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="text-sm font-medium">
                          #{contract.contract_number}
                        </h3>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`h-7 gap-1 px-2.5 text-xs font-light border transition-all duration-200 ${statusConfig[contract.status as keyof typeof statusConfig]?.color || "bg-muted border-muted"}`}
                            >
                              {statusConfig[contract.status as keyof typeof statusConfig]?.label || contract.status}
                              <ChevronDown className="w-3 h-3" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="glass-card border-border/30">
                            {Object.entries(statusConfig).map(([status, config]) => (
                              <DropdownMenuItem
                                key={status}
                                onClick={() => handleStatusChange(contract.id, status)}
                                className="cursor-pointer text-xs font-light"
                              >
                                {config.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                        <div className="space-y-1">
                          <p className="text-muted-foreground/60 font-light uppercase tracking-wider">Client</p>
                          <p className="font-light">
                            {contract.lead?.first_name} {contract.lead?.last_name}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-muted-foreground/60 font-light uppercase tracking-wider">Compagnie</p>
                          <p className="font-light">{contract.company?.name || "N/A"}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-muted-foreground/60 font-light uppercase tracking-wider">Produit</p>
                          <p className="font-light">{contract.product?.name || "N/A"}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-muted-foreground/60 font-light uppercase tracking-wider">Catégorie</p>
                          <p className="font-light">{contract.product?.category?.name || "N/A"}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-muted-foreground/60 font-light uppercase tracking-wider">Prime</p>
                          <p className="font-medium text-primary">{formatCurrency(parseFloat(contract.premium_amount))}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {contract.commission_amount && (
                          <Badge variant="outline" className="bg-success/10 text-success border-success/20 h-6 px-2.5 text-xs font-light">
                            Commission: {formatCurrency(parseFloat(contract.commission_amount))}
                          </Badge>
                        )}
                        {contract.commission_law_code && (
                          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 h-6 px-2.5 text-xs font-light">
                            {getCommissionLawLabel(contract.commission_law_code, true)}
                          </Badge>
                        )}
                        {contract.commission_amount && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleCommissionPaid(contract.id, contract.commission_paid)}
                            className={`h-6 gap-1.5 px-2.5 text-xs font-light border transition-all duration-200 ${contract.commission_paid
                              ? 'bg-green-500/10 text-green-600 border-green-500/20 hover:bg-green-500/20'
                              : 'bg-orange-500/10 text-orange-600 border-orange-500/20 hover:bg-orange-500/20'
                              }`}
                          >
                            {contract.commission_paid ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                Payée
                              </>
                            ) : (
                              <>
                                <Clock className="w-3 h-3" />
                                Non payée
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="glass-card border-border/30">
                          <DropdownMenuItem onClick={() => setContinueWorkflowDialog({ open: true, contractId: contract.id })}>
                            <File className="w-4 h-4 mr-2" />
                            Continuer le processus
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditDialog({ open: true, contract })}>
                            <Pencil className="w-4 h-4 mr-2" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setDeleteDialog({ open: true, contractId: contract.id })}
                            className="text-destructive"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Dialog */}
      {editDialog && (
        <EditContractDialog
          contract={editDialog.contract}
          open={editDialog.open}
          onOpenChange={(open) => !open && setEditDialog(null)}
          onSuccess={() => {
            setEditDialog(null);
            fetchContracts();
          }}
        />
      )}

      {/* Continue Workflow Dialog */}
      {continueWorkflowDialog && (
        <Dialog open={continueWorkflowDialog.open} onOpenChange={(open) => !open && setContinueWorkflowDialog(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto glass-card border-border/30">
            <DialogHeader>
              <DialogTitle className="font-light text-xl">Continuer le processus</DialogTitle>
              <DialogDescription className="font-light">
                Reprenez le processus de souscription à l'étape actuelle
              </DialogDescription>
            </DialogHeader>
            <ContractFormSteps
              contractId={continueWorkflowDialog.contractId}
              onSuccess={() => {
                setContinueWorkflowDialog(null);
                fetchContracts();
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Dialog */}
      {deleteDialog && (
        <AlertDialog open={deleteDialog.open} onOpenChange={(open) => !open && setDeleteDialog(null)}>
          <AlertDialogContent className="glass-card border-border/30">
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
              <AlertDialogDescription>
                Êtes-vous sûr de vouloir supprimer ce contrat ? Cette action est irréversible.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={() => handleDelete(deleteDialog.contractId)} className="bg-destructive">
                Supprimer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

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

export default Contracts;
