import { useEffect, useState } from 'react';
import { bff } from "@/lib/bff/client";
import { resetPasswordForEmail } from '@/lib/auth';
import { getAuthRedirectBaseUrl } from '@/lib/authRedirectBase';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { User, Shield, Activity, Lock, RefreshCw, ShieldOff, UserX, UserCheck, Loader2 } from 'lucide-react';

interface UserPanelProps {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  status: string;
  role?: string;
  created_at: string;
}

interface AuditEntry {
  id: string;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  created_at: string;
  metadata: any;
}

interface UserDetailPanelProps {
  user: UserPanelProps | null;
  onClose: () => void;
  onRefresh: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  cabinet: 'Cabinet',
  manager: 'Manager',
  mandataire: 'Mandataire',
  prospecteur: 'Prospecteur',
};

const STATUS_LABELS: Record<string, { text: string; color: string }> = {
  active: { text: 'Actif', color: 'text-green-400' },
  invited: { text: 'Invité', color: 'text-yellow-400' },
  suspended: { text: 'Suspendu', color: 'text-red-400' },
  disabled: { text: 'Désactivé', color: 'text-gray-400' },
};

const PERMISSION_MATRIX: { feature: string; cabinet: string; manager: string; mandataire: string; prospecteur: string }[] = [
  { feature: 'Dashboard', cabinet: 'Complet', manager: 'Équipe', mandataire: 'Personnel', prospecteur: 'Aucun' },
  { feature: 'Leads', cabinet: 'Tous', manager: 'Équipe', mandataire: 'Propres', prospecteur: 'Propres' },
  { feature: 'Contrats', cabinet: 'Tous', manager: 'Équipe', mandataire: 'Propres', prospecteur: 'Aucun' },
  { feature: 'Bordereaux', cabinet: 'Tous', manager: 'Équipe', mandataire: 'Propres', prospecteur: 'Aucun' },
  { feature: 'Commissions', cabinet: 'Admin', manager: 'Lecture', mandataire: 'Lecture', prospecteur: 'Aucun' },
  { feature: 'Utilisateurs', cabinet: 'Admin', manager: 'Lecture', mandataire: 'Aucun', prospecteur: 'Aucun' },
  { feature: 'Équipes', cabinet: 'Admin', manager: 'Lecture', mandataire: 'Aucun', prospecteur: 'Aucun' },
  { feature: 'Expert IA', cabinet: 'Oui', manager: 'Oui', mandataire: 'Oui', prospecteur: 'Oui' },
];

function getAccessColor(level: string) {
  if (level === 'Admin' || level === 'Complet' || level === 'Tous') return 'text-green-400';
  if (level === 'Aucun') return 'text-gray-600';
  return 'text-yellow-400';
}

