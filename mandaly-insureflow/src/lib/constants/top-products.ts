export interface TopProduct {
  rank: 1 | 2 | 3;
  company: string;
  productName: string;
  logo: string;
  badge: string;
  productId?: string;
}

export const TOP_PRODUCTS = {
  per: [
    {
      rank: 1,
      company: 'Generali',
      productName: 'Generali PER Retraite',
      logo: 'GE',
      badge: 'Meilleur choix'
    },
    {
      rank: 2,
      company: 'SwissLife',
      productName: 'SwissLife PER Liberté',
      logo: 'SL',
      badge: 'Populaire'
    },
    {
      rank: 3,
      company: 'MMA',
      productName: 'MMA PER Avenir',
      logo: 'MM',
      badge: 'Bon rapport'
    }
  ] as TopProduct[],
  
  vie: [
    {
      rank: 1,
      company: 'Afi Esca',
      productName: 'Afi Esca Patrimoine',
      logo: 'AE',
      badge: 'Meilleur choix'
    },
    {
      rank: 2,
      company: 'SwissLife',
      productName: 'SwissLife Assurance Vie',
      logo: 'SL',
      badge: 'Populaire'
    },
    {
      rank: 3,
      company: 'Abeille',
      productName: 'Abeille Vie Sérénité',
      logo: 'AB',
      badge: 'Recommandé'
    }
  ] as TopProduct[],
  
  prevoyance: [
    {
      rank: 1,
      company: 'SwissLife',
      productName: 'SwissLife Prévoyance Pro',
      logo: 'SL',
      badge: 'Meilleur choix'
    },
    {
      rank: 2,
      company: 'April',
      productName: 'April Prévoyance Plus',
      logo: 'AP',
      badge: 'Populaire'
    },
    {
      rank: 3,
      company: 'Alptis',
      productName: 'Alptis Protection',
      logo: 'AL',
      badge: 'Bon rapport'
    }
  ] as TopProduct[],
  
  mutuelle: [
    {
      rank: 1,
      company: 'SwissLife',
      productName: 'SwissLife Mutuelle Premium',
      logo: 'SL',
      badge: 'Meilleur choix'
    },
    {
      rank: 2,
      company: 'April',
      productName: 'April Mutuelle Essentielle',
      logo: 'AP',
      badge: 'Populaire'
    },
    {
      rank: 3,
      company: 'Alptis',
      productName: 'Alptis Santé',
      logo: 'AL',
      badge: 'Recommandé'
    }
  ] as TopProduct[]
};

export type ProductCategory = keyof typeof TOP_PRODUCTS;
