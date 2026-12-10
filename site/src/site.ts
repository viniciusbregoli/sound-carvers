/** Band-wide facts used across pages. Visitor-facing strings are pt-BR. */
export const site = {
  name: 'SoundCarvers',
  url: 'https://soundcarvers.com.br',
  tagline: 'Banda de covers de rock em Curitiba',
  description:
    'SoundCarvers é uma banda de covers de rock de Curitiba. Tocamos rock nacional e gringo, e algumas músicas nossas, em bares, festas e eventos. Orçamento pelo WhatsApp.',
  city: 'Curitiba',
  state: 'PR',
  email: 'banda@soundcarvers.com.br',
  studioUrl: 'https://studio.soundcarvers.com.br',
  instagram: { handle: 'soundcarvers', url: 'https://instagram.com/soundcarvers' },
  tiktok: { handle: 'soundcarvers', url: 'https://www.tiktok.com/@soundcarvers' },
  whatsapp: { number: '5541936183832', display: '(41) 93618-3832' },
  replyPromise: 'Respondemos em até 24 horas.',
  /** Hero loop cut from the reels (scripts/encode-media.sh). Leave null until the files exist. */
  heroVideo: null as null | { src: string; poster: string },
} as const;

export function whatsappUrl(text?: string): string {
  const base = `https://wa.me/${site.whatsapp.number}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export const defaultWhatsappText = 'Olá, SoundCarvers! Quero um orçamento de show.';

export function mailtoUrl(subject: string, body?: string): string {
  const params = new URLSearchParams({ subject });
  if (body) params.set('body', body);
  // URLSearchParams encodes spaces as "+", which mail clients show literally.
  return `mailto:${site.email}?${params.toString().replaceAll('+', '%20')}`;
}
