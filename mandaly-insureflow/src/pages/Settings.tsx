import { useEffect, useState } from "react";
import { bff } from "@/lib/bff/client";
import { getSession, updatePassword, updateUserMeta, signOut } from "@/lib/auth";
import { apiPost } from "@/lib/apiClient";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { User, Lock, Shield, Users, Upload, FileText, Plug, Crown, LogOut, History, Download, Calendar, Zap, Plus, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { z } from "zod";
import { ProfessionalInfoModal } from "@/components/ProfessionalInfoModal";
import { TutorialButton } from "@/components/TutorialButton";
import { GoogleCalendarConnect } from "@/components/GoogleCalendarConnect";
import { SubscriptionStatusCard } from "@/components/subscription/SubscriptionStatusCard";
import { PageHeader } from "@/components/PageHeader";

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Le prénom est requis").max(50, "Le prénom est trop long"),
  lastName: z.string().trim().min(1, "Le nom est requis").max(50, "Le nom est trop long"),
  phone: z.string().trim().max(20, "Le numéro est trop long").optional(),
});

const passwordSchema = z.object({
  newPassword: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Les mots de passe ne correspondent pas",
  path: ["confirmPassword"],
});

interface BillingOverview {
  hasBillingData: boolean;
  subscription: {
    id: string | null;
    status: string | null;
    cancelAtPeriodEnd: boolean;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
  };
  plan: {
    productName: string | null;
    amount: number | null;
    currency: string | null;
    interval: string | null;
    quantity: number | null;
  };
  paymentMethod: {
    brand: string | null;
    last4: string | null;
    expMonth: number | null;
    expYear: number | null;
  };
  invoices: Array<{
    id: string;
    number: string | null;
    created: string;
    status: string | null;
    total: number | null;
    amountPaid: number | null;
    currency: string | null;
    hostedInvoiceUrl: string | null;
    invoicePdf: string | null;
  }>;
}

