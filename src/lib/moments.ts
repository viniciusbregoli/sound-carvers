import type { MOMENTS } from '@/content.config';

export type Moment = (typeof MOMENTS)[number];

/** Where a song usually sits in the set, so bookers can see how a show runs. */
export const momentInfo: Record<Moment, { label: string; hint: string }> = {
  esquenta: { label: 'Começo', hint: 'Enquanto o pessoal chega e pega a primeira cerveja.' },
  pista: { label: 'Pra dançar', hint: 'Quando a galera já levantou da mesa.' },
  'cantar-junto': { label: 'Pra cantar junto', hint: 'As que todo mundo sabe a letra.' },
  saideira: { label: 'Saideira', hint: 'Pra fechar o show lá em cima.' },
};

export const momentOrder: Moment[] = ['esquenta', 'pista', 'cantar-junto', 'saideira'];
