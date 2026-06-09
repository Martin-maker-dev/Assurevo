import { useCallback, useEffect, useMemo, useState } from "react";
import { bff } from "@/lib/bff/client";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Building2, Eye, Pencil, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { getUser, getUserWithError } from "@/lib/auth";
import { apiPost } from "@/lib/apiClient";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  extractFunctionErrorPayload,
  getCreateTeamMemberErrorToast,
} from "@/lib/createTeamMemberErrors";
import { normalizeUserRoleFromDb, type AppRole } from "@/lib/userRoleDisplay";
type EditableRole = "manager" | "mandataire" | "prospecteur";
type AdminTab = "teams" | "organization";

type TeamRow = {
  id: string;
  name: string;
  manager_id: string | null;
  cabinet_id: string;
  created_at: string;
};

type TeamView = {
  id: string;
  name: string;
  managerId: string | null;
  managerName: string;
  membersCount: number;
  createdAt: string;
};

type ManagerOption = {
  profileId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
};

type OrganizationUser = {
  profileId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  role: AppRole;
  teamId: string | null;
  teamName: string;
  createdAt: string;
};

const ROLE_LABELS: Record<AppRole, string> = {
  cabinet: "Cabinet",
  manager: "Manager",
  mandataire: "Mandataire",
  prospecteur: "Prospecteur",
};

const ROLE_BADGE_CLASS: Record<AppRole, string> = {
  cabinet: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  manager: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  mandataire: "bg-green-500/20 text-green-400 border-green-500/30",
  prospecteur: "bg-purple-500/20 text-purple-400 border-purple-500/30",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Actif",
  invited: "Invite",
  suspended: "Suspendu",
  disabled: "Desactive",
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("fr-FR");
};

const isEditableRole = (role: string): role is EditableRole =>
  role === "manager" || role === "mandataire" || role === "prospecteur";

