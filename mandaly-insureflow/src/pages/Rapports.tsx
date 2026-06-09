import { useState, useEffect, useCallback, useMemo } from "react";
import { bff } from "@/lib/bff/client";
import { endOfDay, endOfMonth, startOfDay, startOfMonth } from "date-fns";
import { getUserWithError } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { useFilteredUserIds } from "@/hooks/useFilteredUserId";
import DateRangePicker, { type DateRange } from "@/components/dashboard/DateRangePicker";
import {
  Download, TrendingUp, FileText, Users, Euro,
  BarChart2, Star, LayoutGrid,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar
} from "recharts";
import { PageHeader } from "@/components/PageHeader";

const TABS = [
  { id: "overview", label: "Vue d'ensemble", icon: BarChart2 },
  { id: "leads", label: "Leads", icon: Users },
  { id: "contrats", label: "Contrats", icon: FileText },
  { id: "commissions", label: "Commissions", icon: Euro },
];

const STATUS_COLORS: Record<string, string> = {
  nouveau: "#6b7280", qualifie: "#3b82f6", en_cours: "#c9a96e",
  devis_envoye: "#f97316", a_signer: "#8b5cf6", gagne: "#22c55e", perdu: "#ef4444",
};

const MONTHS_FR = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

interface LeadRow {
  id: string;
  owner_id: string | null;
  status: string;
  score: number | null;
  source: string | null;
  created_at: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
}

interface ContractRow {
  id: string;
  owner_id: string | null;
  status: string;
  premium_amount: string | number | null;
  commission_amount: string | number | null;
  commission_paid: boolean;
  created_at: string;
  start_date: string | null;
  end_date: string | null;
  contract_number: string | null;
  lead: { first_name: string | null; last_name: string | null } | null;
  product: { name: string | null } | null;
  company: { name: string | null } | null;
}

