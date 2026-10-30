import type { MOMENTS } from '@/content.config';

export type Moment = (typeof MOMENTS)[number];

/** "Moments of the night", so bookers can picture the set. */
export const momentInfo: Record<Moment, { label: string; hint: string }> = {
  esquenta: { label: 'Pra esquentar', hint: 'Abre a noite e chama o público pra perto do palco.' },
  pista: { label: 'Pista cheia', hint: 'As que fazem todo mundo levantar da mesa.' },
  'cantar-junto': { label: 'Pra cantar junto', hint: 'O bar inteiro sabe a letra.' },
  saideira: { label: 'Saideira', hint: 'Pra fechar a noite lá em cima.' },
};

export const momentOrder: Moment[] = ['esquenta', 'pista', 'cantar-junto', 'saideira'];
