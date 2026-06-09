import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { getUser, resetPasswordForEmail } from "@/lib/auth";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";
import { apiPost } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Plus, MoreVertical, Mail, ShieldOff, RefreshCw, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { UserDetailPanel } from "@/components/users/UserDetailPanel";
import { PageHeader } from "@/components/PageHeader";
import { extractFunctionErrorPayload, getCreateTeamMemberErrorToast } from "@/lib/createTeamMemberErrors";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";
import { normalizeUserRoleFromDb } from "@/lib/userRoleDisplay";

type UserRoleType = "cabinet" | "manager" | "mandataire" | "prospecteur";

interface User {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  status: string;
  last_active_at: string | null;
  created_at: string;
  role?: UserRoleType;
}

type RoleFilter = "all" | UserRoleType;

const ROLE_LABELS: Record<string, { text: string; color: string }> = {
  cabinet: { text: "Cabinet", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  manager: { text: "Manager", color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  mandataire: { text: "Mandataire", color: "bg-green-500/20 text-green-400 border-green-500/30" },
  prospecteur: { text: "Prospecteur", color: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
};

const STATUS_LABELS: Record<string, { text: string; color: string }> = {
  active: { text: "Actif", color: "bg-green-500/20 text-green-400 border-green-500/30" },
  invited: { text: "Invité", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  suspended: { text: "Suspendu", color: "bg-red-500/20 text-red-400 border-red-500/30" },
  disabled: { text: "Désactivé", color: "bg-gray-500/20 text-gray-400 border-gray-500/30" },
};

const UsersManagement = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [disableDialogOpen, setDisableDialogOpen] = useState(false);
  const [actionUser, setActionUser] = useState<User | null>(null);
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");

  // Form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<"manager" | "mandataire" | "prospecteur">("mandataire");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const user = await getUser();
      if (!user) return;

      // Find current user's profile
      const { data: profile } = await bff
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!profile) return;

      // Find cabinet via profile_memberships, fallback to cabinets table for owner
      let cabinetId: string | null = null;

      const { data: membership } = await bff
        .from("profile_memberships")
        .select("cabinet_id")
        .eq("profile_id", profile.id)
        .maybeSingle();

      cabinetId = membership?.cabinet_id || null;

      if (!cabinetId) {
        // Fallback: find any cabinet and auto-create membership for cabinet-role user
        const { data: anyCabinet } = await bff
          .from("cabinets")
          .select("id")
          .limit(1)
          .maybeSingle();

        if (anyCabinet?.id) {
          cabinetId = anyCabinet.id;
          // Auto-create missing profile_membership
          await bff
            .from("profile_memberships")
            .insert({ profile_id: profile.id, cabinet_id: cabinetId } as any);
        }
      }

      if (!cabinetId) return;

      const { data: memberships } = await bff
        .from("profile_memberships")
        .select("profile_id")
        .eq("cabinet_id", cabinetId);

      if (!memberships) return;

      const profileIds = memberships.map((m) => m.profile_id);
      if (profileIds.length === 0) { setUsers([]); return; }

      const { data: profiles } = await bff
        .from("profiles")
        .select("id, user_id, first_name, last_name, email, status, last_active_at, created_at")
        .in("id", profileIds)
        .order("created_at", { ascending: false });

      if (profiles) {
        const { data: userRoles } = await bff
          .from("user_roles")
          .select("user_id, role")
          .in("user_id", profiles.map((p) => p.user_id).filter(Boolean));

        const rolesMap = new Map(userRoles?.map((r) => [r.user_id, r.role]) || []);

        const usersWithRoles = profiles.map((p) => ({
          ...p,
          first_name: p.first_name || '',
          last_name: p.last_name || '',
          email: p.email || '',
          status: (p as any).status || 'active',
          last_active_at: (p as any).last_active_at || null,
          role: normalizeUserRoleFromDb(rolesMap.get(p.user_id)) as UserRoleType,
        }));

        setUsers(usersWithRoles);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Erreur lors du chargement des utilisateurs");
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async () => {
    if (!firstName || !lastName || !email) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }

    setSaving(true);
    try {
      const user = await getUser();
      if (!user) return;

      // Find current user's profile
      const { data: profile } = await bff
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!profile) { toast.error("Profil non trouvé"); return; }

      // Find cabinet via profile_memberships, fallback to cabinets table
      let cabinetId: string | null = null;

      const { data: membership } = await bff
        .from("profile_memberships")
        .select("cabinet_id")
        .eq("profile_id", profile.id)
        .maybeSingle();

      cabinetId = membership?.cabinet_id || null;

      if (!cabinetId) {
        const { data: anyCabinet } = await bff
          .from("cabinets")
          .select("id")
          .limit(1)
          .maybeSingle();

        if (anyCabinet?.id) {
          cabinetId = anyCabinet.id;
          await bff
            .from("profile_memberships")
            .insert({ profile_id: profile.id, cabinet_id: cabinetId } as any);
        }
      }

      if (!cabinetId) { toast.error("Cabinet non trouvé. Veuillez d'abord créer un cabinet dans les paramètres."); return; }

      const data = await apiPost<{ success: boolean; emailSent?: boolean; warning?: string }>("/users/create-team-member", {
        email,
        firstName,
        lastName,
        role: newRole,
        cabinetId,
        redirectTo: `${getAuthRedirectBaseUrl()}/reset-password`,
      });

      if (data.success) {
        if (data.emailSent === false) {
          toast.warning("Utilisateur cree, mais email non envoye", {
            description: data.warning || "Verifiez la configuration email Supabase.",
          });
        } else if (newRole === "manager") {
          toast.success("Invitation manager envoyee avec succes");
        } else {
          toast.success("Utilisateur cree et invite avec succes");
        }
        setAddDialogOpen(false);
        setFirstName(""); setLastName(""); setEmail(""); setNewRole("mandataire");
        fetchUsers();
      } else {
        throw new Error(data.error || "Erreur lors de la création");
      }
    } catch (error: any) {
      const payload = await extractFunctionErrorPayload(error);
      const toastError = getCreateTeamMemberErrorToast(payload, "Erreur lors de l'ajout de l'utilisateur");
      toast.error(toastError.title, toastError.description ? { description: toastError.description } : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (targetUser: User, status: string) => {
    setSaving(true);
    try {
      const { error } = await bff
        .from("profiles")
        .update({ status } as any)
        .eq("id", targetUser.id);
      if (error) throw error;
      toast.success(`Statut mis à jour : ${STATUS_LABELS[status]?.text || status}`);
      fetchUsers();
    } catch {
      toast.error("Erreur lors de la mise à jour du statut");
    } finally {
      setSaving(false);
      setDisableDialogOpen(false);
      setActionUser(null);
    }
  };

  const handleResetPassword = async (targetUser: User) => {
    try {
      const error = await resetPasswordForEmail(targetUser.email, `${getAuthRedirectBaseUrl()}/reset-password`).then(() => null).catch(e => e);
      if (error) throw error;
      toast.success(`Email de réinitialisation envoyé à ${targetUser.email}`);
    } catch {
      toast.error("Erreur lors de l'envoi de l'email de réinitialisation");
    }
  };

  const filteredUsers = roleFilter === "all"
    ? users
    : users.filter((u) => u.role === roleFilter);

  const roleCounts = {
    all: users.length,
    cabinet: users.filter(u => u.role === "cabinet").length,
    manager: users.filter(u => u.role === "manager").length,
    mandataire: users.filter(u => u.role === "mandataire").length,
    prospecteur: users.filter(u => u.role === "prospecteur").length,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] p-8">
        <div className="max-w-7xl mx-auto space-y-4">
          <Skeleton className="h-12 w-64 bg-white/5" />
          <Skeleton className="h-96 w-full bg-white/5" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <PageHeader title="Gestion des utilisateurs" subtitle="Membres • Rôles • Accès" />

        <div className="flex justify-end">
          <Button
            onClick={() => setAddDialogOpen(true)}
            className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-[10px] font-black gap-2 h-9"
          >
            <Plus className="w-3.5 h-3.5" />
            Inviter un collaborateur
          </Button>
        </div>

        {/* Role filter tabs */}
        <Tabs value={roleFilter} onValueChange={(v) => setRoleFilter(v as RoleFilter)}>
          <TabsList className="bg-zinc-900 border border-white/5 p-1 rounded-2xl h-auto">
            {([
              { value: "all", label: "Tous" },
              { value: "cabinet", label: "Cabinet" },
              { value: "manager", label: "Manager" },
              { value: "mandataire", label: "Mandataire" },
              { value: "prospecteur", label: "Prospecteur" },
            ] as const).map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl data-[state=active]:bg-white/5 data-[state=active]:text-white text-gray-500 gap-2"
              >
                {label}
                <span className="text-[9px] opacity-60">({roleCounts[value]})</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Table */}
        <div className="glass-card rounded-3xl border-white/5 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Nom</TableHead>
                <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Email</TableHead>
                <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Rôle</TableHead>
                <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Statut</TableHead>
                <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Dernière activité</TableHead>
                <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Ajouté le</TableHead>
                <TableHead className="text-right text-[9px] font-black text-gray-500 uppercase tracking-widest">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-gray-600 text-xs">
                    Aucun utilisateur dans cette catégorie
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => {
                  const roleBadge = ROLE_LABELS[user.role || ''] || { text: "Inconnu", color: "bg-gray-500/20 text-gray-400 border-gray-500/30" };
                  const statusBadge = STATUS_LABELS[user.status] || STATUS_LABELS.active;
                  return (
                    <TableRow
                      key={user.id}
                      className="border-white/[0.04] hover:bg-white/[0.02] cursor-pointer transition-colors"
                      onClick={() => setDetailUser(user)}
                    >
                      <TableCell className="font-black text-white text-[11px]">
                        {user.first_name} {user.last_name}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-[10px] text-gray-400">
                          <Mail className="h-3 w-3" />
                          {user.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${roleBadge.color}`}>
                          {roleBadge.text}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${statusBadge.color}`}>
                          {statusBadge.text}
                        </span>
                      </TableCell>
                      <TableCell className="text-[10px] text-gray-500">
                        {user.last_active_at
                          ? new Date(user.last_active_at).toLocaleDateString("fr-FR")
                          : "—"}
                      </TableCell>
                      <TableCell className="text-[10px] text-gray-500">
                        {new Date(user.created_at).toLocaleDateString("fr-FR")}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        {user.role !== "cabinet" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-500 hover:text-white">
                                <MoreVertical className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-[#1a1a1a] border-white/10 text-white min-w-[180px]">
                              <DropdownMenuItem
                                className="text-[11px] gap-2 cursor-pointer hover:bg-white/5"
                                onClick={() => handleResetPassword(user)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Réinitialiser le MDP
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="bg-white/10" />
                              {user.status === 'active' || user.status === 'invited' ? (
                                <DropdownMenuItem
                                  className="text-[11px] gap-2 cursor-pointer text-yellow-400 hover:bg-yellow-500/10"
                                  onClick={() => handleUpdateStatus(user, 'suspended')}
                                >
                                  <ShieldOff className="h-3.5 w-3.5" />
                                  Suspendre l'accès
                                </DropdownMenuItem>
                              ) : user.status === 'suspended' ? (
                                <DropdownMenuItem
                                  className="text-[11px] gap-2 cursor-pointer text-green-400 hover:bg-green-500/10"
                                  onClick={() => handleUpdateStatus(user, 'active')}
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Réactiver
                                </DropdownMenuItem>
                              ) : null}
                              {user.status !== 'disabled' ? (
                                <DropdownMenuItem
                                  className="text-[11px] gap-2 cursor-pointer text-red-400 hover:bg-red-500/10"
                                  onClick={() => { setActionUser(user); setDisableDialogOpen(true); }}
                                >
                                  <UserX className="h-3.5 w-3.5" />
                                  Désactiver
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  className="text-[11px] gap-2 cursor-pointer text-green-400 hover:bg-green-500/10"
                                  onClick={() => handleUpdateStatus(user, 'active')}
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Réactiver
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Add User Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="bg-[#111] border border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase tracking-widest">Inviter un collaborateur</DialogTitle>
            <DialogDescription className="text-[10px] text-gray-500">
              Un email d'invitation sera envoyé. L'utilisateur pourra définir son mot de passe.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Prénom *</Label>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jean" className="bg-white/5 border-white/10 text-white h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nom *</Label>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Dupont" className="bg-white/5 border-white/10 text-white h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Email *</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jean.dupont@example.com" className="bg-white/5 border-white/10 text-white h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Rôle *</Label>
              <Select value={newRole} onValueChange={(v: any) => setNewRole(v)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1a] border-white/10">
                  <SelectItem value="mandataire" className="text-xs text-white">Mandataire</SelectItem>
                  <SelectItem value="manager" className="text-xs text-white">Manager</SelectItem>
                  <SelectItem value="prospecteur" className="text-xs text-white">Prospecteur</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)} className="border-white/10 text-gray-400 hover:text-white text-xs">
              Annuler
            </Button>
            <Button onClick={handleAddUser} disabled={saving} className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-xs font-black">
              {saving ? "Envoi..." : "Créer et inviter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Disable confirmation dialog */}
      <AlertDialog open={disableDialogOpen} onOpenChange={setDisableDialogOpen}>
        <AlertDialogContent className="bg-[#111] border border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Désactiver l'utilisateur</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400 text-xs">
              Êtes-vous sûr de vouloir désactiver {actionUser?.first_name} {actionUser?.last_name} ?
              L'utilisateur ne pourra plus se connecter mais ses données seront conservées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/10 text-gray-400 hover:text-white bg-transparent">Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => actionUser && handleUpdateStatus(actionUser, 'disabled')}
              disabled={saving}
              className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
            >
              {saving ? "..." : "Désactiver"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* User Detail Panel */}
      <UserDetailPanel
        user={detailUser}
        onClose={() => setDetailUser(null)}
        onRefresh={fetchUsers}
      />
    </div>
  );
};

export default UsersManagement;