const Settings = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "profile");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [manager, setManager] = useState<any>(null);
  const [cabinetInfo, setCabinetInfo] = useState<any>(null);
  const [professionalInfoModalOpen, setProfessionalInfoModalOpen] = useState(false);

  // Form states
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Company and bank info states
  const [siret, setSiret] = useState("");
  const [raisonSociale, setRaisonSociale] = useState("");
  const [adresse, setAdresse] = useState("");
  const [iban, setIban] = useState("");
  const [bic, setBic] = useState("");
  const [titulaireCompte, setTitulaireCompte] = useState("");

  // Cabinet info states (for Cabinet role only)
  const [cabinetCapital, setCabinetCapital] = useState("");
  const [cabinetAddress, setCabinetAddress] = useState("");
  const [cabinetRCS, setCabinetRCS] = useState("");
  const [cabinetEmail, setCabinetEmail] = useState("");
  const [cabinetPhone, setCabinetPhone] = useState("");
  const [cabinetOrias, setCabinetOrias] = useState("");
  const [savingCabinet, setSavingCabinet] = useState(false);
  const [billingOverview, setBillingOverview] = useState<BillingOverview | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingRedirecting, setBillingRedirecting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);


  useEffect(() => {
    checkAuth();
  }, []);

  // Handle success parameter from Stripe redirect
  useEffect(() => {
    const success = searchParams.get('success');
    if (success === 'true') {
      toast.success('Paiement réussi ! Bienvenue sur Assurevo.');
      // Clean URL params
      const newSearchParams = new URLSearchParams(searchParams);
      newSearchParams.delete('success');
      const newUrl = newSearchParams.toString()
        ? `${window.location.pathname}?${newSearchParams.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, [searchParams]);

  const formatCurrency = (amountInCents: number | null, currency: string | null) => {
    if (amountInCents === null || !currency) return "N/A";
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amountInCents / 100);
  };

  const formatDate = (isoDate: string | null) => {
    if (!isoDate) return "N/A";
    return new Date(isoDate).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatSubscriptionStatus = (status: string | null) => {
    switch (status) {
      case "active":
        return "Actif";
      case "trialing":
        return "Essai";
      case "canceled":
        return "Résilié";
      case "past_due":
        return "Paiement en retard";
      case "unpaid":
        return "Impayé";
      default:
        return status || "Inconnu";
    }
  };

  const loadBillingOverview = async () => {
    try {
      setBillingLoading(true);
      const data = await apiPost<BillingOverview | null>("/stripe/billing-overview");
      setBillingOverview(data || null);
    } catch (error) {
      console.error("Error loading billing overview:", error);
      toast.error("Impossible de charger les informations de facturation");
    } finally {
      setBillingLoading(false);
    }
  };

  const openBillingPortal = async () => {
    try {
      setBillingRedirecting(true);
      const data = await apiPost<{ url?: string }>("/stripe/portal");
      if (!data?.url) throw new Error("No portal URL returned");
      window.open(data.url, "_blank");
    } catch (error) {
      console.error("Error opening customer portal:", error);
      toast.error("Impossible d'ouvrir le portail de facturation");
    } finally {
      setBillingRedirecting(false);
    }
  };

  useEffect(() => {
    if (activeTab === "subscription" && profile?.user_id) {
      loadBillingOverview();
    }
  }, [activeTab, profile?.user_id, searchParams]);

  const checkAuth = async () => {
    try {
      const session = await getSession();

      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: profileData } = await bff
        .from("profiles")
        .select("*")
        .eq("user_id", session.user.id)
        .single();

      // Récupérer le rôle depuis user_roles
      const { data: roleData } = await bff
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
        setUserRole(roleData?.role || null);
        setFirstName(profileData.first_name);
        setLastName(profileData.last_name);
        setEmail(profileData.email);
        setPhone(profileData.phone || "");

        // Company and bank info
        setSiret(profileData.siret || "");
        setRaisonSociale(profileData.raison_sociale || "");
        setAdresse(profileData.adresse || "");
        setIban(profileData.iban || "");
        setBic(profileData.bic || "");
        setTitulaireCompte(profileData.titulaire_compte || "");

        // Récupérer les infos du cabinet et du manager
        await fetchManagerAndCabinet(profileData.id);
      }
    } catch (error) {
      console.error("Auth error:", error);
      navigate("/auth");
    } finally {
      setLoading(false);
    }
  };

  const fetchManagerAndCabinet = async (profileId: string) => {
    try {
      // Récupérer le cabinet du mandataire
      const { data: membership } = await bff
        .from("profile_memberships")
        .select("cabinet_id, team_id")
        .eq("profile_id", profileId)
        .maybeSingle();

      if (membership?.cabinet_id) {
        // Récupérer les infos du cabinet
        const { data: cabinet } = await bff
          .from("cabinets")
          .select("*")
          .eq("id", membership.cabinet_id)
          .maybeSingle();

        if (cabinet) {
          setCabinetInfo(cabinet);
          // Load cabinet-specific fields for editing
          setCabinetCapital(cabinet.capital || "");
          setCabinetAddress(cabinet.address || "");
          setCabinetRCS(cabinet.rcs_number || "");
          setCabinetEmail(cabinet.email || "");
          setCabinetPhone(cabinet.phone || "");
          setCabinetOrias(cabinet.orias_number || "");
        }
      }

      if (membership?.team_id) {
        // Récupérer le manager de l'équipe
        const { data: team } = await bff
          .from("teams")
          .select("manager_id")
          .eq("id", membership.team_id)
          .maybeSingle();

        if (team?.manager_id) {
          const { data: managerProfile } = await bff
            .from("profiles")
            .select("*")
            .eq("id", team.manager_id)
            .maybeSingle();

          if (managerProfile) {
            const { data: managerRole } = await bff
              .from("user_roles")
              .select("role")
              .eq("user_id", managerProfile.user_id)
              .maybeSingle();

            setManager({ ...managerProfile, role: managerRole?.role });
          }
        }
      }
    } catch (error) {
      console.error("Error fetching manager and cabinet:", error);
    }
  };

  const handleUpdateProfile = async () => {
    // Validation des données
    const validation = profileSchema.safeParse({
      firstName,
      lastName,
      phone,
    });

    if (!validation.success) {
      const errors = validation.error.errors;
      toast.error(errors[0].message);
      return;
    }

    setSaving(true);
    try {
      const { error } = await bff
        .from("profiles")
        .update({
          first_name: validation.data.firstName,
          last_name: validation.data.lastName,
          phone: validation.data.phone || null,
          siret: siret || null,
          raison_sociale: raisonSociale || null,
          adresse: adresse || null,
          iban: iban || null,
          bic: bic || null,
          titulaire_compte: titulaireCompte || null,
        })
        .eq("user_id", profile.user_id);

      if (error) throw error;

      toast.success("Profil mis ? jour avec succ?s");
      checkAuth();
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Erreur lors de la mise ? jour du profil");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !profile) return;

    // Vérifier le type de fichier
    if (!file.type.startsWith('image/')) {
      toast.error("Veuillez sélectionner une image");
      return;
    }

    // Vérifier la taille (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error("L'image ne doit pas dépasser 2MB");
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${profile.user_id}/avatar.${fileExt}`;

      // Supprimer l'ancien avatar s'il existe
      if (profile.avatar_url) {
        const oldPath = profile.avatar_url.split('/').slice(-2).join('/');
        await bff.storage.from('avatars').remove([oldPath]);
      }

      // Upload le nouveau fichier
      const { error: uploadError } = await bff.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Construire l'URL publique
      const { data: { publicUrl } } = bff.storage
        .from('avatars')
        .getPublicUrl(fileName);

      // Mettre ? jour le profil avec la nouvelle URL
      const { error: updateError } = await bff
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('user_id', profile.user_id);

      if (updateError) throw updateError;

      toast.success("Photo de profil mise ? jour");
      checkAuth();
    } catch (error: any) {
      console.error("Error uploading avatar:", error);
      toast.error(error.message || "Erreur lors de l'upload de la photo");
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async () => {
    // Validation des données
    const validation = passwordSchema.safeParse({
      newPassword,
      confirmPassword,
    });

    if (!validation.success) {
      const errors = validation.error.errors;
      toast.error(errors[0].message);
      return;
    }

    setSaving(true);
    try {
      await updatePassword(validation.data.newPassword);

      toast.success("Mot de passe modifié avec succès");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      console.error("Error changing password:", error);
      toast.error(error.message || "Erreur lors du changement de mot de passe");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCabinet = async () => {
    if (!cabinetInfo?.id) {
      toast.error("Aucun cabinet trouvé");
      return;
    }

    setSavingCabinet(true);
    try {
      const { error } = await bff
        .from("cabinets")
        .update({
          capital: cabinetCapital || null,
          address: cabinetAddress || null,
          rcs_number: cabinetRCS || null,
          email: cabinetEmail || null,
          phone: cabinetPhone || null,
          orias_number: cabinetOrias || null,
        })
        .eq("id", cabinetInfo.id);

      if (error) throw error;

      toast.success("Informations du cabinet mises ? jour avec succ?s");
      await fetchManagerAndCabinet(profile.id);
    } catch (error) {
      console.error("Error updating cabinet:", error);
      toast.error("Erreur lors de la mise ? jour du cabinet");
    } finally {
      setSavingCabinet(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      toast.success("Déconnexion réussie");
      navigate("/auth");
    } catch (error) {
      toast.error("Erreur lors de la déconnexion");
    } finally {
      setLoggingOut(false);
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

  const settingsTabTriggerClass = "shrink-0 rounded-lg px-3 py-2 data-[state=active]:bg-background data-[state=active]:shadow-sm";

  if (loading) {
    return (
      <div className="p-8 space-y-8">
        <Skeleton className="h-12 w-96" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 animate-fade-in">
      {/* Header */}
      <PageHeader title="Paramètres" subtitle="Gérez votre profil et vos préférences" />

      <div className="flex justify-end">
        <TutorialButton
          videoUrl="https://www.tella.tv/video/votre-profil-professionnel-cle-de-la-conformite-4z90"
          title="Tutoriel - Paramétrage de votre Profil"
          description="Apprenez ? bien param?trer votre profil professionnel pour la conformit?"
        />
      </div>

      <div>
        {/* Main Content - Settings Tabs */}
        <div>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="flex w-full items-center gap-2 overflow-x-auto rounded-xl border bg-muted/40 p-1 whitespace-nowrap">
              <TabsTrigger value="profile" className={settingsTabTriggerClass}>
                <User className="w-4 h-4 mr-2" />
                Profil
              </TabsTrigger>
              <TabsTrigger value="subscription" className={settingsTabTriggerClass}>
                <Crown className="w-4 h-4 mr-2" />
                Abonnement
              </TabsTrigger>
              <TabsTrigger value="security" className={settingsTabTriggerClass}>
                <Lock className="w-4 h-4 mr-2" />
                Sécurité
              </TabsTrigger>
              {/* <TabsTrigger value="integrations" className={settingsTabTriggerClass}>
                <Plug className="w-4 h-4 mr-2" />
                Intégrations
              </TabsTrigger> */}
              {userRole === "cabinet" && (
                <TabsTrigger value="cabinet" className={settingsTabTriggerClass}>
                  <Shield className="w-4 h-4 mr-2" />
                  Cabinet
                </TabsTrigger>
              )}
            </TabsList>

            {/* Profile Tab */}
            <TabsContent value="profile">
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Mon Profil</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex flex-col items-center space-y-4">
                      <Avatar className="w-32 h-32">
                        <AvatarImage src={profile?.avatar_url || undefined} />
                        <AvatarFallback className="text-3xl">
                          {firstName?.[0]}{lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <input
                        type="file"
                        id="avatar-upload"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarUpload}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => document.getElementById('avatar-upload')?.click()}
                        disabled={uploading}
                      >
                        <Upload className="w-4 h-4" />
                        {uploading ? "Upload en cours..." : "Changer la photo"}
                      </Button>
                    </div>

                    <Separator />

                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Nom complet</p>
                        <p className="font-semibold">{firstName} {lastName}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Email</p>
                        <p className="font-semibold">{email}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Rôle</p>
                        <Badge className={getRoleBadgeColor(userRole || "")}>
                          {getRoleLabel(userRole || "")}
                        </Badge>
                      </div>
                      {phone && (
                        <div>
                          <p className="text-sm text-muted-foreground">Téléphone</p>
                          <p className="font-semibold">{phone}</p>
                        </div>
                      )}
                    </div>

                    {/* Manager & Cabinet Info */}
                    {manager && (
                      <>
                        <Separator />
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <Users className="w-4 h-4 text-primary" />
                            Équipe de {manager.first_name} {manager.last_name}
                          </div>
                          <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                            <Avatar>
                              <AvatarImage src={manager?.avatar_url || undefined} />
                              <AvatarFallback>
                                {manager?.first_name?.[0]}{manager?.last_name?.[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-semibold text-sm">
                                {manager.first_name} {manager.last_name}
                              </p>
                              <p className="text-xs text-muted-foreground">{manager.email}</p>
                              {manager.role && (
                                <Badge className={getRoleBadgeColor(manager.role)}>
                                  {getRoleLabel(manager.role)}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {cabinetInfo && (
                      <>
                        <Separator />
                        <div className="space-y-2">
                          <p className="text-sm text-muted-foreground">Cabinet</p>
                          <p className="font-semibold">{cabinetInfo.name}</p>
                          {cabinetInfo.orias_number && (
                            <p className="text-xs text-muted-foreground">
                              ORIAS: {cabinetInfo.orias_number}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                <Card className="xl:col-span-2">
                  <CardHeader>
                    <CardTitle>Informations personnelles</CardTitle>
                    <CardDescription>
                      Mettez ? jour vos informations de profil
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">Prénom</Label>
                        <Input
                          id="firstName"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName">Nom</Label>
                        <Input
                          id="lastName"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        disabled
                        className="bg-muted"
                      />
                      <p className="text-xs text-muted-foreground">
                        L'email ne peut pas être modifié
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Téléphone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+33 6 12 34 56 78"
                      />
                    </div>

                    <Separator className="my-6" />

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold">Informations professionnelles complètes</h3>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setProfessionalInfoModalOpen(true)}
                          className="gap-2"
                        >
                          <FileText className="w-4 h-4" />
                          Modifier
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Gérez toutes vos informations professionnelles, société et bancaires en un seul endroit
                      </p>
                    </div>

                    <Button onClick={handleUpdateProfile} disabled={saving}>
                      {saving ? "Enregistrement..." : "Enregistrer les modifications"}
                    </Button>

                    <Separator className="my-6" />

                    <div className="space-y-4">
                      <div className="space-y-0.5">
                        <Label>Déconnexion</Label>
                        <p className="text-sm text-muted-foreground">
                          Se déconnecter de votre compte
                        </p>
                      </div>
                      <Button
                        variant="destructive"
                        onClick={handleLogout}
                        className="gap-2"
                        disabled={loggingOut}
                      >
                        <LogOut className="w-4 h-4" />
                        {loggingOut ? "Déconnexion..." : "Se déconnecter"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Security Tab */}
            <TabsContent value="security">
              <Card>
                <CardHeader>
                  <CardTitle>Sécurité et mot de passe</CardTitle>
                  <CardDescription>
                    Modifiez votre mot de passe et gérez la sécurité de votre compte
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="newPassword">Nouveau mot de passe</Label>
                    <Input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                  <Button onClick={handleChangePassword} disabled={saving || !newPassword}>
                    {saving ? "Modification..." : "Changer le mot de passe"}
                  </Button>

                  <Separator className="my-6" />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Authentification à deux facteurs</Label>
                        <p className="text-sm text-muted-foreground">
                          Sécurisez votre compte avec 2FA
                        </p>
                      </div>
                      <Badge variant="outline">Bientôt disponible</Badge>
                    </div>
                  </div>

                  <Separator className="my-6" />

                  <div className="space-y-4">
                    <div className="space-y-0.5">
                      <Label>Déconnexion</Label>
                      <p className="text-sm text-muted-foreground">
                        Se déconnecter de votre compte
                      </p>
                    </div>
                    <Button
                      variant="destructive"
                      onClick={handleLogout}
                      className="gap-2"
                      disabled={loggingOut}
                    >
                      <LogOut className="w-4 h-4" />
                      {loggingOut ? "Déconnexion..." : "Se déconnecter"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            {/* Integrations Tab */}
            {/* <TabsContent value="integrations">
              <div className="space-y-6">
                <GoogleCalendarConnect />
              </div>
            </TabsContent> */}


            {/* Subscription Tab */}
            <TabsContent value="subscription">
              <div className="space-y-6">
                <SubscriptionStatusCard userId={profile?.user_id} />

                <div className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Card>
                      <CardHeader>
                        <CardDescription>Abonnement actuel</CardDescription>
                        <CardTitle className="flex items-center justify-between">
                          {billingLoading ? "Chargement..." : (billingOverview?.plan.productName || "Abonnement")}
                          <Zap className="h-5 w-5 text-primary" />
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <p className="text-3xl font-bold">
                            {billingLoading
                              ? "..."
                              : formatCurrency(billingOverview?.plan.amount ?? null, billingOverview?.plan.currency ?? null)}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {billingOverview?.plan.interval
                              ? `Facturation ${billingOverview.plan.interval === "month" ? "mensuelle" : billingOverview.plan.interval}`
                              : "Aucune periodicite detectee"}
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Statut: {formatSubscriptionStatus(billingOverview?.subscription.status ?? null)}
                          </p>
                        </div>
                        <Button className="w-full" onClick={openBillingPortal} disabled={billingRedirecting || !billingOverview?.hasBillingData}>
                          {billingRedirecting ? "Redirection..." : "Gerer le plan"}
                        </Button>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardDescription>Quantite facturee</CardDescription>
                        <CardTitle>
                          {billingLoading
                            ? "..."
                            : `${billingOverview?.plan.quantity ?? 0} unite${(billingOverview?.plan.quantity ?? 0) > 1 ? "s" : ""}`}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-sm text-muted-foreground">
                          Prochain renouvellement: {formatDate(billingOverview?.subscription.currentPeriodEnd ?? null)}
                        </p>
                        <Button variant="outline" className="w-full gap-2" onClick={openBillingPortal} disabled={billingRedirecting || !billingOverview?.hasBillingData}>
                          <Plus className="h-4 w-4" />
                          Modifier la facturation
                        </Button>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardDescription>Moyen de paiement</CardDescription>
                        <CardTitle>
                          {billingOverview?.paymentMethod.last4
                            ? `${(billingOverview.paymentMethod.brand || "Carte").toUpperCase()} â€¢â€¢â€¢â€¢ ${billingOverview.paymentMethod.last4}`
                            : "Aucune carte detectee"}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          {billingOverview?.paymentMethod.expMonth && billingOverview?.paymentMethod.expYear
                            ? `Expire : ${String(billingOverview.paymentMethod.expMonth).padStart(2, "0")}/${String(billingOverview.paymentMethod.expYear).slice(-2)}`
                            : "Aucune date d'expiration disponible"}
                        </p>
                        <div className="flex gap-2">
                          <Button variant="outline" className="flex-1" onClick={openBillingPortal} disabled={billingRedirecting || !billingOverview?.hasBillingData}>Modifier</Button>
                          <Button variant="destructive" className="flex-1 gap-2" onClick={openBillingPortal} disabled={billingRedirecting || !billingOverview?.hasBillingData}>
                            <Trash2 className="h-4 w-4" />
                            Gerer
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2">
                          <History className="h-5 w-5" />
                          Historique des factures
                        </CardTitle>
                        <CardDescription>Telechargez vos factures PDF reelles Stripe</CardDescription>
                      </div>
                      <Button variant="outline" className="gap-2" onClick={openBillingPortal} disabled={billingRedirecting || !billingOverview?.hasBillingData}>
                        <Download className="h-4 w-4" />
                        Ouvrir le portail de facturation
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {billingLoading && (
                        <div className="text-sm text-muted-foreground">Chargement des factures...</div>
                      )}
                      {!billingLoading && (billingOverview?.invoices?.length ?? 0) === 0 && (
                        <div className="text-sm text-muted-foreground">Aucune facture disponible pour le moment.</div>
                      )}
                      {!billingLoading && (billingOverview?.invoices || []).map((invoice) => (
                        <div key={invoice.id} className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between">
                          <div className="space-y-1">
                            <p className="text-sm font-medium flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              {formatDate(invoice.created)}
                            </p>
                            <p className="text-sm text-muted-foreground">{invoice.number || invoice.id}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <p className="font-semibold">{formatCurrency(invoice.amountPaid ?? invoice.total, invoice.currency)}</p>
                            <Badge variant="outline" className="text-green-600 border-green-600/40">
                              {formatSubscriptionStatus(invoice.status)}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Telecharger la facture ${invoice.number || invoice.id}`}
                              disabled={!invoice.invoicePdf && !invoice.hostedInvoiceUrl}
                              onClick={() => window.open(invoice.invoicePdf || invoice.hostedInvoiceUrl || "", "_blank")}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
            {/* Cabinet Tab - Only visible for Cabinet role */}
            {userRole === "cabinet" && (
              <TabsContent value="cabinet">
                <Card>
                  <CardHeader>
                    <CardTitle>Informations du Cabinet</CardTitle>
                    <CardDescription>
                      Ces informations seront utilisées dans les documents légaux comme le Devoir de Conseil
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="cabinetCapital">Capital social (en euros)</Label>
                        <Input
                          id="cabinetCapital"
                          value={cabinetCapital}
                          onChange={(e) => setCabinetCapital(e.target.value)}
                          placeholder="10000"
                        />
                        <p className="text-xs text-muted-foreground">
                          Optionnel - Affiché comme "null" si non renseigné
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cabinetRCS">Numéro RCS</Label>
                        <Input
                          id="cabinetRCS"
                          value={cabinetRCS}
                          onChange={(e) => setCabinetRCS(e.target.value)}
                          placeholder="123 456 789 R.C.S. Paris"
                        />
                        <p className="text-xs text-muted-foreground">
                          Optionnel - Affiché comme "null" si non renseigné
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="cabinetAddress">Adresse du siège social</Label>
                      <Input
                        id="cabinetAddress"
                        value={cabinetAddress}
                        onChange={(e) => setCabinetAddress(e.target.value)}
                        placeholder="123 rue de la République, 75001 Paris"
                      />
                      <p className="text-xs text-muted-foreground">
                        Optionnel - Affiché comme "null" si non renseigné
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="cabinetOrias">Numéro ORIAS</Label>
                      <Input
                        id="cabinetOrias"
                        value={cabinetOrias}
                        onChange={(e) => setCabinetOrias(e.target.value)}
                        placeholder="12345678"
                      />
                      <p className="text-xs text-muted-foreground">
                        Optionnel - Affiché comme "null" si non renseigné
                      </p>
                    </div>

                    <Separator className="my-6" />

                    <h3 className="text-lg font-semibold">Coordonnées de contact</h3>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="cabinetEmail">Email du cabinet</Label>
                        <Input
                          id="cabinetEmail"
                          type="email"
                          value={cabinetEmail}
                          onChange={(e) => setCabinetEmail(e.target.value)}
                          placeholder="contact@cabinet.fr"
                        />
                        <p className="text-xs text-muted-foreground">
                          Optionnel - Affiché comme "null" si non renseigné
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cabinetPhone">Téléphone du cabinet</Label>
                        <Input
                          id="cabinetPhone"
                          type="tel"
                          value={cabinetPhone}
                          onChange={(e) => setCabinetPhone(e.target.value)}
                          placeholder="+33 1 23 45 67 89"
                        />
                        <p className="text-xs text-muted-foreground">
                          Optionnel - Affiché comme "null" si non renseigné
                        </p>
                      </div>
                    </div>

                    <div className="pt-4">
                      <Button
                        onClick={handleUpdateCabinet}
                        disabled={savingCabinet || !cabinetInfo}
                        className="w-full"
                      >
                        {savingCabinet ? "Enregistrement..." : "Enregistrer les informations du cabinet"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>

      {/* Modal pour les informations professionnelles complètes */}
      <ProfessionalInfoModal
        open={professionalInfoModalOpen}
        onOpenChange={(open) => {
          setProfessionalInfoModalOpen(open);
          if (!open) {
            // Recharger les données après la fermeture de la modal
            checkAuth();
          }
        }}
        userId={profile?.user_id}
        isRequired={false}
      />
    </div>
  );
};

export default Settings;





