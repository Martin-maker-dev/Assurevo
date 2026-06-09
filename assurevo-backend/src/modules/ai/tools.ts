/**
 * OpenAI function calling tool definitions for Expert IA.
 */

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** Tables allowed per role */
export const ROLE_TABLE_ACCESS: Record<string, string[]> = {
  prospecteur: [
    'leads',
    'appointments',
    'insurance_products',
    'insurance_companies',
  ],
  mandataire: [
    'leads',
    'contracts',
    'commission_lines',
    'bordereaux',
    'appointments',
    'documents',
    'insurance_products',
    'insurance_companies',
  ],
  manager: [
    'leads',
    'contracts',
    'commission_lines',
    'bordereaux',
    'profiles',
    'teams',
    'appointments',
    'documents',
    'objectives',
    'insurance_products',
    'insurance_companies',
  ],
  cabinet: [
    'leads',
    'contracts',
    'commission_lines',
    'bordereaux',
    'profiles',
    'teams',
    'appointments',
    'documents',
    'objectives',
    'insurance_products',
    'insurance_companies',
  ],
};

const ALL_TABLES = [
  'contracts',
  'leads',
  'commission_lines',
  'bordereaux',
  'profiles',
  'teams',
  'appointments',
  'insurance_products',
  'insurance_companies',
  'documents',
  'objectives',
];

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'query_database',
      description: `Interroge la base de données du cabinet d'assurance. Utilise cet outil pour rechercher des contrats, leads, commissions, bordereaux, profils, équipes, rendez-vous, produits, documents ou objectifs. Les données sont automatiquement filtrées selon les permissions du rôle de l'utilisateur.

Tables disponibles et colonnes principales:
- contracts: id, owner_id, lead_id, product_id, company_id, status (brouillon/en_attente/bulletin_signe/actif/resilie), prime_mensuelle, prime_annuelle, commission_rate, created_at
- leads: id, owner_id, first_name, last_name, email, phone, status (nouveau/contacte/rdv_planifie/en_negociation/signe/perdu), main_need, profession, score, created_at
- commission_lines: id, bordereau_id, contract_id, agent_id, amount, rate, status (pending/validated/paid/disputed), period_start, period_end
- bordereaux: id, owner_id, bordereau_number, period_start, period_end, total_amount, status (draft/pending_review/certified/paid), company_id
- profiles: id, user_id, first_name, last_name, email, phone, orias_number, status
- teams: id, name, cabinet_id, manager_id, created_at
- appointments: id, owner_id, lead_id, title, start_time, end_time, status, location
- insurance_products: id, name, category_id, company_id, is_active, description
- insurance_companies: id, name, logo_url
- documents: id, owner_id, contract_id, lead_id, name, file_url, signature_status, created_at
- objectives: id, profile_id, target_type, target_value, current_value, period_start, period_end`,
      parameters: {
        type: 'object',
        properties: {
          table: {
            type: 'string',
            enum: ALL_TABLES,
            description: 'La table à interroger',
          },
          select: {
            type: 'string',
            description:
              "Colonnes à sélectionner, séparées par des virgules. Utilise * pour toutes les colonnes. Peut inclure des jointures: 'id, name, insurance_products(name)'",
          },
          filters: {
            type: 'object',
            description: 'Conditions de filtrage',
            properties: {
              eq: { type: 'object', description: 'Correspondance exacte' },
              neq: { type: 'object', description: 'Différent de' },
              in: { type: 'object', description: 'Valeur dans une liste' },
              ilike: {
                type: 'object',
                description: 'Recherche insensible à la casse',
              },
              gte: { type: 'object', description: 'Supérieur ou égal' },
              lte: { type: 'object', description: 'Inférieur ou égal' },
              gt: { type: 'object', description: 'Supérieur' },
              lt: { type: 'object', description: 'Inférieur' },
              or: {
                type: 'string',
                description: "Filtre OR PostgREST: 'status.eq.active,status.eq.pending'",
              },
            },
          },
          order: {
            type: 'object',
            properties: {
              column: { type: 'string' },
              ascending: { type: 'boolean' },
            },
            description: 'Tri des résultats',
          },
          limit: {
            type: 'integer',
            description: 'Nombre max de résultats (défaut 25, max 50)',
          },
        },
        required: ['table', 'select'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_regulatory_info',
      description:
        "Obtient des informations sur la réglementation française de l'assurance (DDA/IDD, ACPR, ORIAS, devoir de conseil, formation continue, LCB-FT, RGPD, réclamations). Disponible pour tous les rôles.",
      parameters: {
        type: 'object',
        properties: {
          topic: {
            type: 'string',
            enum: [
              'dda',
              'acpr',
              'orias',
              'devoir_de_conseil',
              'formation_continue',
              'lcb_ft',
              'reclamations',
              'rgpd',
              'coa_mia',
            ],
            description: 'Le sujet réglementaire',
          },
          question: {
            type: 'string',
            description: 'La question spécifique sur ce sujet',
          },
        },
        required: ['topic'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'suggest_navigation',
      description:
        "Propose des liens de navigation vers les pages pertinentes de l'application. Appelle cet outil quand ta réponse fait référence à des données consultables dans l'application.",
      parameters: {
        type: 'object',
        properties: {
          buttons: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string', description: 'Texte du bouton en français' },
                icon: {
                  type: 'string',
                  enum: [
                    'user',
                    'file-text',
                    'bar-chart',
                    'users',
                    'calendar',
                    'shield',
                    'target',
                    'briefcase',
                  ],
                  description: "Nom de l'icône",
                },
                route: {
                  type: 'string',
                  enum: [
                    '/leads',
                    '/contrats',
                    '/bordereaux',
                    '/cabinet/commissions',
                    '/cabinet/equipes',
                    '/rapports',
                    '/rendez-vous',
                    '/documents',
                    '/expert-assurance',
                  ],
                  description: "Route de l'application",
                },
              },
              required: ['label', 'icon', 'route'],
            },
          },
        },
        required: ['buttons'],
      },
    },
  },
];
