export const PRIORITIES = [
  {
    id: 'revenus',
    icon: '💰',
    title: 'Revenus',
    description: 'Maximiser mes commissions'
  },
  {
    id: 'equilibre',
    icon: '⚖️',
    title: 'Équilibre',
    description: 'Work-life balance'
  },
  {
    id: 'croissance',
    icon: '📈',
    title: 'Croissance',
    description: 'Développer mon portefeuille'
  },
  {
    id: 'efficacite',
    icon: '🎯',
    title: 'Efficacité',
    description: 'Gagner du temps sur l\'admin'
  },
  {
    id: 'relation',
    icon: '🤝',
    title: 'Relation client',
    description: 'Satisfaire mes clients'
  },
  {
    id: 'excellence',
    icon: '🏆',
    title: 'Excellence',
    description: 'Être le meilleur de mon secteur'
  },
  {
    id: 'serenite',
    icon: '🧘',
    title: 'Sérénité',
    description: 'Moins de stress au quotidien'
  },
  {
    id: 'liberte',
    icon: '🚀',
    title: 'Liberté',
    description: 'Être indépendant géographiquement'
  }
] as const;

export type PriorityId = typeof PRIORITIES[number]['id'];
