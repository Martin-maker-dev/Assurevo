import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { apiPost } from "@/lib/apiClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserPlus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { extractFunctionErrorPayload, getCreateTeamMemberErrorToast } from "@/lib/createTeamMemberErrors";
import { getAuthRedirectBaseUrl } from "@/lib/authRedirectBase";

interface TeamMember {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url?: string;
  status: string;
  role?: string;
}

interface TeamManagementProps {
  teamId: string;
  cabinetId: string;
}

export const TeamManagement = ({ teamId, cabinetId }: TeamManagementProps) => {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberFirstName, setNewMemberFirstName] = useState("");
  const [newMemberLastName, setNewMemberLastName] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("mandataire");
  const [saving, setSaving] = useState(false);
  const [availableProfiles, setAvailableProfiles] = useState<TeamMember[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");

  useEffect(() => {
    loadTeamMembers();
    loadAvailableProfiles();
  }, [teamId]);

  const loadTeamMembers = async () => {
    try {
      const { data: memberships } = await bff
        .from("profile_memberships")
        .select("profile_id")
        .eq("team_id", teamId);

      if (memberships) {
        const profileIds = memberships.map(m => m.profile_id);
        
        const { data: profiles } = await bff
          .from("profiles")
          .select("*")
          .in("id", profileIds);

        if (profiles) {
          // Récupérer les rôles depuis user_roles
          const { data: userRoles } = await bff
            .from("user_roles")
            .select("user_id, role")
            .in("user_id", profiles.map(p => p.user_id));

          const rolesMap = new Map(userRoles?.map(r => [r.user_id, r.role]) || []);
          
          const membersWithRoles = profiles.map(p => ({
            ...p,
            role: rolesMap.get(p.user_id) || "mandataire"
          }));
          
          setMembers(membersWithRoles);
        }
      }
    } catch (error) {
      console.error("Error loading team members:", error);
      toast.error("Erreur lors du chargement des membres");
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableProfiles = async () => {
    try {
      // Get current team members
      const { data: memberships } = await bff
        .from("profile_memberships")
        .select("profile_id")
        .eq("team_id", teamId);

      const currentMemberIds = memberships?.map(m => m.profile_id) || [];

      // Get mandataire user IDs from user_roles
      const { data: mandataireRoles } = await bff
        .from("user_roles")
        .select("user_id")
        .eq("role", "mandataire");

      if (!mandataireRoles) return;

      const mandataireUserIds = mandataireRoles.map(r => r.user_id);

      // Get profiles of mandataires not in current team
      const { data: profiles } = await bff
        .from("profiles")
        .select("*")
        .in("user_id", mandataireUserIds)
        .not("id", "in", `(${currentMemberIds.join(",")})`);

      if (profiles) {
        setAvailableProfiles(profiles.map(p => ({ ...p, role: "mandataire" })));
      }
    } catch (error) {
      console.error("Error loading available profiles:", error);
    }
  };

  const handleAddMember = async () => {
    if (!newMemberEmail || !newMemberFirstName || !newMemberLastName) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }

    setSaving(true);
    try {
      const data = await apiPost<{ success: boolean; emailSent?: boolean; warning?: string; message?: string; error?: string }>(
        "/users/create-team-member",
        {
          email: newMemberEmail,
          firstName: newMemberFirstName,
          lastName: newMemberLastName,
          role: newMemberRole,
          teamId: teamId,
          cabinetId: cabinetId,
          redirectTo: `${getAuthRedirectBaseUrl()}/reset-password`,
        }
      );

      if (data.success) {
        if (data.emailSent === false) {
          toast.warning("Membre cree, mais email non envoye", {
            description: data.warning || "Verifiez la configuration email Supabase.",
          });
        } else {
          toast.success(data.message || "Membre ajoute avec succes");
        }
        setAddDialogOpen(false);
        setNewMemberEmail("");
        setNewMemberFirstName("");
        setNewMemberLastName("");
        setNewMemberRole("mandataire");
        loadTeamMembers();
      } else {
        throw new Error(data.error || "Erreur lors de l'ajout du membre");
      }
    } catch (error: any) {
      console.error("Error adding member:", error);
      const payload = await extractFunctionErrorPayload(error);
      const toastError = getCreateTeamMemberErrorToast(payload, "Erreur lors de l'ajout du membre");
      toast.error(toastError.title, toastError.description ? { description: toastError.description } : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleAddExistingMember = async () => {
    if (!selectedProfileId) {
      toast.error("Veuillez sélectionner un mandataire");
      return;
    }

    setSaving(true);
    try {
      const { error } = await bff
        .from("profile_memberships")
        .insert({
          profile_id: selectedProfileId,
          team_id: teamId,
          cabinet_id: cabinetId,
        });

      if (error) throw error;

      toast.success("Mandataire ajouté à l'équipe");
      setAddDialogOpen(false);
      setSelectedProfileId("");
      loadTeamMembers();
      loadAvailableProfiles();
    } catch (error: any) {
      console.error("Error adding existing member:", error);
      toast.error(error.message || "Erreur lors de l'ajout");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!confirm("Êtes-vous sûr de vouloir retirer ce membre de l'équipe ?")) {
      return;
    }

    try {
      const { error } = await bff
        .from("profile_memberships")
        .delete()
        .eq("profile_id", userId)
        .eq("team_id", teamId);

      if (error) throw error;

      toast.success("Membre retiré de l'équipe");
      loadTeamMembers();
      loadAvailableProfiles();
    } catch (error: any) {
      console.error("Error removing member:", error);
      toast.error(error.message || "Erreur lors de la suppression");
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "cabinet": return "bg-yellow-500";
      case "manager": return "bg-blue-500";
      case "mandataire": return "bg-green-500";
      default: return "bg-gray-500";
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "cabinet": return "Cabinet";
      case "manager": return "Manager";
      case "mandataire": return "Mandataire";
      default: return role;
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Gestion de l'équipe
            </CardTitle>
            <CardDescription>
              {members.length} membre{members.length > 1 ? "s" : ""} dans votre équipe
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <UserPlus className="w-4 h-4" />
                  Ajouter un membre
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Ajouter un membre</DialogTitle>
                  <DialogDescription>
                    Choisissez d'ajouter un mandataire existant ou de créer un nouveau membre
                  </DialogDescription>
                </DialogHeader>
                <Tabs defaultValue="existing" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="existing">Mandataire existant</TabsTrigger>
                    <TabsTrigger value="new">Nouveau membre</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="existing" className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="existing-member">Sélectionner un mandataire</Label>
                      <Select value={selectedProfileId} onValueChange={setSelectedProfileId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choisir un mandataire..." />
                        </SelectTrigger>
                        <SelectContent>
                          {availableProfiles.map((profile) => (
                            <SelectItem key={profile.id} value={profile.id}>
                              {profile.first_name} {profile.last_name} - {profile.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button onClick={handleAddExistingMember} disabled={saving}>
                        {saving ? "Ajout..." : "Ajouter à l'équipe"}
                      </Button>
                    </DialogFooter>
                  </TabsContent>

                  <TabsContent value="new" className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Prénom</Label>
                      <Input
                        id="firstName"
                        value={newMemberFirstName}
                        onChange={(e) => setNewMemberFirstName(e.target.value)}
                        placeholder="Jean"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Nom</Label>
                      <Input
                        id="lastName"
                        value={newMemberLastName}
                        onChange={(e) => setNewMemberLastName(e.target.value)}
                        placeholder="Dupont"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={newMemberEmail}
                        onChange={(e) => setNewMemberEmail(e.target.value)}
                        placeholder="jean.dupont@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role">Rôle</Label>
                      <Select value={newMemberRole} onValueChange={setNewMemberRole}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mandataire">Mandataire</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button onClick={handleAddMember} disabled={saving}>
                        {saving ? "Création..." : "Créer et ajouter"}
                      </Button>
                    </DialogFooter>
                  </TabsContent>
                </Tabs>
              </DialogContent>
            </Dialog>
            <Button 
              className="gap-2"
              onClick={() => {
                setNewMemberRole("mandataire");
                setAddDialogOpen(true);
              }}
            >
              <UserPlus className="w-4 h-4" />
              Ajouter un mandataire
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-muted-foreground">Chargement...</p>
        ) : (
          <div className="space-y-4">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <Avatar className="w-12 h-12">
                    <AvatarImage src={member.avatar_url || undefined} />
                    <AvatarFallback>
                      {member.first_name[0]}{member.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold">
                      {member.first_name} {member.last_name}
                    </p>
                    <p className="text-sm text-muted-foreground">{member.email}</p>
                    <div className="flex gap-2 mt-1">
                      {member.role && (
                        <Badge className={getRoleBadgeColor(member.role)}>
                          {getRoleLabel(member.role)}
                        </Badge>
                      )}
                      <Badge variant={member.status === "active" ? "default" : "secondary"}>
                        {member.status}
                      </Badge>
                    </div>
                  </div>
                </div>
                {member.role !== "manager" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleRemoveMember(member.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