const sortByDisplayName = <T extends { firstName: string; lastName: string }>(rows: T[]) =>
  [...rows].sort((a, b) =>
    `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, "fr-FR")
  );

export default function TeamsManagement() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<AdminTab>(
    searchParams.get("tab") === "organization" ? "organization" : "teams"
  );

  const [cabinetId, setCabinetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [teams, setTeams] = useState<TeamView[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [orgUsers, setOrgUsers] = useState<OrganizationUser[]>([]);

  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [editTeamOpen, setEditTeamOpen] = useState(false);
  const [deleteTeamOpen, setDeleteTeamOpen] = useState(false);
  const [inviteUserOpen, setInviteUserOpen] = useState(false);

  const [savingTeam, setSavingTeam] = useState(false);
  const [savingInvite, setSavingInvite] = useState(false);
  const [savingRoleProfileId, setSavingRoleProfileId] = useState<string | null>(null);
  const [savingTeamProfileId, setSavingTeamProfileId] = useState<string | null>(null);

  const [teamDetailsOpen, setTeamDetailsOpen] = useState(false);
  const [teamDetailsTeam, setTeamDetailsTeam] = useState<TeamView | null>(null);
  const [teamDetailMembers, setTeamDetailMembers] = useState<
    Array<{ profileId: string; name: string; email: string; roleLabel: string; isTeamManager: boolean }>
  >([]);
  const [loadingTeamDetails, setLoadingTeamDetails] = useState(false);

  const [teamName, setTeamName] = useState("");
  const [teamManagerId, setTeamManagerId] = useState("");
  const [editingTeam, setEditingTeam] = useState<TeamView | null>(null);
  const [deletingTeam, setDeletingTeam] = useState<TeamView | null>(null);

  const [inviteFirstName, setInviteFirstName] = useState("");
  const [inviteLastName, setInviteLastName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<EditableRole>("mandataire");
  const [inviteTeamId, setInviteTeamId] = useState<string>("none");

  const switchTab = useCallback(
    (tab: AdminTab) => {
      setActiveTab(tab);
      const nextParams = new URLSearchParams(searchParams);
      if (tab === "organization") {
        nextParams.set("tab", "organization");
      } else {
        nextParams.delete("tab");
      }
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const resolveCabinetContext = useCallback(async (): Promise<string | null> => {
    const { data: { user }, error: authError } = await getUserWithError();

    if (authError || !user) {
      toast.error("Session invalide");
      return null;
    }

    const { data: profile, error: profileError } = await bff
      .from("profiles")
      .select("id, cabinet_id")
      .eq("user_id", user.id)
      .single();

    if (profileError || !profile?.id) {
      toast.error("Profil introuvable");
      return null;
    }

    const { data: memberships, error: membershipsError } = await bff
      .from("profile_memberships")
      .select("cabinet_id")
      .eq("profile_id", profile.id)
      .limit(10);

    if (membershipsError) {
      console.warn("Could not load profile memberships:", membershipsError);
    }

    const cabinetFromMembership =
      (memberships || []).find((m: any) => !!m.cabinet_id)?.cabinet_id || null;
    if (cabinetFromMembership) {
      return cabinetFromMembership as string;
    }

    const profileCabinetId = (profile as any).cabinet_id as string | null;
    if (profileCabinetId) {
      // Self-heal for legacy profiles missing a membership row.
      const { error: backfillError } = await bff
        .from("profile_memberships")
        .insert({ profile_id: profile.id, cabinet_id: profileCabinetId } as any);

      if (backfillError) {
        console.warn("Could not backfill profile_membership:", backfillError);
      }

      return profileCabinetId;
    }

    // Legacy fallback: recover cabinet from cabinets table then backfill membership.
    const { data: anyCabinet, error: anyCabinetError } = await bff
      .from("cabinets")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (anyCabinetError) {
      console.warn("Could not load fallback cabinet:", anyCabinetError);
    }

    if (anyCabinet?.id) {
      const { error: fallbackBackfillError } = await bff
        .from("profile_memberships")
        .insert({ profile_id: profile.id, cabinet_id: anyCabinet.id } as any);

      if (fallbackBackfillError) {
        console.warn("Could not backfill fallback profile_membership:", fallbackBackfillError);
      }

      return anyCabinet.id as string;
    }

    toast.error("Cabinet introuvable");
    return null;
  }, []);

  const loadManagers = useCallback(async (targetCabinetId: string): Promise<ManagerOption[]> => {
    const { data: memberships, error: membershipsError } = await bff
      .from("profile_memberships")
      .select("profile_id")
      .eq("cabinet_id", targetCabinetId);

    if (membershipsError) throw membershipsError;

    const profileIds = Array.from(
      new Set((memberships || []).map((m: any) => m.profile_id).filter(Boolean))
    ) as string[];

    if (profileIds.length === 0) {
      setManagers([]);
      return [];
    }

    const { data: profiles, error: profilesError } = await bff
      .from("profiles")
      .select("id, user_id, first_name, last_name, email")
      .in("id", profileIds);

    if (profilesError) throw profilesError;

    const userIds = (profiles || [])
      .map((p: any) => p.user_id)
      .filter(Boolean) as string[];

    if (userIds.length === 0) {
      setManagers([]);
      return [];
    }

    const { data: roles, error: rolesError } = await bff
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", userIds)
      .eq("role", "manager");

    if (rolesError) throw rolesError;

    const managerUserIds = new Set((roles || []).map((r: any) => r.user_id));
    const nextManagers = sortByDisplayName(
      (profiles || [])
        .filter((p: any) => managerUserIds.has(p.user_id))
        .map((p: any) => ({
          profileId: p.id as string,
          userId: p.user_id as string,
          firstName: (p.first_name || "") as string,
          lastName: (p.last_name || "") as string,
          email: (p.email || "") as string,
        }))
    );

    setManagers(nextManagers);
    return nextManagers;
  }, []);

  const loadTeams = useCallback(
    async (targetCabinetId: string, managerList: ManagerOption[]): Promise<TeamView[]> => {
      const { data: teamRows, error: teamsError } = await bff
        .from("teams")
        .select("id, name, manager_id, cabinet_id, created_at")
        .eq("cabinet_id", targetCabinetId)
        .order("created_at", { ascending: false });

      if (teamsError) throw teamsError;

      const typedRows = (teamRows || []) as TeamRow[];
      const teamIds = typedRows.map((t) => t.id);
      const countsByTeamId = new Map<string, number>();

      if (teamIds.length > 0) {
        const { data: memberships, error: membershipsError } = await bff
          .from("profile_memberships")
          .select("team_id")
          .eq("cabinet_id", targetCabinetId)
          .in("team_id", teamIds);

        if (membershipsError) throw membershipsError;

        (memberships || []).forEach((m: any) => {
          if (!m.team_id) return;
          countsByTeamId.set(m.team_id, (countsByTeamId.get(m.team_id) || 0) + 1);
        });
      }

      const managerByProfileId = new Map(
        managerList.map((m) => [
          m.profileId,
          `${m.firstName} ${m.lastName}`.trim() || m.email || "Manager",
        ])
      );

      const nextTeams = typedRows.map((team) => ({
        id: team.id,
        name: team.name,
        managerId: team.manager_id,
        managerName: team.manager_id
          ? managerByProfileId.get(team.manager_id) || "Manager introuvable"
          : "Non assigne",
        membersCount: countsByTeamId.get(team.id) || 0,
        createdAt: team.created_at,
      }));

      setTeams(nextTeams);
      return nextTeams;
    },
    []
  );

  const loadOrganizationUsers = useCallback(
    async (targetCabinetId: string, teamList: TeamView[]): Promise<OrganizationUser[]> => {
      const { data: memberships, error: membershipsError } = await bff
        .from("profile_memberships")
        .select("profile_id, team_id")
        .eq("cabinet_id", targetCabinetId);

      if (membershipsError) throw membershipsError;

      const profileIds = Array.from(
        new Set((memberships || []).map((m: any) => m.profile_id).filter(Boolean))
      ) as string[];

      if (profileIds.length === 0) {
        setOrgUsers([]);
        return [];
      }

      const { data: profiles, error: profilesError } = await bff
        .from("profiles")
        .select("id, user_id, first_name, last_name, email, status, created_at")
        .in("id", profileIds);

      if (profilesError) throw profilesError;

      const userIds = (profiles || [])
        .map((p: any) => p.user_id)
        .filter(Boolean) as string[];

      if (userIds.length === 0) {
        setOrgUsers([]);
        return [];
      }

      const { data: roles, error: rolesError } = await bff
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds);

      if (rolesError) throw rolesError;

      const roleByUserId = new Map((roles || []).map((r: any) => [r.user_id, r.role]));
      const teamById = new Map(teamList.map((t) => [t.id, t.name]));
      // Prefer any non-null team_id when duplicate membership rows exist for the same profile+cabinet.
      const membershipByProfileId = new Map<string, string | null>();
      for (const m of memberships || []) {
        const profileId = m.profile_id as string;
        const tid = (m.team_id as string | null) ?? null;
        if (!membershipByProfileId.has(profileId)) {
          membershipByProfileId.set(profileId, tid);
        } else if (tid) {
          membershipByProfileId.set(profileId, tid);
        }
      }

      const nextUsers = (profiles || [])
        .map((profile: any) => {
          const role = normalizeUserRoleFromDb(roleByUserId.get(profile.user_id));
          const teamId = membershipByProfileId.get(profile.id) || null;
          return {
            profileId: profile.id as string,
            userId: profile.user_id as string,
            firstName: (profile.first_name || "") as string,
            lastName: (profile.last_name || "") as string,
            email: (profile.email || "") as string,
            status: (profile.status || "active") as string,
            role,
            teamId,
            teamName: teamId ? teamById.get(teamId) || "Equipe introuvable" : "-",
            createdAt: (profile.created_at || "") as string,
          } satisfies OrganizationUser;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      setOrgUsers(nextUsers);
      return nextUsers;
    },
    []
  );

  const refreshAll = useCallback(
    async (targetCabinetId: string) => {
      try {
        setLoadingTeams(true);
        setLoadingUsers(true);
        const loadedManagers = await loadManagers(targetCabinetId);
        const loadedTeams = await loadTeams(targetCabinetId, loadedManagers);
        await loadOrganizationUsers(targetCabinetId, loadedTeams);
      } catch (error) {
        console.error("Error loading cabinet administration:", error);
        toast.error("Erreur lors du chargement des donnees");
      } finally {
        setLoadingTeams(false);
        setLoadingUsers(false);
      }
    },
    [loadManagers, loadOrganizationUsers, loadTeams]
  );

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      const resolvedCabinetId = await resolveCabinetContext();
      if (resolvedCabinetId) {
        setCabinetId(resolvedCabinetId);
        await refreshAll(resolvedCabinetId);
      }
      setLoading(false);
    };
    void init();
  }, [resolveCabinetContext, refreshAll]);

  const managerCount = managers.length;

  const openCreateTeamDialog = () => {
    setTeamName("");
    setTeamManagerId(managers[0]?.profileId || "");
    setCreateTeamOpen(true);
  };

  const openEditTeamDialog = (team: TeamView) => {
    setEditingTeam(team);
    setTeamName(team.name);
    setTeamManagerId(team.managerId || managers[0]?.profileId || "");
    setEditTeamOpen(true);
  };

  const resetInviteForm = () => {
    setInviteFirstName("");
    setInviteLastName("");
    setInviteEmail("");
    setInviteRole("mandataire");
    setInviteTeamId("none");
  };

  const openInviteManagerFromTeams = () => {
    setCreateTeamOpen(false);
    setInviteRole("manager");
    setInviteTeamId("none");
    switchTab("organization");
    setInviteUserOpen(true);
  };

  const handleCreateTeam = async () => {
    if (!cabinetId) {
      toast.error("Cabinet introuvable. Rechargez la page ou reconnectez-vous.");
      return;
    }
    if (!teamName.trim()) {
      toast.error("Le nom de l'equipe est obligatoire");
      return;
    }
    if (!teamManagerId) {
      toast.error("Selectionnez un manager");
      return;
    }

    setSavingTeam(true);
    try {
      const { error } = await bff.from("teams").insert({
        name: teamName.trim(),
        cabinet_id: cabinetId,
        manager_id: teamManagerId,
      });

      if (error) throw error;
      toast.success("Equipe creee avec succes");
      setCreateTeamOpen(false);
      await refreshAll(cabinetId);
    } catch (error) {
      console.error("Error creating team:", error);
      toast.error("Erreur lors de la creation de l'equipe");
    } finally {
      setSavingTeam(false);
    }
  };

  const handleUpdateTeam = async () => {
    if (!cabinetId) {
      toast.error("Cabinet introuvable. Rechargez la page ou reconnectez-vous.");
      return;
    }
    if (!editingTeam) return;
    if (!teamName.trim()) {
      toast.error("Le nom de l'equipe est obligatoire");
      return;
    }
    if (!teamManagerId) {
      toast.error("Selectionnez un manager");
      return;
    }

    setSavingTeam(true);
    try {
      const { error } = await bff
        .from("teams")
        .update({
          name: teamName.trim(),
          manager_id: teamManagerId,
        })
        .eq("id", editingTeam.id)
        .eq("cabinet_id", cabinetId);

      if (error) throw error;
      toast.success("Equipe mise a jour");
      setEditTeamOpen(false);
      setEditingTeam(null);
      await refreshAll(cabinetId);
    } catch (error) {
      console.error("Error updating team:", error);
      toast.error("Erreur lors de la mise a jour de l'equipe");
    } finally {
      setSavingTeam(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!cabinetId) {
      toast.error("Cabinet introuvable. Rechargez la page ou reconnectez-vous.");
      return;
    }
    if (!deletingTeam) return;

    try {
      const { error } = await bff
        .from("teams")
        .delete()
        .eq("id", deletingTeam.id)
        .eq("cabinet_id", cabinetId);

      if (error) throw error;

      toast.success("Equipe supprimee");
      setDeleteTeamOpen(false);
      setDeletingTeam(null);
      await refreshAll(cabinetId);
    } catch (error) {
      console.error("Error deleting team:", error);
      toast.error("Suppression impossible. Reaffectez les membres puis recommencez.");
    }
  };

  const handleInviteUser = async () => {
    if (!cabinetId) {
      toast.error("Cabinet introuvable. Rechargez la page ou reconnectez-vous.");
      return;
    }
    if (!inviteFirstName.trim() || !inviteLastName.trim() || !inviteEmail.trim()) {
      toast.error("Tous les champs sont obligatoires");
      return;
    }

    setSavingInvite(true);
    try {
      const body = {
        email: inviteEmail.trim(),
        firstName: inviteFirstName.trim(),
        lastName: inviteLastName.trim(),
        role: inviteRole,
        cabinetId,
        teamId: inviteRole !== "manager" && inviteTeamId !== "none" ? inviteTeamId : undefined,
        redirectTo: `${getAuthRedirectBaseUrl()}/signup/profile`,
      };

      const data = await apiPost<{ success: boolean; emailSent?: boolean; warning?: string; error?: string }>(
        "/users/create-team-member",
        body
      );
      if (!data?.success) throw new Error(data?.error || "Invitation impossible");

      if (data.emailSent === false) {
        toast.warning("Invitation creee mais email non envoye", {
          description: data.warning || "Verifiez la configuration email Supabase.",
        });
      } else {
        toast.success(`Invitation ${ROLE_LABELS[inviteRole].toLowerCase()} envoyee`);
      }

      setInviteUserOpen(false);
      resetInviteForm();
      await refreshAll(cabinetId);
    } catch (error: unknown) {
      const payload = await extractFunctionErrorPayload(error);
      const toastError = getCreateTeamMemberErrorToast(payload, "Erreur lors de l'invitation");
      toast.error(toastError.title, toastError.description ? { description: toastError.description } : undefined);
    } finally {
      setSavingInvite(false);
    }
  };

  const handleUpdateUserRole = async (user: OrganizationUser, nextRole: EditableRole) => {
    if (!cabinetId) {
      toast.error("Cabinet introuvable. Rechargez la page ou reconnectez-vous.");
      return;
    }
    if (!user.userId) return;
    if (user.role === nextRole) return;

    setSavingRoleProfileId(user.profileId);
    try {
      const data = await apiPost<{ success: boolean; error?: string }>(
        "/users/update-role",
        {
          targetUserId: user.userId,
          newRole: nextRole,
          cabinetId,
        }
      );

      if (!data?.success) throw new Error(data?.error || "Mise a jour impossible");

      toast.success(`Role mis a jour: ${ROLE_LABELS[nextRole]}`);
      await refreshAll(cabinetId);
    } catch (error: unknown) {
      const payload = await extractFunctionErrorPayload(error);
      const toastError = getCreateTeamMemberErrorToast(payload, "Erreur lors du changement de role");
      toast.error(toastError.title, toastError.description ? { description: toastError.description } : undefined);
    } finally {
      setSavingRoleProfileId(null);
    }
  };

  const handleUpdateUserTeam = async (user: OrganizationUser, nextTeamId: string) => {
    if (!cabinetId) {
      toast.error("Cabinet introuvable. Rechargez la page ou reconnectez-vous.");
      return;
    }
    if (user.role === "cabinet") return;

    const newTeamId = nextTeamId === "none" ? null : nextTeamId;
    const currentId = user.teamId || "";
    const effectiveCurrent = currentId === "" ? "none" : currentId;
    if (effectiveCurrent === nextTeamId) return;

    setSavingTeamProfileId(user.profileId);
    try {
      const { data: membershipRows, error: fetchErr } = await bff
        .from("profile_memberships")
        .select("id")
        .eq("profile_id", user.profileId)
        .eq("cabinet_id", cabinetId);

      if (fetchErr) throw fetchErr;
      if (!membershipRows?.length) {
        toast.error("Lien profil / cabinet introuvable. Reinvitez ou verifiez le membership.");
        return;
      }

      const ids = membershipRows.map((r) => r.id);
      const { error } = await bff
        .from("profile_memberships")
        .update({ team_id: newTeamId })
        .in("id", ids);

      if (error) throw error;

      toast.success("Equipe mise a jour");
      await refreshAll(cabinetId);
    } catch (error) {
      console.error("Error updating team assignment:", error);
      toast.error("Impossible de modifier l'equipe");
    } finally {
      setSavingTeamProfileId(null);
    }
  };

  const openTeamDetailsDialog = async (team: TeamView) => {
    if (!cabinetId) return;
    setTeamDetailsTeam(team);
    setTeamDetailsOpen(true);
    setLoadingTeamDetails(true);
    setTeamDetailMembers([]);
    try {
      const { data: memberships, error: mErr } = await bff
        .from("profile_memberships")
        .select("profile_id")
        .eq("cabinet_id", cabinetId)
        .eq("team_id", team.id);

      if (mErr) throw mErr;

      const profileIds = new Set<string>(
        (memberships || []).map((m: { profile_id: string }) => m.profile_id).filter(Boolean)
      );
      if (team.managerId) profileIds.add(team.managerId);

      if (profileIds.size === 0) {
        setTeamDetailMembers([]);
        return;
      }

      const ids = Array.from(profileIds);
      const { data: profiles, error: pErr } = await bff
        .from("profiles")
        .select("id, user_id, first_name, last_name, email")
        .in("id", ids);

      if (pErr) throw pErr;

      const userIds = (profiles || [])
        .map((p: { user_id: string | null }) => p.user_id)
        .filter(Boolean) as string[];
      const { data: roles } = await bff
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds);

      const roleByUser = new Map(
        (roles || []).map((r: { user_id: string; role: string }) => [r.user_id, r.role])
      );

      const rows = (profiles || []).map((p: {
        id: string;
        user_id: string;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
      }) => {
        const appRole = normalizeUserRoleFromDb(roleByUser.get(p.user_id));
        return {
          profileId: p.id,
          name: `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.email || "—",
          email: p.email || "",
          roleLabel: ROLE_LABELS[appRole],
          isTeamManager: team.managerId === p.id,
        };
      });

      rows.sort((a, b) => a.name.localeCompare(b.name, "fr-FR"));
      setTeamDetailMembers(rows);
    } catch (e) {
      console.error(e);
      toast.error("Impossible de charger les membres de l'equipe");
    } finally {
      setLoadingTeamDetails(false);
    }
  };

  const roleCounts = useMemo(
    () => ({
      total: orgUsers.length,
      manager: orgUsers.filter((u) => u.role === "manager").length,
      mandataire: orgUsers.filter((u) => u.role === "mandataire").length,
      prospecteur: orgUsers.filter((u) => u.role === "prospecteur").length,
      cabinet: orgUsers.filter((u) => u.role === "cabinet").length,
    }),
    [orgUsers]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] p-8">
        <div className="max-w-7xl mx-auto space-y-5">
          <Skeleton className="h-10 w-72 bg-white/5" />
          <Skeleton className="h-12 w-full bg-white/5" />
          <Skeleton className="h-80 w-full bg-white/5" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <PageHeader
          title="Equipes et organisation"
          subtitle="Equipes, invitations et roles a l'echelle du cabinet"
        />

        <Tabs
          value={activeTab}
          onValueChange={(value) => switchTab(value as AdminTab)}
          className="space-y-6"
        >
          <TabsList className="bg-zinc-900 border border-white/5 p-1 rounded-2xl h-auto">
            <TabsTrigger
              value="teams"
              className="text-[10px] font-black uppercase tracking-widest px-5 py-2 rounded-xl data-[state=active]:bg-white/5 data-[state=active]:text-white text-gray-500"
            >
              <Users className="w-3.5 h-3.5 mr-2" />
              Teams ({teams.length})
            </TabsTrigger>
            <TabsTrigger
              value="organization"
              className="text-[10px] font-black uppercase tracking-widest px-5 py-2 rounded-xl data-[state=active]:bg-white/5 data-[state=active]:text-white text-gray-500"
            >
              <Building2 className="w-3.5 h-3.5 mr-2" />
              Organization ({roleCounts.total})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="teams" className="space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="text-[11px] text-gray-500 space-y-1">
                <div>
                  Managers disponibles: <span className="text-white font-bold">{managerCount}</span>
                </div>
                <div className="text-[10px] text-gray-600">
                  Icone œil (Detail): liste des membres rattaches a l&apos;equipe.
                </div>
              </div>
              <Button
                onClick={openCreateTeamDialog}
                className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-[10px] font-black gap-2 h-9"
              >
                <Plus className="w-3.5 h-3.5" />
                Creer une equipe
              </Button>
            </div>

            <div className="glass-card rounded-3xl border-white/5 overflow-hidden">
              {loadingTeams ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-12 w-full bg-white/5" />
                  <Skeleton className="h-12 w-full bg-white/5" />
                  <Skeleton className="h-12 w-full bg-white/5" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Equipe</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Manager</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Membres</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Cree le</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest text-center">Detail</TableHead>
                      <TableHead className="text-right text-[9px] font-black text-gray-500 uppercase tracking-widest">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teams.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-14 text-gray-600 text-xs">
                          Aucune equipe pour ce cabinet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      teams.map((team) => (
                        <TableRow key={team.id} className="border-white/[0.04] hover:bg-white/[0.02]">
                          <TableCell className="font-black text-white text-[11px]">{team.name}</TableCell>
                          <TableCell className="text-[10px] text-gray-300">{team.managerName}</TableCell>
                          <TableCell className="text-[10px] text-gray-300">{team.membersCount}</TableCell>
                          <TableCell className="text-[10px] text-gray-500">{formatDate(team.createdAt)}</TableCell>
                          <TableCell className="text-center">
                            <Button
                              size="sm"
                              variant="outline"
                              type="button"
                              title="Voir les membres"
                              className="h-8 border-white/10 text-gray-300 hover:text-white"
                              onClick={() => void openTeamDetailsDialog(team)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 border-white/10 text-gray-300 hover:text-white"
                              onClick={() => openEditTeamDialog(team)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 border-red-500/30 text-red-400 hover:text-red-300"
                              onClick={() => {
                                setDeletingTeam(team);
                                setDeleteTeamOpen(true);
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </TabsContent>

          <TabsContent value="organization" className="space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex flex-wrap gap-2">
                <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">Managers: {roleCounts.manager}</Badge>
                <Badge className="bg-green-500/20 text-green-300 border-green-500/30">Mandataires: {roleCounts.mandataire}</Badge>
                <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">Prospecteurs: {roleCounts.prospecteur}</Badge>
                <Badge className="bg-yellow-500/20 text-yellow-300 border-yellow-500/30">Cabinet: {roleCounts.cabinet}</Badge>
              </div>

              <Button
                onClick={() => {
                  resetInviteForm();
                  setInviteUserOpen(true);
                }}
                className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-[10px] font-black gap-2 h-9"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Inviter un utilisateur
              </Button>
            </div>

            <div className="glass-card rounded-3xl border-white/5 overflow-hidden">
              {loadingUsers ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-12 w-full bg-white/5" />
                  <Skeleton className="h-12 w-full bg-white/5" />
                  <Skeleton className="h-12 w-full bg-white/5" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Nom</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Email</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Equipe</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Role</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Statut</TableHead>
                      <TableHead className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Ajoute le</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orgUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-14 text-gray-600 text-xs">
                          Aucun utilisateur dans ce cabinet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      orgUsers.map((user) => {
                        const roleLabel = ROLE_LABELS[user.role] || user.role;
                        const roleClass = ROLE_BADGE_CLASS[user.role] || "bg-gray-500/20 text-gray-300 border-gray-500/30";
                        const isSavingRole = savingRoleProfileId === user.profileId;
                        const isSavingTeam = savingTeamProfileId === user.profileId;
                        const canEditRole = user.role !== "cabinet" && isEditableRole(user.role);
                        const canEditTeam = user.role !== "cabinet";

                        return (
                          <TableRow key={user.profileId} className="border-white/[0.04] hover:bg-white/[0.02]">
                            <TableCell className="font-black text-white text-[11px]">
                              {`${user.firstName} ${user.lastName}`.trim() || "Utilisateur"}
                            </TableCell>
                            <TableCell className="text-[10px] text-gray-300">{user.email || "-"}</TableCell>
                            <TableCell>
                              {canEditTeam ? (
                                <Select
                                  value={user.teamId || "none"}
                                  onValueChange={(value) => handleUpdateUserTeam(user, value)}
                                  disabled={isSavingTeam}
                                >
                                  <SelectTrigger className="h-8 w-[160px] bg-white/5 border-white/10 text-[10px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-[#1a1a1a] border-white/10">
                                    <SelectItem value="none">Aucune equipe</SelectItem>
                                    {teams.map((team) => (
                                      <SelectItem key={team.id} value={team.id}>
                                        {team.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className="text-[10px] text-gray-400">{user.teamName}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {canEditRole ? (
                                <Select
                                  value={user.role}
                                  onValueChange={(value) => handleUpdateUserRole(user, value as EditableRole)}
                                  disabled={isSavingRole}
                                >
                                  <SelectTrigger className="h-8 w-[140px] bg-white/5 border-white/10 text-[10px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-[#1a1a1a] border-white/10">
                                    <SelectItem value="manager">Manager</SelectItem>
                                    <SelectItem value="mandataire">Mandataire</SelectItem>
                                    <SelectItem value="prospecteur">Prospecteur</SelectItem>
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${roleClass}`}>
                                  {roleLabel}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-[10px] text-gray-400">
                              {STATUS_LABELS[user.status] || user.status || "-"}
                            </TableCell>
                            <TableCell className="text-[10px] text-gray-500">{formatDate(user.createdAt)}</TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={createTeamOpen} onOpenChange={setCreateTeamOpen}>
        <DialogContent className="bg-[#111] border border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase tracking-widest">Creer une equipe</DialogTitle>
            <DialogDescription className="text-[10px] text-gray-500">
              Choisissez un nom et un manager du cabinet.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nom de l'equipe *</Label>
              <Input
                value={teamName}
                onChange={(event) => setTeamName(event.target.value)}
                placeholder="Equipe Nord"
                className="bg-white/5 border-white/10 text-white h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Manager *</Label>
              {managers.length === 0 ? (
                <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 space-y-3">
                  <p className="text-[10px] text-yellow-200">
                    Aucun manager disponible dans ce cabinet. Invitez un manager avant de creer une equipe.
                  </p>
                  <Button
                    type="button"
                    onClick={openInviteManagerFromTeams}
                    className="h-8 text-[10px] font-black bg-yellow-500/20 text-yellow-200 border border-yellow-500/30 hover:bg-yellow-500/30"
                  >
                    Inviter un manager
                  </Button>
                </div>
              ) : (
                <Select value={teamManagerId} onValueChange={setTeamManagerId}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                    <SelectValue placeholder="Selectionner un manager" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a1a1a] border-white/10">
                    {managers.map((manager) => (
                      <SelectItem key={manager.profileId} value={manager.profileId}>
                        {`${manager.firstName} ${manager.lastName}`.trim() || manager.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateTeamOpen(false)}
              className="border-white/10 text-gray-300 hover:text-white text-xs"
            >
              Annuler
            </Button>
            <Button
              onClick={handleCreateTeam}
              disabled={savingTeam || managers.length === 0}
              className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-xs font-black"
            >
              {savingTeam ? "Creation..." : "Creer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editTeamOpen} onOpenChange={setEditTeamOpen}>
        <DialogContent className="bg-[#111] border border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase tracking-widest">Modifier l'equipe</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nom de l'equipe *</Label>
              <Input
                value={teamName}
                onChange={(event) => setTeamName(event.target.value)}
                className="bg-white/5 border-white/10 text-white h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Manager *</Label>
              <Select value={teamManagerId} onValueChange={setTeamManagerId}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                  <SelectValue placeholder="Selectionner un manager" />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1a] border-white/10">
                  {managers.map((manager) => (
                    <SelectItem key={manager.profileId} value={manager.profileId}>
                      {`${manager.firstName} ${manager.lastName}`.trim() || manager.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditTeamOpen(false);
                setEditingTeam(null);
              }}
              className="border-white/10 text-gray-300 hover:text-white text-xs"
            >
              Annuler
            </Button>
            <Button
              onClick={handleUpdateTeam}
              disabled={savingTeam}
              className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-xs font-black"
            >
              {savingTeam ? "Mise a jour..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteUserOpen} onOpenChange={setInviteUserOpen}>
        <DialogContent className="bg-[#111] border border-white/10 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase tracking-widest">Inviter un utilisateur</DialogTitle>
            <DialogDescription className="text-[10px] text-gray-500">
              Invitation cabinet avec role organisationnel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Prenom *</Label>
                <Input
                  value={inviteFirstName}
                  onChange={(event) => setInviteFirstName(event.target.value)}
                  placeholder="Jean"
                  className="bg-white/5 border-white/10 text-white h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nom *</Label>
                <Input
                  value={inviteLastName}
                  onChange={(event) => setInviteLastName(event.target.value)}
                  placeholder="Dupont"
                  className="bg-white/5 border-white/10 text-white h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Email *</Label>
              <Input
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="jean.dupont@example.com"
                className="bg-white/5 border-white/10 text-white h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Role *</Label>
              <Select
                value={inviteRole}
                onValueChange={(value) => {
                  const nextRole = value as EditableRole;
                  setInviteRole(nextRole);
                  if (nextRole === "manager") {
                    setInviteTeamId("none");
                  }
                }}
              >
                <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1a] border-white/10">
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="mandataire">Mandataire</SelectItem>
                  <SelectItem value="prospecteur">Prospecteur</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {inviteRole !== "manager" ? (
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Equipe (optionnel)</Label>
                <Select value={inviteTeamId} onValueChange={setInviteTeamId}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a1a1a] border-white/10">
                    <SelectItem value="none">Aucune equipe</SelectItem>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <p className="text-[10px] text-gray-500">
                Le manager sera invite au niveau cabinet. L'affectation d'equipe se fait ensuite via la gestion des equipes.
              </p>
            )}
            {!cabinetId ? (
              <p className="text-[10px] text-red-300">
                Contexte cabinet indisponible. Rechargez la page puis reessayez.
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setInviteUserOpen(false)}
              className="border-white/10 text-gray-300 hover:text-white text-xs"
            >
              Annuler
            </Button>
            <Button
              onClick={handleInviteUser}
              disabled={savingInvite || !cabinetId}
              className="bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30 hover:bg-[#c9a96e]/30 text-xs font-black"
            >
              {savingInvite ? "Invitation..." : "Inviter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={teamDetailsOpen}
        onOpenChange={(open) => {
          setTeamDetailsOpen(open);
          if (!open) {
            setTeamDetailsTeam(null);
            setTeamDetailMembers([]);
          }
        }}
      >
        <DialogContent className="bg-[#111] border border-white/10 text-white max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase tracking-widest">
              {teamDetailsTeam ? `Membres — ${teamDetailsTeam.name}` : "Equipe"}
            </DialogTitle>
            <DialogDescription className="text-[10px] text-gray-500">
              Manager: {teamDetailsTeam?.managerName || "—"}. Inclut le manager designe et les profils dont le membership pointe vers cette equipe.
            </DialogDescription>
          </DialogHeader>
          {loadingTeamDetails ? (
            <div className="py-8 text-center text-gray-500 text-xs">Chargement...</div>
          ) : teamDetailMembers.length === 0 ? (
            <p className="text-[11px] text-gray-500 py-4">
              Aucun membre pour cette equipe. Invitez ou assignez des utilisateurs depuis l&apos;onglet Organization.
            </p>
          ) : (
            <div className="rounded-xl border border-white/10 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-[9px] font-black text-gray-500 uppercase">Nom</TableHead>
                    <TableHead className="text-[9px] font-black text-gray-500 uppercase">Email</TableHead>
                    <TableHead className="text-[9px] font-black text-gray-500 uppercase">Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamDetailMembers.map((m) => (
                    <TableRow key={m.profileId} className="border-white/5">
                      <TableCell className="text-[11px] text-white font-medium">
                        {m.name}
                        {m.isTeamManager ? (
                          <Badge className="ml-2 text-[8px] bg-[#c9a96e]/20 text-[#c9a96e] border-[#c9a96e]/30">
                            Manager equipe
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-[10px] text-gray-400">{m.email || "—"}</TableCell>
                      <TableCell className="text-[10px] text-gray-300">{m.roleLabel}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteTeamOpen} onOpenChange={setDeleteTeamOpen}>
        <AlertDialogContent className="bg-[#111] border border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette equipe ?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400 text-xs">
              Cette action supprimera l'equipe "{deletingTeam?.name}". Les utilisateurs devront etre reassignes si des contraintes existent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setDeletingTeam(null)}
              className="border-white/10 text-gray-300 hover:text-white bg-transparent"
            >
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTeam}
              className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
