// Configuration des produits avec liens externes intégrés
// Les produits externes intégrés affichent une iframe au lieu du formulaire de bulletin de souscription
// L'utilisateur peut ensuite marquer manuellement le statut comme "généré" ou "signé"

export interface ExternalProductConfig {
  companyName: string;
  productCategory: string;
  externalUrl: string;
  type: 'external_integrated' | 'internal' | 'coming_soon';
  description?: string;
}

export const EXTERNAL_PRODUCTS: ExternalProductConfig[] = [
  // ========================================
  // PER (Plan d'Épargne Retraite)
  // ========================================
  {
    companyName: 'Generali',
    productCategory: 'PER',
    externalUrl: '',
    type: 'internal',
    description: 'Plan d\'Épargne Retraite - Generali (Intégré en interne)'
  },
  {
    companyName: 'Swiss Life',
    productCategory: 'PER',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Plan d\'Épargne Retraite - Swiss Life'
  },
  {
    companyName: 'SwissLife',
    productCategory: 'PER',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Plan d\'Épargne Retraite - Swiss Life'
  },
  {
    companyName: 'MMA',
    productCategory: 'PER',
    externalUrl: 'https://mma.connective-software.fr/',
    type: 'external_integrated',
    description: 'Plan d\'Épargne Retraite - MMA'
  },

  // ========================================
  // Assurance Vie
  // ========================================
  {
    companyName: 'AFI ESCA',
    productCategory: 'Assurance Vie',
    externalUrl: '',
    type: 'coming_soon',
    description: 'Assurance Vie - AFI ESCA (Bientôt disponible)'
  },
  {
    companyName: 'Afi Esca',
    productCategory: 'Assurance Vie',
    externalUrl: '',
    type: 'coming_soon',
    description: 'Assurance Vie - AFI ESCA (Bientôt disponible)'
  },
  {
    companyName: 'Swiss Life',
    productCategory: 'Assurance Vie',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Assurance Vie - Swiss Life'
  },
  {
    companyName: 'SwissLife',
    productCategory: 'Assurance Vie',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Assurance Vie - Swiss Life'
  },
  {
    companyName: 'Abeille Assurances',
    productCategory: 'Assurance Vie',
    externalUrl: '',
    type: 'coming_soon',
    description: 'Assurance Vie - Abeille (Bientôt disponible)'
  },
  {
    companyName: 'Abeille',
    productCategory: 'Assurance Vie',
    externalUrl: '',
    type: 'coming_soon',
    description: 'Assurance Vie - Abeille (Bientôt disponible)'
  },

  // ========================================
  // Prévoyance Santé
  // ========================================
  {
    companyName: 'Swiss Life',
    productCategory: 'Prévoyance',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Prévoyance Santé - Swiss Life'
  },
  {
    companyName: 'SwissLife',
    productCategory: 'Prévoyance',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Prévoyance Santé - Swiss Life'
  },
  {
    companyName: 'April',
    productCategory: 'Prévoyance',
    externalUrl: 'https://auth.april-on.fr/courtage/login?lang=fr&env=pro&response_type=code&client_id=co_aon_web&state=Q3RKcDBmMnJ2ZVFablJBQlBtM001OXRVWnRPWGVzV2FNazVfTUNUVkYtUnla&redirect_uri=https%3A%2F%2Fwww.april-on.fr%2Flogin&scope=openid+full_profile&nonce=Q3RKcDBmMnJ2ZVFablJBQlBtM001OXRVWnRPWGVzV2FNazVfTUNUVkYtUnla',
    type: 'external_integrated',
    description: 'Prévoyance Santé - April'
  },
  {
    companyName: 'Alptis',
    productCategory: 'Prévoyance',
    externalUrl: 'https://pro.alptis.org',
    type: 'external_integrated',
    description: 'Prévoyance Santé - Alptis'
  },

  // ========================================
  // Mutuelle Santé
  // ========================================
  {
    companyName: 'Swiss Life',
    productCategory: 'Mutuelle',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Mutuelle Santé - Swiss Life'
  },
  {
    companyName: 'SwissLife',
    productCategory: 'Mutuelle',
    externalUrl: 'https://www.swisslifeone.fr',
    type: 'external_integrated',
    description: 'Mutuelle Santé - Swiss Life'
  },
  {
    companyName: 'April',
    productCategory: 'Mutuelle',
    externalUrl: 'https://auth.april-on.fr/courtage/login?lang=fr&env=pro&response_type=code&client_id=co_aon_web&state=Q3RKcDBmMnJ2ZVFablJBQlBtM001OXRVWnRPWGVzV2FNazVfTUNUVkYtUnla&redirect_uri=https%3A%2F%2Fwww.april-on.fr%2Flogin&scope=openid+full_profile&nonce=Q3RKcDBmMnJ2ZVFablJBQlBtM001OXRVWnRPWGVzV2FNazVfTUNUVkYtUnla',
    type: 'external_integrated',
    description: 'Mutuelle Santé - April'
  },
  {
    companyName: 'Alptis',
    productCategory: 'Mutuelle',
    externalUrl: 'https://pro.alptis.org',
    type: 'external_integrated',
    description: 'Mutuelle Santé - Alptis'
  },
];

/**
 * Trouve la configuration externe d'un produit
 */
export function findExternalProductConfig(
  companyName: string,
  categoryName: string
): ExternalProductConfig | undefined {
  return EXTERNAL_PRODUCTS.find(
    (config) =>
      config.companyName.toLowerCase() === companyName.toLowerCase() &&
      (config.productCategory.toLowerCase().includes(categoryName.toLowerCase()) ||
       categoryName.toLowerCase().includes(config.productCategory.toLowerCase()))
  );
}

/**
 * Vérifie si un produit est externe intégré
 */
export function isExternalIntegrated(companyName: string, categoryName: string): boolean {
  const config = findExternalProductConfig(companyName, categoryName);
  return config?.type === 'external_integrated' && !!config.externalUrl;
}

/**
 * Vérifie si un produit est "bientôt disponible"
 */
export function isComingSoon(companyName: string, categoryName: string): boolean {
  const config = findExternalProductConfig(companyName, categoryName);
  return config?.type === 'coming_soon';
}
