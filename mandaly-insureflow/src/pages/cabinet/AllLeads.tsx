import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Users, TrendingUp, Star } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";

interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  status: string;
  score: number | null;
  source: string | null;
  created_at: string;
  owner_id: string;
  agent_name?: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  nouveau: { label: "Nouveau", color: "bg-gray-500/20 text-gray-300 border-gray-500/30" },
  qualifie: { label: "Qualifié", color: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  en_cours: { label: "En cours", color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30" },
  devis_envoye: { label: "Devis envoyé", color: "bg-orange-500/20 text-orange-300 border-orange-500/30" },
  a_signer: { label: "À signer", color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
  gagne: { label: "Gagné", color: "bg-green-500/20 text-green-300 border-green-500/30" },
  perdu: { label: "Perdu", color: "bg-red-500/20 text-red-300 border-red-500/30" },
};

const SOURCE_LABELS: Record<string, string> = {
  website: "Site web",
  referral: "Recommandation",
  linkedin: "LinkedIn",
  cold_call: "Appel froid",
  email: "Email",
  other: "Autre",
};

const STATUS_FILTERS = ["Tous", "nouveau", "qualifie", "en_cours", "devis_envoye", "a_signer", "gagne", "perdu"];

const AllLeads = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");

  useEffect(() => {
    fetchAllLeads();
  }, []);

  const fetchAllLeads = async () => {
    try {
      const { data, error } = await bff
        .from("leads")
        .select("id, first_name, last_name, email, phone, status, score, source, created_at, owner_id")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const leadsData = data || [];

      // Fetch agent names
      const ownerIds = [...new Set(leadsData.map(l => l.owner_id).filter(Boolean))];
      let profileMap: Record<string, string> = {};
      if (ownerIds.length > 0) {
        const { data: profiles } = await bff
          .from("profiles")
          .select("user_id, first_name, last_name")
          .in("user_id", ownerIds);
        (profiles || []).forEach(p => {
          profileMap[p.user_id] = `${p.first_name || ""} ${p.last_name || ""}`.trim();
        });
      }

      setLeads(leadsData.map(l => ({ ...l, agent_name: profileMap[l.owner_id] || "—" })));
    } catch {
      toast.error("Erreur lors du chargement des leads");
    } finally {
      setLoading(false);
    }
  };

  const filtered = leads.filter(l => {
    const matchSearch = !searchTerm ||
      `${l.first_name} ${l.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.agent_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === "Tous" || l.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const stats = {
    total: leads.length,
    gagne: leads.filter(l => l.status === "gagne").length,
    en_cours: leads.filter(l => l.status === "en_cours").length,
  };

  return (
    <div className="min-h-screen bg-[#050505] p-6 md:p-8 space-y-6">
      {/* Header */}
      <PageHeader title="Tous les Leads" subtitle="Vue cabinet — tous les agents" />

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total leads", value: stats.total, icon: Users, color: "text-[#c9a96e]" },
          { label: "En cours", value: stats.en_cours, icon: TrendingUp, color: "text-yellow-400" },
          { label: "Gagnés", value: stats.gagne, icon: Star, color: "text-green-400" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Icon className={`w-4 h-4 ${color}`} />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</span>
            </div>
            <div className={`text-2xl font-black ${color}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map(s => (
          <Button
            key={s}
            size="sm"
            variant="ghost"
            onClick={() => setStatusFilter(s)}
            className={`h-7 text-[10px] font-black uppercase tracking-wider rounded-full px-3 ${statusFilter === s
                ? "bg-[#c9a96e]/20 text-[#c9a96e] border border-[#c9a96e]/30"
                : "text-gray-500 hover:text-white border border-white/5"
              }`}
          >
            {s === "Tous" ? "Tous" : (STATUS_CONFIG[s]?.label || s)}
          </Button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" />
        <Input
          placeholder="Rechercher par nom, email, agent..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="pl-10 h-10 bg-[#0d0d0d] border-white/10 text-white placeholder:text-gray-600 focus:border-[#c9a96e]/30"
        />
      </div>

      {/* Table */}
      <div className="bg-[#0d0d0d] border border-white/5 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-600 text-sm">Chargement...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2 text-gray-600">
            <Users className="w-8 h-8 opacity-30" />
            <p className="text-sm">Aucun lead trouvé</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                {["Lead", "Contact", "Agent", "Source", "Score", "Statut", "Date"].map(h => (
                  <TableHead key={h} className="text-[10px] font-black uppercase tracking-widest text-gray-500 border-white/5">{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(lead => {
                const status = STATUS_CONFIG[lead.status] || { label: lead.status, color: "bg-gray-500/20 text-gray-300 border-gray-500/30" };
                return (
                  <TableRow key={lead.id} className="border-white/5 hover:bg-white/[0.02] transition-colors">
                    <TableCell className="font-black text-white text-sm">
                      {lead.first_name} {lead.last_name}
                    </TableCell>
                    <TableCell>
                      <div className="text-[11px] text-gray-400">{lead.email || "—"}</div>
                      <div className="text-[10px] text-gray-600">{lead.phone || "—"}</div>
                    </TableCell>
                    <TableCell className="text-[11px] text-gray-300">{lead.agent_name}</TableCell>
                    <TableCell className="text-[11px] text-gray-400">{SOURCE_LABELS[lead.source || ""] || lead.source || "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Star className="w-3 h-3 text-[#c9a96e]" />
                        <span className="text-[11px] font-black text-[#c9a96e]">{lead.score ?? 0}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-[9px] font-black border ${status.color}`}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-[10px] text-gray-500">
                      {new Date(lead.created_at).toLocaleDateString("fr-FR")}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <p className="text-[10px] text-gray-700 text-right">{filtered.length} lead{filtered.length !== 1 ? "s" : ""} affiché{filtered.length !== 1 ? "s" : ""}</p>
    </div>
  );
};

export default AllLeads;
