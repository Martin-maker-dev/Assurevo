import {
  Package,
  BarChart3,
  Phone,
  X as XIcon,
  Handshake,
  RotateCcw,
  Lightbulb,
  Target,
  Users,
  TrendingUp,
  Shield,
  FileText,
  Search,
  UserPlus,
  Award,
  Scale,
  Building2,
} from "lucide-react";
import type { LeadContext } from "@/lib/services/insuranceContext";

export type UserRole = "mandataire" | "manager" | "cabinet" | "prospecteur";

export interface Suggestion {
  icon: React.ElementType;
  label: string;
  getPrompt: (lead?: LeadContext) => string;
  requiresLead: boolean;
  color: string;
  gradient: string;
}

// --- Welcome messages per role ---

export const WELCOME_MESSAGES: Record<UserRole, string> = {
  mandataire:
    "Bonjour ! Je suis votre **assistant métier IA** spécialisé en assurance.\n\nJe suis là pour vous aider à **vendre plus et mieux**. Voici comment je peux vous accompagner :\n\n- **Conseils produits** : recommandations PER, comparatifs, arguments de vente\n- **Scripts commerciaux** : appels, relances, techniques de closing\n- **Gestion d'objections** : réponses aux freins clients (prix, délais, etc.)\n- **Stratégies de vente** : questions de découverte, qualification de besoins\n\n**Utilisez les suggestions rapides** ci-dessous pour démarrer rapidement, ou **posez-moi directement votre question** !",

  manager:
    "Bonjour ! Je suis votre **assistant IA de pilotage d'équipe**.\n\nJe vous aide à **optimiser la performance de votre équipe**. Voici mes domaines d'expertise :\n\n- **Analyse d'équipe** : performance individuelle et collective, tendances\n- **Coaching commercial** : identifier les axes d'amélioration de vos mandataires\n- **Objectifs & KPIs** : suivi des indicateurs clés, recommandations\n- **Réglementation** : DDA, ACPR, devoir de conseil\n\n**Utilisez les suggestions rapides** ci-dessous ou **posez-moi votre question** !",

  cabinet:
    "Bonjour ! Je suis votre **assistant IA stratégique** pour le pilotage de votre cabinet.\n\nJ'ai accès à **l'ensemble des données du cabinet** pour vous accompagner :\n\n- **Vue réseau** : performance globale, top performers, alertes critiques\n- **Analyse financière** : commissions, bordereaux, trésorerie\n- **Benchmark produits** : comparatifs compagnies, taux de placement\n- **Conformité** : DDA/IDD, ACPR, ORIAS, devoir de conseil\n\n**Utilisez les suggestions rapides** ci-dessous ou **posez-moi votre question** !",

  prospecteur:
    "Bonjour ! Je suis votre **assistant IA de prospection**.\n\nJe vous aide à **qualifier et convertir vos prospects**. Voici comment :\n\n- **Scripts d'appel** : ouverture, découverte, argumentation\n- **Qualification** : questions clés pour évaluer un prospect\n- **Gestion pipeline** : priorisation, relances, scoring\n- **Réglementation** : obligations en matière de conseil\n\n**Utilisez les suggestions rapides** ci-dessous ou **posez-moi votre question** !",
};

// --- Quick suggestions per role ---

