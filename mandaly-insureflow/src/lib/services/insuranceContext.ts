import { bff } from "@/lib/bff/client";

// Types pour le contexte métier
export interface UserStats {
  conversionRate: number;
  topProducts: string[];
  totalContracts: number;
  totalLeads: number;
  signedContracts: number;
}

export interface ProductInfo {
  id: string;
  name: string;
  category: string;
  categoryCode: string;
  company: string;
  description: string | null;
}

export interface LeadContext {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  mainNeed: string | null;
  profession: string | null;
  maritalStatus: string | null;
  childrenCount: number | null;
  annualRevenue: number | null;
  professionalStatus: string | null;
  needComment: string | null;
  score: number;
}

export interface UserProfile {
  role: string;
  orias?: string | null;
  formeJuridique?: string | null;
  raisonSociale?: string | null;
}

export interface InsuranceContext {
  user: UserProfile;
  products: ProductInfo[];
  stats: UserStats;
  currentLead?: LeadContext;
}

/**
 * Récupère le contexte métier complet pour enrichir l'Expert IA
 * @param userId - ID de l'utilisateur authentifié
 * @param leadId - ID du lead sélectionné (optionnel)
 * @param scopedProfileIds - IDs de profils accessibles selon le rôle (optionnel, pour manager/cabinet)
 * @returns Contexte métier enrichi
 */
export async function getInsuranceContext(
  userId: string,
  leadId?: string | null,
  scopedProfileIds?: string[]
): Promise<InsuranceContext | null> {
  try {
    // 1. Récupérer le profil et rôle utilisateur
    const { data: userRole } = await bff
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .single();

    const { data: profile } = await bff
      .from("profiles")
      .select("orias_number, forme_juridique, raison_sociale")
      .eq("user_id", userId)
      .single();

    // 2. Récupérer les produits actifs (top 5 par catégorie)
    const { data: products } = await bff
      .from("insurance_products")
      .select(`
        id,
        name,
        description,
        category:insurance_categories(name, code),
        company:insurance_companies(name)
      `)
      .eq("is_active", true)
      .limit(15);

    // 3. Calculer les statistiques utilisateur
    const { data: leads } = await bff
      .from("leads")
      .select("id, status")
      .eq("owner_id", userId);

    const { data: contracts } = await bff
      .from("contracts")
      .select(`
        id,
        status,
        product_id,
        insurance_products(name)
      `);
    if (ownerIds) {
      contractsQuery = contractsQuery.in("owner_id", ownerIds);
    } else {
      contractsQuery = contractsQuery.eq("owner_id", userId);
    }
    const { data: contracts } = await contractsQuery;

    // Calculer taux de conversion
    const totalLeads = leads?.length || 0;
    const signedContracts = contracts?.filter(
      (c) => c.status === "bulletin_signe" || c.status === "actif"
    ).length || 0;
    const conversionRate = totalLeads > 0
      ? Math.round((signedContracts / totalLeads) * 100)
      : 0;

    // Top 3 produits vendus
    const productCounts: { [key: string]: number } = {};
    contracts?.forEach((contract) => {
      const productName = (contract.insurance_products as any)?.name;
      if (productName) {
        productCounts[productName] = (productCounts[productName] || 0) + 1;
      }
    });

    const topProducts = Object.entries(productCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([name]) => name);

    // 4. Si leadId fourni, récupérer les données du lead
    let currentLead: LeadContext | undefined;
    if (leadId) {
      const { data: leadData } = await bff
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .single();

      if (leadData) {
        currentLead = {
          id: leadData.id,
          name: `${leadData.first_name || ""} ${leadData.last_name || ""}`.trim(),
          email: leadData.email,
          phone: leadData.phone,
          status: leadData.status || "nouveau",
          mainNeed: leadData.main_need,
          profession: leadData.profession,
          maritalStatus: leadData.marital_status,
          childrenCount: leadData.children_count,
          annualRevenue: leadData.annual_revenue,
          professionalStatus: leadData.professional_status,
          needComment: leadData.need_comment,
          score: leadData.score || 0,
        };
      }
    }

    // 5. Construire le contexte complet
    const context: InsuranceContext = {
      user: {
        role: userRole?.role || "mandataire",
        orias: profile?.orias_number,
        formeJuridique: profile?.forme_juridique,
        raisonSociale: profile?.raison_sociale,
      },
      products: (products || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        category: p.category?.name || "Non catégorisé",
        categoryCode: p.category?.code || "autre",
        company: p.company?.name || "Compagnie inconnue",
        description: p.description,
      })),
      stats: {
        conversionRate,
        topProducts,
        totalContracts: contracts?.length || 0,
        totalLeads,
        signedContracts,
      },
      currentLead,
    };

    return context;
  } catch (error) {
    console.error("Erreur lors de la récupération du contexte métier:", error);
    return null;
  }
}

/**
 * Formate le contexte pour l'envoyer à l'Edge Function
 * @param context - Contexte métier complet
 * @returns Contexte sérialisé pour l'API
 */
export function serializeContext(context: InsuranceContext): any {
  return {
    user: {
      role: context.user.role,
      orias: context.user.orias || "Non renseigné",
      formeJuridique: context.user.formeJuridique || "Non renseigné",
      raisonSociale: context.user.raisonSociale || "Non renseigné",
    },
    products: context.products.slice(0, 10).map((p) => ({
      name: p.name,
      category: p.category,
      company: p.company,
      description: p.description || "Pas de description disponible",
    })),
    stats: {
      conversionRate: context.stats.conversionRate,
      topProducts: context.stats.topProducts,
      totalContracts: context.stats.totalContracts,
    },
    currentLead: context.currentLead
      ? {
          name: context.currentLead.name,
          status: context.currentLead.status,
          mainNeed: context.currentLead.mainNeed || "Non précisé",
          profession: context.currentLead.profession || "Non précisé",
          maritalStatus: context.currentLead.maritalStatus || "Non précisé",
          childrenCount: context.currentLead.childrenCount || 0,
          annualRevenu: context.currentLead.annualRevenue || 0,
          professionalStatus: context.currentLead.professionalStatus || "Non précisé",
          needComment: context.currentLead.needComment || "",
          score: context.currentLead.score,
        }
      : undefined,
  };
}