export function UserDetailPanel({ user, onClose, onRefresh }: UserDetailPanelProps) {
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [disableConfirm, setDisableConfirm] = useState(false);

  useEffect(() => {
    if (user?.user_id) {
      fetchAuditLogs(user.user_id);
    }
  }, [user?.user_id]);

  const fetchAuditLogs = async (userId: string) => {
    setLoadingLogs(true);
    try {
      const { data } = await bff
        .from('audit_log')
        .select('id, action, resource_type, resource_id, created_at, metadata')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      setAuditLogs((data || []) as AuditEntry[]);
    } catch {
      // audit_log might not be accessible — silently fail
    } finally {
      setLoadingLogs(false);
    }
  };

  const updateStatus = async (status: string) => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await bff
        .from('profiles')
        .update({ status } as any)
        .eq('id', user.id);
      if (error) throw error;
      toast.success(`Statut mis à jour : ${STATUS_LABELS[status]?.text}`);
      onRefresh();
      onClose();
    } catch {
      toast.error('Erreur lors de la mise à jour du statut');
    } finally {
      setSaving(false);
      setDisableConfirm(false);
    }
  };

  const handleResetPassword = async () => {
    if (!user) return;
    try {
      await resetPasswordForEmail(user.email, `${getAuthRedirectBaseUrl()}/reset-password`);
      toast.success(`Email de réinitialisation envoyé à ${user.email}`);
    } catch {
      toast.error("Erreur lors de l'envoi");
    }
  };

  if (!user) return null;

  const role = user.role || 'mandataire';
  const statusInfo = STATUS_LABELS[user.status] || STATUS_LABELS.active;

  return (
    <>
      <Sheet open={!!user} onOpenChange={() => onClose()}>
        <SheetContent
          side="right"
          className="w-full sm:w-[520px] bg-[#0d0d0d] border-l border-white/10 text-white p-0 overflow-y-auto"
        >
          <SheetHeader className="p-6 pb-0 border-b border-white/5">
            <div className="flex items-center gap-4 pb-4">
              <div className="w-12 h-12 rounded-2xl bg-[#c9a96e]/10 border border-[#c9a96e]/20 flex items-center justify-center text-[#c9a96e] font-black text-lg">
                {(user.first_name?.[0] || '?').toUpperCase()}
              </div>
              <div>
                <SheetTitle className="text-white font-black text-base">
                  {user.first_name} {user.last_name}
                </SheetTitle>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-gray-500">{ROLE_LABELS[role] || role}</span>
                  <span className="text-gray-700">·</span>
                  <span className={`text-[10px] font-black ${statusInfo.color}`}>{statusInfo.text}</span>
                </div>
              </div>
            </div>
          </SheetHeader>

          <Tabs defaultValue="profil" className="flex-1">
            <TabsList className="w-full bg-transparent border-b border-white/5 rounded-none h-auto p-0 px-6">
              {[
                { value: 'profil', label: 'Profil', icon: User },
                { value: 'permissions', label: 'Permissions', icon: Shield },
                { value: 'activite', label: 'Activité', icon: Activity },
                { value: 'securite', label: 'Sécurité', icon: Lock },
              ].map(({ value, label, icon: Icon }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="text-[10px] font-black uppercase tracking-widest py-3 px-4 rounded-none border-b-2 border-transparent data-[state=active]:border-[#c9a96e] data-[state=active]:text-white text-gray-500 bg-transparent"
                >
                  <Icon className="w-3 h-3 mr-1.5" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* ── PROFIL ── */}
            <TabsContent value="profil" className="p-6 space-y-4">
              {[
                { label: 'Prénom', value: user.first_name || '—' },
                { label: 'Nom', value: user.last_name || '—' },
                { label: 'Email', value: user.email || '—' },
                { label: 'Rôle', value: ROLE_LABELS[role] || role },
                { label: 'Statut', value: statusInfo.text },
                { label: 'Membre depuis', value: new Date(user.created_at).toLocaleDateString('fr-FR') },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-start justify-between py-2 border-b border-white/[0.04]">
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{label}</span>
                  <span className="text-[11px] text-white font-medium text-right max-w-[60%]">{value}</span>
                </div>
              ))}
            </TabsContent>

            {/* ── PERMISSIONS ── */}
            <TabsContent value="permissions" className="p-6">
              <p className="text-[9px] text-gray-600 uppercase tracking-widest font-black mb-4">
                Matrice d'accès — Rôle : {ROLE_LABELS[role] || role}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="pb-2 text-[9px] font-black text-gray-500 uppercase tracking-widest pr-4">Fonctionnalité</th>
                      <th className="pb-2 text-[9px] font-black text-gray-500 uppercase tracking-widest text-center">Accès</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {PERMISSION_MATRIX.map((row) => {
                      const access = row[role as keyof typeof row] as string || 'Aucun';
                      return (
                        <tr key={row.feature}>
                          <td className="py-2 pr-4 text-[11px] text-gray-300">{row.feature}</td>
                          <td className={`py-2 text-center text-[10px] font-black ${getAccessColor(access)}`}>{access}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            {/* ── ACTIVITÉ ── */}
            <TabsContent value="activite" className="p-6">
              {loadingLogs ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-gray-600" />
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2 text-gray-600">
                  <Activity className="w-8 h-8 opacity-30" />
                  <p className="text-xs">Aucune activité enregistrée</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-black text-white">{log.action}</div>
                          {log.resource_type && (
                            <div className="text-[9px] text-gray-500 mt-0.5">
                              {log.resource_type}{log.resource_id ? ` · ${log.resource_id.slice(0, 8)}…` : ''}
                            </div>
                          )}
                        </div>
                        <span className="text-[9px] text-gray-600 flex-shrink-0">
                          {new Date(log.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ── SÉCURITÉ ── */}
            <TabsContent value="securite" className="p-6 space-y-3">
              <p className="text-[9px] text-gray-600 uppercase tracking-widest font-black mb-4">
                Actions de sécurité
              </p>

              <Button
                onClick={handleResetPassword}
                variant="outline"
                className="w-full justify-start gap-3 border-white/10 text-gray-300 hover:text-white hover:bg-white/5 h-11 text-[11px] font-black"
              >
                <RefreshCw className="w-4 h-4" />
                Réinitialiser le mot de passe
                <span className="text-[9px] text-gray-600 ml-auto font-normal">Email envoyé à {user.email}</span>
              </Button>

              {(user.status === 'active' || user.status === 'invited') && (
                <Button
                  onClick={() => updateStatus('suspended')}
                  disabled={saving}
                  variant="outline"
                  className="w-full justify-start gap-3 border-yellow-500/20 text-yellow-400 hover:bg-yellow-500/10 h-11 text-[11px] font-black"
                >
                  <ShieldOff className="w-4 h-4" />
                  Suspendre l'accès
                </Button>
              )}

              {user.status === 'suspended' && (
                <Button
                  onClick={() => updateStatus('active')}
                  disabled={saving}
                  variant="outline"
                  className="w-full justify-start gap-3 border-green-500/20 text-green-400 hover:bg-green-500/10 h-11 text-[11px] font-black"
                >
                  <UserCheck className="w-4 h-4" />
                  Réactiver l'accès
                </Button>
              )}

              {user.status === 'disabled' && (
                <Button
                  onClick={() => updateStatus('active')}
                  disabled={saving}
                  variant="outline"
                  className="w-full justify-start gap-3 border-green-500/20 text-green-400 hover:bg-green-500/10 h-11 text-[11px] font-black"
                >
                  <UserCheck className="w-4 h-4" />
                  Réactiver le compte
                </Button>
              )}

              {user.status !== 'disabled' && (
                <Button
                  onClick={() => setDisableConfirm(true)}
                  disabled={saving}
                  variant="outline"
                  className="w-full justify-start gap-3 border-red-500/20 text-red-400 hover:bg-red-500/10 h-11 text-[11px] font-black"
                >
                  <UserX className="w-4 h-4" />
                  Désactiver le compte
                </Button>
              )}
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      {/* Disable confirmation */}
      <AlertDialog open={disableConfirm} onOpenChange={setDisableConfirm}>
        <AlertDialogContent className="bg-[#111] border border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Désactiver le compte</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400 text-xs">
              {user.first_name} {user.last_name} ne pourra plus se connecter.
              Ses données seront conservées. Cette action peut être annulée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/10 text-gray-400 bg-transparent hover:text-white">Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => updateStatus('disabled')}
              disabled={saving}
              className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
            >
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Désactiver'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