export const ROLE_SUGGESTIONS: Record<UserRole, Suggestion[]> = {
  mandataire: [
    {
      icon: Package,
      label: "Recommander des produits PER",
      requiresLead: false,
      color: "text-purple-400",
      gradient: "from-purple-500/20 to-purple-600/10",
      getPrompt: () =>
        "Recommande 3 produits PER du catalogue avec leurs avantages, public cible idéal et arguments de vente clés pour chaque produit.",
    },
    {
      icon: BarChart3,
      label: "Comparer 3 produits PER",
      requiresLead: false,
      color: "text-orange-400",
      gradient: "from-orange-500/20 to-orange-600/10",
      getPrompt: () =>
        "Compare 3 produits PER disponibles dans le catalogue sous forme de tableau avec : garanties principales, frais, performance, fiscalité, et un conseil sur lequel choisir selon différents profils clients (entrepreneur, salarié, TNS).",
    },
    {
      icon: Phone,
      label: "Script de premier appel",
      requiresLead: false,
      color: "text-green-400",
      gradient: "from-green-500/20 to-green-600/10",
      getPrompt: () =>
        "Génère un script d'appel téléphonique complet pour un prospect intéressé par un PER avec : ouverture percutante, questions de découverte pour identifier ses besoins retraite, argumentation sur les avantages fiscaux et closing. Donne-moi des phrases exactes à utiliser.",
    },
    {
      icon: XIcon,
      label: "Gérer l'objection : trop cher",
      requiresLead: false,
      color: "text-red-400",
      gradient: "from-red-500/20 to-red-600/10",
      getPrompt: () =>
        "Le client trouve le PER trop cher. Donne-moi 3 réponses de traitement d'objection avec reformulation, mise en valeur des bénéfices fiscaux et techniques de questionnement pour dépasser cette objection.",
    },
    {
      icon: Handshake,
      label: "Techniques de closing",
      requiresLead: false,
      color: "text-emerald-400",
      gradient: "from-emerald-500/20 to-emerald-600/10",
      getPrompt: () =>
        "Pour un prospect intéressé par un PER mais hésitant, propose 3 techniques de closing différentes avec les phrases exactes à utiliser et le bon moment pour les appliquer.",
    },
    {
      icon: Target,
      label: "Questions de découverte",
      requiresLead: false,
      color: "text-blue-400",
      gradient: "from-blue-500/20 to-blue-600/10",
      getPrompt: () =>
        "Donne-moi 10 questions de découverte essentielles à poser à un prospect pour bien qualifier son besoin en matière de retraite et d'épargne, et identifier le produit le plus adapté.",
    },
    {
      icon: Lightbulb,
      label: "Arguments fiscaux PER",
      requiresLead: false,
      color: "text-indigo-400",
      gradient: "from-indigo-500/20 to-indigo-600/10",
      getPrompt: () =>
        "Liste 5 arguments fiscaux percutants pour convaincre un client d'investir dans un PER. Chaque argument doit être formulé comme une phrase à dire directement au client avec des exemples chiffrés concrets.",
    },
    {
      icon: RotateCcw,
      label: "PER vs Assurance Vie",
      requiresLead: false,
      color: "text-yellow-400",
      gradient: "from-yellow-500/20 to-yellow-600/10",
      getPrompt: () =>
        "Explique-moi de manière claire et concise les différences entre un PER et une Assurance Vie, et donne-moi un argumentaire pour orienter un client vers l'un ou l'autre selon sa situation.",
    },
  ],

  manager: [
    {
      icon: TrendingUp,
      label: "Analyser la performance équipe",
      requiresLead: false,
      color: "text-emerald-400",
      gradient: "from-emerald-500/20 to-emerald-600/10",
      getPrompt: () =>
        "Analyse la performance globale de mon équipe : taux de conversion, volume de contrats, produits les plus vendus. Identifie les tendances et les axes d'amélioration.",
    },
    {
      icon: Users,
      label: "Coaching mandataire en difficulté",
      requiresLead: false,
      color: "text-blue-400",
      gradient: "from-blue-500/20 to-blue-600/10",
      getPrompt: () =>
        "Un de mes mandataires a un taux de conversion faible. Propose-moi un plan de coaching structuré avec des actions concrètes pour l'aider à améliorer ses résultats commerciaux.",
    },
    {
      icon: Target,
      label: "Fixer des objectifs SMART",
      requiresLead: false,
      color: "text-purple-400",
      gradient: "from-purple-500/20 to-purple-600/10",
      getPrompt: () =>
        "Aide-moi à définir des objectifs SMART pour mon équipe de mandataires pour le trimestre. Inclus des objectifs de volume, de conversion et de diversification produits.",
    },
    {
      icon: UserPlus,
      label: "Script de recrutement mandataire",
      requiresLead: false,
      color: "text-green-400",
      gradient: "from-green-500/20 to-green-600/10",
      getPrompt: () =>
        "Génère un script d'entretien de recrutement pour un mandataire d'assurance. Inclus les questions clés pour évaluer les compétences commerciales, la motivation et l'adéquation culturelle.",
    },
    {
      icon: BarChart3,
      label: "Rapport d'activité hebdomadaire",
      requiresLead: false,
      color: "text-orange-400",
      gradient: "from-orange-500/20 to-orange-600/10",
      getPrompt: () =>
        "Aide-moi à structurer un rapport d'activité hebdomadaire pour ma hiérarchie. Quels KPIs présenter et comment mettre en valeur les résultats de l'équipe ?",
    },
    {
      icon: Shield,
      label: "Conformité DDA équipe",
      requiresLead: false,
      color: "text-red-400",
      gradient: "from-red-500/20 to-red-600/10",
      getPrompt: () =>
        "Quels sont les points de conformité DDA/IDD que je dois vérifier régulièrement auprès de mes mandataires ? Donne-moi une checklist managériale.",
    },
    {
      icon: Award,
      label: "Programme de motivation",
      requiresLead: false,
      color: "text-yellow-400",
      gradient: "from-yellow-500/20 to-yellow-600/10",
      getPrompt: () =>
        "Propose-moi un programme de motivation et d'incentive pour dynamiser mon équipe de mandataires. Inclus des mécaniques de gamification et de reconnaissance.",
    },
    {
      icon: Handshake,
      label: "Animation de réunion commerciale",
      requiresLead: false,
      color: "text-indigo-400",
      gradient: "from-indigo-500/20 to-indigo-600/10",
      getPrompt: () =>
        "Aide-moi à préparer une réunion commerciale efficace avec mon équipe. Propose un ordre du jour type, des exercices pratiques et des temps forts.",
    },
  ],

  cabinet: [
    {
      icon: Building2,
      label: "Vue d'ensemble du réseau",
      requiresLead: false,
      color: "text-emerald-400",
      gradient: "from-emerald-500/20 to-emerald-600/10",
      getPrompt: () =>
        "Donne-moi une vue d'ensemble de la performance du réseau : volume global, commissions, top performers, alertes critiques et tendances. Identifie les points d'attention.",
    },
    {
      icon: BarChart3,
      label: "Benchmark produits compagnies",
      requiresLead: false,
      color: "text-orange-400",
      gradient: "from-orange-500/20 to-orange-600/10",
      getPrompt: () =>
        "Compare les produits de nos différentes compagnies partenaires. Quels sont les taux de placement par compagnie et les produits les plus performants ?",
    },
    {
      icon: TrendingUp,
      label: "Analyse financière commissions",
      requiresLead: false,
      color: "text-blue-400",
      gradient: "from-blue-500/20 to-blue-600/10",
      getPrompt: () =>
        "Analyse la structure de commissions du cabinet : répartition par compagnie, par produit, par mandataire. Identifie les opportunités d'optimisation.",
    },
    {
      icon: Shield,
      label: "Audit conformité ACPR",
      requiresLead: false,
      color: "text-red-400",
      gradient: "from-red-500/20 to-red-600/10",
      getPrompt: () =>
        "Prépare-moi une checklist d'audit de conformité ACPR pour le cabinet. Couvre les obligations DDA/IDD, le devoir de conseil, la formation continue et la traçabilité.",
    },
    {
      icon: Scale,
      label: "Obligations réglementaires COA/MIA",
      requiresLead: false,
      color: "text-purple-400",
      gradient: "from-purple-500/20 to-purple-600/10",
      getPrompt: () =>
        "Rappelle-moi les obligations réglementaires spécifiques à un cabinet COA/MIA : ORIAS, DDA, ACPR, formation continue. Quels sont les délais et les échéances à respecter ?",
    },
    {
      icon: FileText,
      label: "Analyse des bordereaux",
      requiresLead: false,
      color: "text-green-400",
      gradient: "from-green-500/20 to-green-600/10",
      getPrompt: () =>
        "Aide-moi à analyser les bordereaux du cabinet : taux de certification, retards de paiement, écarts avec les compagnies. Propose des actions correctives.",
    },
    {
      icon: Users,
      label: "Stratégie de développement réseau",
      requiresLead: false,
      color: "text-indigo-400",
      gradient: "from-indigo-500/20 to-indigo-600/10",
      getPrompt: () =>
        "Propose une stratégie de développement du réseau de mandataires : profils à recruter, zones géographiques à couvrir, objectifs de croissance.",
    },
    {
      icon: Lightbulb,
      label: "Optimisation des process cabinet",
      requiresLead: false,
      color: "text-yellow-400",
      gradient: "from-yellow-500/20 to-yellow-600/10",
      getPrompt: () =>
        "Identifie les process du cabinet qui pourraient être optimisés : gestion des contrats, suivi des bordereaux, onboarding mandataires. Propose des améliorations concrètes.",
    },
  ],

  prospecteur: [
    {
      icon: Phone,
      label: "Script premier appel froid",
      requiresLead: false,
      color: "text-green-400",
      gradient: "from-green-500/20 to-green-600/10",
      getPrompt: () =>
        "Génère un script d'appel à froid pour un prospect qui ne nous connaît pas. Inclus l'accroche, la présentation rapide, les questions de qualification et la prise de rendez-vous.",
    },
    {
      icon: Target,
      label: "Qualifier un lead rapidement",
      requiresLead: false,
      color: "text-blue-400",
      gradient: "from-blue-500/20 to-blue-600/10",
      getPrompt: () =>
        "Donne-moi les 5 questions essentielles pour qualifier rapidement un prospect en assurance. Pour chaque question, explique ce que la réponse révèle sur le potentiel du lead.",
    },
    {
      icon: Search,
      label: "Analyser mon pipeline",
      requiresLead: false,
      color: "text-purple-400",
      gradient: "from-purple-500/20 to-purple-600/10",
      getPrompt: () =>
        "Analyse mon pipeline de leads : quels prospects prioriser, lesquels relancer, et comment optimiser mon taux de conversion. Donne-moi des actions concrètes.",
    },
    {
      icon: XIcon,
      label: "Gérer le refus initial",
      requiresLead: false,
      color: "text-red-400",
      gradient: "from-red-500/20 to-red-600/10",
      getPrompt: () =>
        "Le prospect refuse de me parler ou dit 'je ne suis pas intéressé'. Donne-moi 3 techniques pour rebondir et garder la conversation ouverte sans être insistant.",
    },
    {
      icon: Lightbulb,
      label: "Accroches par besoin client",
      requiresLead: false,
      color: "text-yellow-400",
      gradient: "from-yellow-500/20 to-yellow-600/10",
      getPrompt: () =>
        "Propose des accroches commerciales adaptées à chaque besoin client : retraite, prévoyance, santé, épargne. Chaque accroche doit capter l'attention en moins de 15 secondes.",
    },
    {
      icon: BarChart3,
      label: "Optimiser mes relances",
      requiresLead: false,
      color: "text-orange-400",
      gradient: "from-orange-500/20 to-orange-600/10",
      getPrompt: () =>
        "Propose-moi une stratégie de relance en 5 étapes pour un prospect qui n'a pas répondu. Inclus le timing, le canal (appel, email, SMS) et le message pour chaque étape.",
    },
    {
      icon: Shield,
      label: "Obligations de conseil prospect",
      requiresLead: false,
      color: "text-emerald-400",
      gradient: "from-emerald-500/20 to-emerald-600/10",
      getPrompt: () =>
        "Quelles sont mes obligations en matière de devoir de conseil dès la phase de prospection ? Que dois-je documenter et quelles informations suis-je obligé de fournir au prospect ?",
    },
    {
      icon: UserPlus,
      label: "Techniques de prise de RDV",
      requiresLead: false,
      color: "text-indigo-400",
      gradient: "from-indigo-500/20 to-indigo-600/10",
      getPrompt: () =>
        "Donne-moi 5 techniques efficaces pour décrocher un rendez-vous avec un prospect lors d'un premier contact téléphonique. Inclus les phrases exactes à utiliser.",
    },
  ],
};
