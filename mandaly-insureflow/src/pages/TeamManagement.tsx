import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { getUser } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Mail, User, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/PageHeader";

const TeamManagement = () => {
  const [team, setTeam] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [availableMandataires, setAvailableMandataires] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [selectedMandataireId, setSelectedMandataireId] = useState<string>("");

  useEffect(() => {
    fetchTeamData();
  }, []);

  useEffect(() => {
    if (team && dialogOpen) {
      fetchAvailableMandataires();
    }
  }, [team, dialogOpen]);

  const fetchTeamData = async () => {
    try {
      const user = await getUser();
      if (!user) return;

      // teams.manager_id stores profiles.id (not auth.users.id)
      const { data: profile, error: profileError } = await bff
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (profileError || !profile) {
        throw profileError || new Error("Profil manager introuvable");
      }

      // Récupérer l'équipe du manager
      const { data: teamData, error: teamError } = await bff
        .from("teams")
        .select("*")
        .eq("manager_id", profile.id)
        .maybeSingle();

      if (teamError && teamError.code !== 'PGRST116') {
        throw teamError;
      }

      setTeam(teamData || null);

      // Si pas d'équipe, on ne peut pas récupérer les membres
      if (!teamData) {
        setMembers([]);
        setLoading(false);
        return;
      }

      // Récupérer les membres de l'équipe
      const { data: membersData, error: membersError } = await bff
        .from("profile_memberships")
        .select(`
          id,
          profile_id,
          profiles:profile_id (
            id,
            first_name,
            last_name,
            email,
            phone,
            user_id
          )
        `)
        .eq("team_id", teamData.id);

      if (membersError) throw membersError;
      setMembers(membersData || []);
    } catch (error: any) {
      console.error("Erreur:", error);
      toast.error("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableMandataires = async () => {
    if (!team) return;

    try {
      // Récupérer tous les profiles du cabinet
      const { data: cabinetMemberships, error: cabinetError } = await bff
        .from("profile_memberships")
        .select(`
          profile_id,
          cabinet_id,
          profiles (
            id,
            first_name,
            last_name,
            email,
            user_id
          )
        `)
        .eq("cabinet_id", team.cabinet_id);

      if (cabinetError) throw cabinetError;

      // Récupérer les user_ids des profiles
      const profileUserIds = cabinetMemberships
        ?.map((m: any) => m.profiles?.user_id)
        .filter(Boolean) || [];

      // Récupérer les rôles pour filtrer uniquement les mandataires
      const { data: userRoles } = await bff
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", profileUserIds)
        .eq("role", "mandataire");

      const mandataireUserIds = userRoles?.map((r: any) => r.user_id) || [];

      // Filtrer les mandataires qui ne sont pas déjà dans l'équipe
      const currentMemberIds = members.map((m: any) => m.profiles.user_id);
      
      const available = cabinetMemberships
        ?.filter((m: any) => {
          const profile = m.profiles;
          return profile && 
            mandataireUserIds.includes(profile.user_id) && 
            !currentMemberIds.includes(profile.user_id);
        })
        .map((m: any) => m.profiles) || [];

      setAvailableMandataires(available);
    } catch (error: any) {
      console.error("Erreur:", error);
      toast.error("Erreur lors du chargement des mandataires");
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!team || !selectedMandataireId) {
      toast.error("Veuillez sélectionner un mandataire");
      return;
    }

    try {
      // Ajouter le mandataire à l'équipe
      const { error } = await bff
        .from("profile_memberships")
        .insert({
          profile_id: selectedMandataireId,
          team_id: team.id,
          cabinet_id: team.cabinet_id,
          is_primary: false,
        });

      if (error) throw error;

      toast.success("Mandataire ajouté à l'équipe avec succès");
      setDialogOpen(false);
      setSelectedMandataireId("");
      fetchTeamData();
    } catch (error: any) {
      console.error("Erreur:", error);
      toast.error(error.message || "Erreur lors de l'ajout du mandataire");
    }
  };

  const handleDeleteMember = async () => {
    if (!selectedMember) return;

    try {
      const { error } = await bff
        .from("profile_memberships")
        .delete()
        .eq("id", selectedMember.id);

      if (error) throw error;

      toast.success("Membre retiré de l'équipe");
      setDeleteDialogOpen(false);
      setSelectedMember(null);
      fetchTeamData();
    } catch (error: any) {
      console.error("Erreur:", error);
      toast.error("Erreur lors de la suppression");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] p-6 md:p-8">
        <p className="text-muted-foreground">Chargement...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] p-6 md:p-8 space-y-6 animate-fade-in">
      {/* Header */}
      <PageHeader
        title="Mon équipe"
        subtitle={`${team ? team.name : "Gestion de votre équipe"} • ${members.length} mandataire${members.length > 1 ? "s" : ""}`}
      />

      <div className="flex justify-end">
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" size="lg" disabled={!team}>
              <Plus className="w-5 h-5" />
              Ajouter un mandataire
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajouter un mandataire à l'équipe</DialogTitle>
              <DialogDescription>
                Sélectionnez un mandataire du cabinet pour l'ajouter à votre équipe
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddMember} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="mandataire">Mandataire *</Label>
                <Select value={selectedMandataireId} onValueChange={setSelectedMandataireId} required>
                  <SelectTrigger className="w-full bg-background">
                    <SelectValue placeholder="Sélectionner un mandataire" />
                  </SelectTrigger>
                  <SelectContent className="bg-background z-50">
                    {availableMandataires.length === 0 ? (
                      <div className="p-2 text-sm text-muted-foreground text-center">
                        Aucun mandataire disponible
                      </div>
                    ) : (
                      availableMandataires.map((mandataire) => (
                        <SelectItem key={mandataire.id} value={mandataire.id}>
                          {mandataire.first_name} {mandataire.last_name}
                          {mandataire.email && ` (${mandataire.email})`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="flex-1">
                  Annuler
                </Button>
                <Button type="submit" className="flex-1" disabled={!selectedMandataireId}>
                  Ajouter
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Message si pas d'équipe */}
      {!team && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center">
              Aucune équipe trouvée. Contactez votre administrateur pour créer votre équipe.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Members List */}
      {team && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Mes mandataires</CardTitle>
              <Button onClick={() => setDialogOpen(true)} variant="outline" size="sm" className="gap-2">
                <Plus className="w-4 h-4" />
                Ajouter
              </Button>
            </div>
          </CardHeader>
          <CardContent>
          {members.length === 0 ? (
            <div className="text-center py-12">
              <User className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                Aucun mandataire dans l'équipe pour le moment
              </p>
              <Button onClick={() => setDialogOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Ajouter le premier mandataire
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold">
                        {member.profiles.first_name} {member.profiles.last_name}
                      </h3>
                      {member.profiles.email && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="w-3 h-3" />
                          <span className="truncate">{member.profiles.email}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setSelectedMember(member);
                      setDeleteDialogOpen(true);
                    }}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 flex-shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce membre de l'équipe ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le membre sera retiré de l'équipe mais son compte restera actif.
              Cette action est réversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedMember(null)}>
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteMember}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Retirer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default TeamManagement;