function downloadCSV(filename: string, rows: Array<Array<string | number>>) {
  const BOM = "\uFEFF";
  const csv = BOM + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Rapports() {
  const [activeTab, setActiveTab] = useState("overview");
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const now = new Date();
    return {
      start: startOfMonth(now),
      end: endOfMonth(now),
    };
  });

  const { userIds, loading: idsLoading, userRole } = useFilteredUserIds();

  /** Cabinet-only: per-team auth user ids (members with team_id + designated manager). */
  const [cabinetTeamRows, setCabinetTeamRows] = useState<
    Array<{ teamId: string; name: string; managerLabel: string; memberUserIds: string[] }>
  >([]);

  const periodRange = {
    startIso: startOfDay(dateRange.start).toISOString(),
    endIso: endOfDay(dateRange.end).toISOString(),
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: leadsData }, { data: contractsData }] = await Promise.all([
        bff.from("leads").select("id, owner_id, status, score, source, created_at, first_name, last_name, email").in("owner_id", userIds).gte("created_at", periodRange.startIso).lte("created_at", periodRange.endIso),
        bff.from("contracts").select("id, owner_id, status, premium_amount, commission_amount, commission_paid, created_at, start_date, end_date, contract_number, lead:leads(first_name, last_name), product:insurance_products(name), company:insurance_companies(name)").in("owner_id", userIds).gte("created_at", periodRange.startIso).lte("created_at", periodRange.endIso),
      ]);

      setLeads((leadsData || []) as LeadRow[]);
      setContracts((contractsData || []) as ContractRow[]);
    } catch {
      toast.error("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  }, [periodRange.endIso, periodRange.startIso, userIds]);

  useEffect(() => {
    if (!idsLoading && userIds.length > 0) {
      void fetchData();
    }
  }, [fetchData, idsLoading, userIds.length]);

  useEffect(() => {
    if (activeTab === "equipes" && userRole !== "cabinet") {
      setActiveTab("overview");
    }
  }, [activeTab, userRole]);

  useEffect(() => {
    if (idsLoading || userRole !== "cabinet") {
      if (userRole !== "cabinet") setCabinetTeamRows([]);
      return;
    }

    (async () => {
      try {
        const { data: authData } = await getUserWithError();
        const user = authData?.user;
        if (!user) return;

        const { data: profile } = await bff
          .from("profiles")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!profile?.id) return;

        const { data: membership } = await bff
          .from("profile_memberships")
          .select("cabinet_id")
          .eq("profile_id", profile.id)
          .limit(1)
          .maybeSingle();

        const cabinetId = membership?.cabinet_id as string | undefined;
        if (!cabinetId) return;

        const [{ data: teams }, { data: memberships }] = await Promise.all([
          bff
            .from("teams")
            .select("id, name, manager_id")
            .eq("cabinet_id", cabinetId)
            .order("name", { ascending: true }),
          bff
            .from("profile_memberships")
            .select("profile_id, team_id")
            .eq("cabinet_id", cabinetId)
            .not("team_id", "is", null),
        ]);

        const profileIdsNeeded = new Set<string>();
        for (const m of memberships || []) {
          if (m.team_id && m.profile_id) profileIdsNeeded.add(m.profile_id as string);
        }
        for (const t of teams || []) {
          if (t.manager_id) profileIdsNeeded.add(t.manager_id as string);
        }

        const ids = [...profileIdsNeeded];
        const emptyTeams = (teams || []).map((t: { id: string; name: string; manager_id: string | null }) => ({
          teamId: t.id,
          name: t.name,
          managerLabel: "—" as string,
          memberUserIds: [] as string[],
        }));

        if (ids.length === 0) {
          setCabinetTeamRows(emptyTeams);
          return;
        }

        const { data: profiles } = await bff
          .from("profiles")
          .select("id, user_id, first_name, last_name")
          .in("id", ids);

        const profileToUser = new Map(
          (profiles || []).map((p: { id: string; user_id: string }) => [p.id, p.user_id])
        );
        const profileToName = new Map(
          (profiles || []).map((p: { id: string; first_name: string | null; last_name: string | null }) => [
            p.id,
            `${p.first_name || ""} ${p.last_name || ""}`.trim() || "—",
          ])
        );

        const rows = (teams || []).map((t: { id: string; name: string; manager_id: string | null }) => {
          const memberUserIdSet = new Set<string>();
          for (const m of memberships || []) {
            if (m.team_id === t.id && m.profile_id) {
              const uid = profileToUser.get(m.profile_id as string);
              if (uid) memberUserIdSet.add(uid);
            }
          }
          if (t.manager_id) {
            const uid = profileToUser.get(t.manager_id as string);
            if (uid) memberUserIdSet.add(uid);
          }
          const managerLabel = t.manager_id
            ? profileToName.get(t.manager_id as string) || "—"
            : "—";
          return {
            teamId: t.id,
            name: t.name,
            managerLabel,
            memberUserIds: Array.from(memberUserIdSet),
          };
        });

        setCabinetTeamRows(rows);
      } catch (e) {
        console.error("cabinet team reporting context", e);
      }
    })();
  }, [idsLoading, userRole]);

  const visibleTabs = useMemo(() => {
    if (userRole === "cabinet") {
      return [...TABS, { id: "equipes", label: "Équipes", icon: LayoutGrid }];
    }
    return TABS;
  }, [userRole]);

  const equipeStats = useMemo(() => {
    return cabinetTeamRows.map((row) => {
      const uidSet = new Set(row.memberUserIds);
      const tLeads = leads.filter((l) => l.owner_id && uidSet.has(l.owner_id));
      const tContracts = contracts.filter((c) => c.owner_id && uidSet.has(c.owner_id));
      const volume = tContracts.reduce((s, c) => s + (Number(c.premium_amount) || 0), 0);
      const commissions = tContracts.reduce((s, c) => s + (Number(c.commission_amount) || 0), 0);
      const signedCount = tContracts.filter((c) => c.status === "bulletin_signe").length;
      return {
        ...row,
        leadsCount: tLeads.length,
        contractsCount: tContracts.length,
        signedCount,
        volume,
        commissions,
      };
    });
  }, [cabinetTeamRows, leads, contracts]);

  const equipeChartData = useMemo(
    () =>
      equipeStats.map((s) => ({
        name: s.name.length > 14 ? `${s.name.slice(0, 12)}…` : s.name,
        leads: s.leadsCount,
        volume: s.volume,
      })),
    [equipeStats]
  );

  // ── Computed stats ────────────────────────────────────────────────────────
  const totalVolume = contracts.reduce((s, c) => s + (Number(c.premium_amount) || 0), 0);
  const totalCommissions = contracts.reduce((s, c) => s + (Number(c.commission_amount) || 0), 0);
  const paidCommissions = contracts.filter(c => c.commission_paid).reduce((s, c) => s + (Number(c.commission_amount) || 0), 0);
  const conversionRate = leads.length > 0 ? Math.round((leads.filter(l => l.status === "gagne").length / leads.length) * 100) : 0;

  const monthlyLeads = Array.from({ length: 12 }, (_, i) => ({
    month: MONTHS_FR[i],
    total: leads.filter(l => new Date(l.created_at).getMonth() === i).length,
    gagnes: leads.filter(l => new Date(l.created_at).getMonth() === i && l.status === "gagne").length,
  }));

  const monthlyContracts = Array.from({ length: 12 }, (_, i) => ({
    month: MONTHS_FR[i],
    volume: contracts.filter(c => new Date(c.created_at).getMonth() === i).reduce((s, c) => s + (Number(c.premium_amount) || 0), 0),
    commissions: contracts.filter(c => new Date(c.created_at).getMonth() === i).reduce((s, c) => s + (Number(c.commission_amount) || 0), 0),
  }));

  const leadsByStatus = (Object.entries(
    leads.reduce((acc, l) => { acc[l.status] = (acc[l.status] || 0) + 1; return acc; }, {} as Record<string, number>)
  ) as Array<[string, number]>).map(([name, value]) => ({ name, value }));

  const leadsBySource = (Object.entries(
    leads.reduce((acc, l) => { const s = l.source || "autre"; acc[s] = (acc[s] || 0) + 1; return acc; }, {} as Record<string, number>)
  ) as Array<[string, number]>).map(([name, value]) => ({ name, value }));

  const fmt = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtEur = (n: number) => `${fmt(n)} €`;

  const PIE_COLORS = ["#c9a96e", "#3b82f6", "#22c55e", "#c9a96e", "#8b5cf6", "#ef4444", "#6b7280"];

  const kpis = [
    { label: "Leads générés", value: leads.length, icon: Users, color: "text-[#c9a96e]" },
    { label: "Contrats signés", value: contracts.filter(c => c.status === "bulletin_signe").length, icon: FileText, color: "text-green-400" },
    { label: "Volume total", value: fmtEur(totalVolume), icon: Euro, color: "text-blue-400" },
    { label: "Commissions", value: fmtEur(totalCommissions), icon: TrendingUp, color: "text-purple-400" },
    { label: "Taux de conv.", value: `${conversionRate}%`, icon: Star, color: "text-yellow-400" },
    { label: "Commissions payées", value: fmtEur(paidCommissions), icon: Euro, color: "text-green-400" },
  ];

  // ── CSV exports ───────────────────────────────────────────────────────────
  const exportLeadsCSV = () => {
    downloadCSV(`leads_${dateRange.start.toISOString().slice(0, 10)}_${dateRange.end.toISOString().slice(0, 10)}.csv`, [
      ["Prénom", "Nom", "Email", "Statut", "Source", "Score", "Date création"],
      ...leads.map(l => [l.first_name, l.last_name, l.email, l.status, l.source || "", l.score ?? 0, new Date(l.created_at).toLocaleDateString("fr-FR")]),
    ]);
    toast.success("Export CSV leads téléchargé");
  };

  const exportContractsCSV = () => {
    downloadCSV(`contrats_${dateRange.start.toISOString().slice(0, 10)}_${dateRange.end.toISOString().slice(0, 10)}.csv`, [
      ["Numéro", "Client", "Produit", "Compagnie", "Prime mensuelle", "Commission", "Payée", "Statut", "Date début", "Date échéance", "Date création"],
      ...contracts.map(c => [
        c.contract_number || "",
        `${c.lead?.first_name || ""} ${c.lead?.last_name || ""}`.trim(),
        c.product?.name || "",
        c.company?.name || "",
        Number(c.premium_amount) || 0,
        Number(c.commission_amount) || 0,
        c.commission_paid ? "Oui" : "Non",
        c.status,
        c.start_date ? new Date(c.start_date).toLocaleDateString("fr-FR") : "",
        c.end_date ? new Date(c.end_date).toLocaleDateString("fr-FR") : "",
        new Date(c.created_at).toLocaleDateString("fr-FR"),
      ]),
    ]);
    toast.success("Export CSV contrats téléchargé");
  };

  const tooltipStyle = { backgroundColor: "#111", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#fff", fontSize: 11 };

  return (
    <div className="min-h-screen bg-[#050505] p-6 md:p-8 space-y-6">
      {/* Header */}
      <PageHeader title="Reporting" subtitle="Analyse de performance" />

      <div className="flex items-center justify-end gap-2 flex-wrap">
        <DateRangePicker dateRange={dateRange} onDateRangeChange={setDateRange} />
        <Button onClick={exportLeadsCSV} size="sm" variant="outline" className="h-8 gap-1.5 border-white/10 text-gray-400 hover:text-white text-[10px] font-black">
          <Download className="w-3 h-3" /> Leads CSV
        </Button>
        <Button onClick={exportContractsCSV} size="sm" variant="outline" className="h-8 gap-1.5 border-white/10 text-gray-400 hover:text-white text-[10px] font-black">
          <Download className="w-3 h-3" /> Contrats CSV
        </Button>
      </div>

      {/* Tabs (Équipes only for rôle cabinet) */}
      <div className="flex gap-1 border-b border-white/5 flex-wrap">
        {visibleTabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest border-b-2 transition-colors ${activeTab === id ? "border-[#c9a96e] text-white" : "border-transparent text-gray-500 hover:text-white"
              }`}
          >
            <Icon className="w-3 h-3" />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-gray-600 text-sm">Chargement...</div>
      ) : (
        <>
          {/* ── OVERVIEW ── */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* KPI grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {kpis.map(({ label, value, icon: Icon, color }) => (
                  <div key={label} className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className={`w-4 h-4 ${color}`} />
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</span>
                    </div>
                    <div className={`text-xl font-black ${color}`}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Monthly charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
                  <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">Leads par mois</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={monthlyLeads} barSize={8}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="total" fill="#c9a96e" opacity={0.6} radius={[3, 3, 0, 0]} name="Total" />
                      <Bar dataKey="gagnes" fill="#22c55e" radius={[3, 3, 0, 0]} name="Gagnés" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
                  <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">Volume & commissions par mois</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={monthlyContracts}>
                      <defs>
                        <linearGradient id="gVol" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#c9a96e" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#c9a96e" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gComm" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: number | string) => `${fmt(Number(v) || 0)} €`} />
                      <Area type="monotone" dataKey="volume" stroke="#c9a96e" fill="url(#gVol)" strokeWidth={2} name="Volume" />
                      <Area type="monotone" dataKey="commissions" stroke="#8b5cf6" fill="url(#gComm)" strokeWidth={2} name="Commissions" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Pie charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
                  <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">Leads par statut</div>
                  <div className="flex items-center gap-4">
                    <ResponsiveContainer width={140} height={140}>
                      <PieChart>
                        <Pie data={leadsByStatus} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" paddingAngle={2}>
                          {leadsByStatus.map((entry, i) => (
                            <Cell key={i} fill={STATUS_COLORS[entry.name] || PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-1.5 flex-1">
                      {leadsByStatus.map((entry, i) => (
                        <div key={entry.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[entry.name] || PIE_COLORS[i % PIE_COLORS.length] }} />
                            <span className="text-[9px] text-gray-400">{entry.name}</span>
                          </div>
                          <span className="text-[9px] font-black text-white">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
                  <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">Leads par source</div>
                  <div className="flex items-center gap-4">
                    <ResponsiveContainer width={140} height={140}>
                      <PieChart>
                        <Pie data={leadsBySource} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" paddingAngle={2}>
                          {leadsBySource.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-1.5 flex-1">
                      {leadsBySource.map((entry, i) => (
                        <div key={entry.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                            <span className="text-[9px] text-gray-400">{entry.name}</span>
                          </div>
                          <span className="text-[9px] font-black text-white">{entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── LEADS ── */}
          {activeTab === "leads" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="text-[11px] text-gray-400">{leads.length} lead{leads.length !== 1 ? "s" : ""} sur la période</div>
                <Button onClick={exportLeadsCSV} size="sm" className="h-8 gap-1.5 bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/20 hover:bg-[#c9a96e]/30 text-[10px] font-black">
                  <Download className="w-3 h-3" /> Exporter CSV
                </Button>
              </div>
              <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      {["Lead", "Email", "Statut", "Source", "Score", "Date"].map(h => (
                        <TableHead key={h} className="text-[10px] font-black uppercase tracking-widest text-gray-500 border-white/5">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map(l => (
                      <TableRow key={l.id} className="border-white/5 hover:bg-white/[0.02]">
                        <TableCell className="font-black text-white text-sm">{l.first_name} {l.last_name}</TableCell>
                        <TableCell className="text-[11px] text-gray-400">{l.email || "—"}</TableCell>
                        <TableCell>
                          <Badge className="text-[9px] font-black border border-white/10 bg-white/5 text-gray-300">{l.status}</Badge>
                        </TableCell>
                        <TableCell className="text-[11px] text-gray-400">{l.source || "—"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Star className="w-3 h-3 text-[#c9a96e]" />
                            <span className="text-[11px] font-black text-[#c9a96e]">{l.score ?? 0}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-[10px] text-gray-500">{new Date(l.created_at).toLocaleDateString("fr-FR")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* ── CONTRATS ── */}
          {activeTab === "contrats" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="text-[11px] text-gray-400">{contracts.length} contrat{contracts.length !== 1 ? "s" : ""} — Volume : {fmtEur(totalVolume)}</div>
                <Button onClick={exportContractsCSV} size="sm" className="h-8 gap-1.5 bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/20 hover:bg-[#c9a96e]/30 text-[10px] font-black">
                  <Download className="w-3 h-3" /> Exporter CSV
                </Button>
              </div>
              <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      {["Numéro", "Client", "Produit", "Compagnie", "Prime", "Commission", "Statut", "Échéance"].map(h => (
                        <TableHead key={h} className="text-[10px] font-black uppercase tracking-widest text-gray-500 border-white/5">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contracts.map(c => (
                      <TableRow key={c.id} className="border-white/5 hover:bg-white/[0.02]">
                        <TableCell className="font-black text-white text-[11px]">{c.contract_number || "—"}</TableCell>
                        <TableCell className="text-[11px] text-gray-300">{c.lead?.first_name} {c.lead?.last_name}</TableCell>
                        <TableCell className="text-[11px] text-gray-400">{c.product?.name || "—"}</TableCell>
                        <TableCell className="text-[11px] text-gray-400">{c.company?.name || "—"}</TableCell>
                        <TableCell className="text-[11px] font-black text-[#c9a96e]">{fmtEur(Number(c.premium_amount) || 0)}</TableCell>
                        <TableCell className="text-[11px] text-purple-400">{fmtEur(Number(c.commission_amount) || 0)}</TableCell>
                        <TableCell>
                          <Badge className="text-[9px] font-black border border-white/10 bg-white/5 text-gray-300">{c.status}</Badge>
                        </TableCell>
                        <TableCell className="text-[10px] text-gray-500">
                          {c.end_date ? new Date(c.end_date).toLocaleDateString("fr-FR") : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* ── COMMISSIONS ── */}
          {activeTab === "commissions" && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Total brut", value: fmtEur(totalCommissions), color: "text-[#c9a96e]" },
                  { label: "Payées", value: fmtEur(paidCommissions), color: "text-green-400" },
                  { label: "En attente", value: fmtEur(totalCommissions - paidCommissions), color: "text-yellow-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
                    <div className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">{label}</div>
                    <div className={`text-xl font-black ${color}`}>{value}</div>
                  </div>
                ))}
              </div>

              <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
                <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">Commissions par mois</div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={monthlyContracts} barSize={10}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number | string) => `${fmt(Number(v) || 0)} €`} />
                    <Bar dataKey="commissions" fill="#8b5cf6" radius={[3, 3, 0, 0]} name="Commissions" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-white/5 flex justify-between items-center">
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Détail par contrat</span>
                  <Button onClick={exportContractsCSV} size="sm" className="h-7 gap-1 bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/20 hover:bg-[#c9a96e]/30 text-[9px] font-black">
                    <Download className="w-2.5 h-2.5" /> CSV
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      {["Contrat", "Client", "Commission", "Payée", "Date"].map(h => (
                        <TableHead key={h} className="text-[10px] font-black uppercase tracking-widest text-gray-500 border-white/5">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contracts.filter(c => (Number(c.commission_amount) || 0) > 0).map(c => (
                      <TableRow key={c.id} className="border-white/5 hover:bg-white/[0.02]">
                        <TableCell className="font-black text-white text-[11px]">{c.contract_number || "—"}</TableCell>
                        <TableCell className="text-[11px] text-gray-300">{c.lead?.first_name} {c.lead?.last_name}</TableCell>
                        <TableCell className="text-[11px] font-black text-purple-400">{fmtEur(Number(c.commission_amount) || 0)}</TableCell>
                        <TableCell>
                          <Badge className={`text-[9px] font-black border ${c.commission_paid ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"}`}>
                            {c.commission_paid ? "Payée" : "En attente"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[10px] text-gray-500">{new Date(c.created_at).toLocaleDateString("fr-FR")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {activeTab === "equipes" && userRole === "cabinet" && (
            <div className="space-y-6">
              <p className="text-[11px] text-gray-500">
                Agregats sur la periode selectionnee : leads et contrats dont le proprietaire appartient a l&apos;equipe (membres + manager designe).
              </p>

              {equipeChartData.length > 0 && (
                <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-5">
                  <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-4">
                    Leads et volume par equipe
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={equipeChartData} barSize={14}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="left" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar yAxisId="left" dataKey="leads" fill="#c9a96e" opacity={0.85} radius={[3, 3, 0, 0]} name="Leads" />
                      <Bar yAxisId="right" dataKey="volume" fill="#3b82f6" opacity={0.6} radius={[3, 3, 0, 0]} name="Volume" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      {["Équipe", "Manager", "Effectif", "Leads", "Contrats", "Signés", "Volume", "Commissions"].map((h) => (
                        <TableHead key={h} className="text-[10px] font-black uppercase tracking-widest text-gray-500 border-white/5">
                          {h}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {equipeStats.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-gray-600 text-sm">
                          Aucune equipe dans ce cabinet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      equipeStats.map((s) => (
                        <TableRow key={s.teamId} className="border-white/5 hover:bg-white/[0.02]">
                          <TableCell className="font-black text-white text-[11px]">{s.name}</TableCell>
                          <TableCell className="text-[11px] text-gray-400">{s.managerLabel}</TableCell>
                          <TableCell className="text-[11px] text-gray-500">{s.memberUserIds.length}</TableCell>
                          <TableCell className="text-[11px] text-[#c9a96e] font-black">{s.leadsCount}</TableCell>
                          <TableCell className="text-[11px] text-gray-300">{s.contractsCount}</TableCell>
                          <TableCell className="text-[11px] text-green-400/90">{s.signedCount}</TableCell>
                          <TableCell className="text-[11px] font-black text-blue-300">{fmtEur(s.volume)}</TableCell>
                          <TableCell className="text-[11px] font-black text-purple-300">{fmtEur(s.commissions)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
