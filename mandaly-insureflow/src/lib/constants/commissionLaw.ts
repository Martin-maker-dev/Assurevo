/**
 * Commission Law Constants and Helpers
 * 
 * Provides mapping between commission law codes and their display names
 */

export const COMMISSION_LAW_LABELS: Record<string, string> = {
  'madelin': 'Loi Madelin',
  'per': 'Loi PER',
  'article_83': 'Article 83',
  'perp': 'PERP',
  'retraite_supp': 'Retraite Supplémentaire',
  'autre': 'Autre'
};

export const COMMISSION_LAW_SHORT_LABELS: Record<string, string> = {
  'madelin': 'Madelin',
  'per': 'PER',
  'article_83': 'Art. 83',
  'perp': 'PERP',
  'retraite_supp': 'Retraite Supp.',
  'autre': 'Autre'
};

/**
 * Get the display label for a commission law code
 */
export function getCommissionLawLabel(code: string | null | undefined, short: boolean = false): string {
  if (!code) return '';
  const labels = short ? COMMISSION_LAW_SHORT_LABELS : COMMISSION_LAW_LABELS;
  return labels[code] || code;
}

/**
 * Map from DocuSeal option field to commission law code
 */
export function mapOptionToCommissionLaw(option: string): string {
  const mapping: Record<string, string> = {
    'Loi Madelin': 'madelin',
    'Loi PER': 'per',
    'Loi Retraite Supplémentaire': 'retraite_supp',
    'Article 83': 'article_83',
    'PERP': 'perp',
    'Retraite Supplémentaire': 'retraite_supp'
  };
  
  return mapping[option] || 'autre';
}
