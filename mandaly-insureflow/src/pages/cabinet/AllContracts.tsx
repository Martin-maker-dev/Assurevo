import { useState, useEffect } from "react";
import { bff } from "@/lib/bff/client";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, FileText, TrendingUp, Euro } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";

interface Contract {
  id: string;
  contract_number: string;
  status: string;
  premium_amount: number | null;
  commission_amount: number | null;
  start_date: string | null;
  created_at: string;
  owner_id: string;
  client_name?: string;
  product_name?: string;
  company_name?: string;
  agent_name?: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  devis: { label: "Devis", color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30" },
  signe: { label: "Signé", color: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  actif: { label: "Actif", color: "bg-green-500/20 text-green-300 border-green-500/30" },
  resilie: { label: "Résilié", color: "bg-red-500/20 text-red-300 border-red-500/30" },
  expire: { label: "Expiré", color: "bg-gray-500/20 text-gray-300 border-gray-500/30" },
  en_cours: { label: "En cours", color: "bg-orange-500/20 text-orange-300 border-orange-500/30" },
};

const STATUS_FILTERS = ["Tous", "devis", "signe", "actif", "resilie", "expire", "en_cours"];

const AllContracts = () => {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");

  useEffect(() => {
    fetchAllContracts();
  }, []);

  const fetchAllContracts = async () => {
    try {
      const { data, error } = await bff
        .from("contracts")
        .select(`
          id, contract_number, status, premium_amount, commission_amount,
          start_date, created_at, owner_id,
          insurance_products(name),
          insurance_companies(name)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const contractsData = (data || []) as any[];

      // Fetch agent names
      const ownerIds = [...new Set(contractsData.map(c => c.owner_id).filter(Boolean))];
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

      setContracts(contractsData.map(c => ({
        ...c,
        product_name: c.insurance_products?.name || "—",
        company_name: c.insurance_companies?.name || "—",
        agent_name: profileMap[c.owner_id] || "—",
      })));
    } catch {
      toast.error("Erreur lors du chargement des contrats");
    } finally {
      setLoading(false);
    }
  };

  const filtered = contracts.filter(c => {
    const matchSearch = !searchTerm ||
      c.contract_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.agent_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.product_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.company_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === "Tous" || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalPremium = contracts.reduce((sum, c) => sum + (c.premium_amount || 0), 0);
  const activeCount = contracts.filter(c => c.status === "actif").length;

  const fmt = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  return (
    <div className="min-h-screen bg-[#050505] p-6 md:p-8 space-y-6">
      {/* Header */}
      <PageHeader title="Tous les Contrats" subtitle="Vue cabinet — tous les agents" />

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total contrats", value: contracts.length, icon: FileText, color: "text-[#c9a96e]", raw: true },
          { label: "Contrats actifs", value: activeCount, icon: TrendingUp, color: "text-green-400", raw: true },
          { label: "Volume annuel", value: totalPremium * 12, icon: Euro, color: "text-blue-400", raw: false },
        ].map(({ label, value, icon: Icon, color, raw }) => (
          <div key={label} className="bg-[#0d0d0d] border border-white/5 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Icon className={`w-4 h-4 ${color}`} />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</span>
            </div>
            <div className={`text-2xl font-black ${color}`}>
              {raw ? value : `${fmt(value)} €`}
            </div>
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
          placeholder="Rechercher par numéro, agent, produit, compagnie..."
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
            <FileText className="w-8 h-8 opacity-30" />
            <p className="text-sm">Aucun contrat trouvé</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                {["Numéro", "Agent", "Produit", "Compagnie", "Prime mensuelle", "Statut", "Début", "Créé le"].map(h => (
                  <TableHead key={h} className="text-[10px] font-black uppercase tracking-widest text-gray-500 border-white/5">{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(contract => {
                const status = STATUS_CONFIG[contract.status] || { label: contract.status, color: "bg-gray-500/20 text-gray-300 border-gray-500/30" };
                return (
                  <TableRow key={contract.id} className="border-white/5 hover:bg-white/[0.02] transition-colors">
                    <TableCell className="font-black text-white text-sm">{contract.contract_number || "—"}</TableCell>
                    <TableCell className="text-[11px] text-gray-300">{contract.agent_name}</TableCell>
                    <TableCell className="text-[11px] text-gray-300">{contract.product_name}</TableCell>
                    <TableCell className="text-[11px] text-gray-400">{contract.company_name}</TableCell>
                    <TableCell className="text-[11px] font-black text-[#c9a96e]">
                      {contract.premium_amount != null ? `${fmt(contract.premium_amount)} €` : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-[9px] font-black border ${status.color}`}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-[10px] text-gray-500">
                      {contract.start_date ? new Date(contract.start_date).toLocaleDateString("fr-FR") : "—"}
                    </TableCell>
                    <TableCell className="text-[10px] text-gray-500">
                      {new Date(contract.created_at).toLocaleDateString("fr-FR")}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <p className="text-[10px] text-gray-700 text-right">{filtered.length} contrat{filtered.length !== 1 ? "s" : ""} affiché{filtered.length !== 1 ? "s" : ""}</p>
    </div>
  );
};

export default AllContracts;
