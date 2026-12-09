import type { ImageMetadata } from 'astro';
import banda from '@/assets/photos/live/01_show05_banda_monolito.jpg';
import bandaNoir from '@/assets/photos/live/02_show05_banda_noir35mm.jpg';
import vocalBatera from '@/assets/photos/live/03_show05_vocal_batera_monolito.jpg';
import quarteto from '@/assets/photos/live/04_show27_quarteto_monolito.jpg';
import dupla from '@/assets/photos/live/05_show27_dupla_brasa.jpg';
import vertical from '@/assets/photos/live/06_show27_vertical_brasa.jpg';
import trio from '@/assets/photos/live/07_show27_trio_monolito.jpg';
import palco from '@/assets/photos/live/08_show27_palco_aberto_monolito.jpg';
import closeup from '@/assets/photos/live/09_show27_closeup_brasa.jpg';
import estudio from '@/assets/photos/band/06_banda_estudio_noir35mm.jpg';
import bastidores from '@/assets/photos/band/07_banda_bastidores_monolito.jpg';

export interface LivePhoto {
  id: string;
  src: ImageMetadata;
  alt: string;
  /** Sort order for the gallery lightbox. */
  order: number;
  /** object-position focal point, see lib/focus.ts. */
  focus?: string;
}

/**
 * Approved band and live photos (Monólito Esculpido / Noir 35mm).
 * Each section imports the shots it needs by key; photos render without captions or index numbers underneath.
 */
export const livePhotos = {
  banda: {
    id: 'banda',
    src: banda,
    order: 1,
    focus: '50% 60%',
    alt: 'A SoundCarvers inteira tocando num salão, com um globo espelhado jogando luz no teto',
  },
  bandaNoir: {
    id: 'bandaNoir',
    src: bandaNoir,
    order: 2,
    focus: '50% 60%',
    alt: 'A banda tocando sob o globo de luz, em preto e branco de alto contraste',
  },
  vocalBatera: {
    id: 'vocalBatera',
    src: vocalBatera,
    order: 3,
    focus: '60% 40%',
    alt: 'Guitarrista de guitarra vermelha cantando, com a baterista tocando ao fundo',
  },
  quarteto: {
    id: 'quarteto',
    src: quarteto,
    order: 4,
    focus: '60% 50%',
    alt: 'Quatro integrantes da SoundCarvers tocando juntos: teclado, baixo e duas guitarras, diante de uma parede de bambu',
  },
  dupla: {
    id: 'dupla',
    src: dupla,
    order: 5,
    focus: '50% 40%',
    alt: 'Close da tecladista e do baixista concentrados, sob luz quente de palco',
  },
  vertical: {
    id: 'vertical',
    src: vertical,
    order: 6,
    focus: '40% 60%',
    alt: 'A banda vista da plateia, com a vocalista à frente e luz quente vinda do teto',
  },
  trio: {
    id: 'trio',
    src: trio,
    order: 7,
    focus: '50% 50%',
    alt: 'Baixista e dois guitarristas tocando lado a lado na frente do palco',
  },
  palco: {
    id: 'palco',
    src: palco,
    order: 8,
    focus: '50% 50%',
    alt: 'Plano aberto do palco com a banda completa tocando',
  },
  closeup: {
    id: 'closeup',
    src: closeup,
    order: 9,
    focus: '30% 40%',
    alt: 'Close do vocalista no violão, com guitarrista e baterista atrás',
  },
  estudio: {
    id: 'estudio',
    src: estudio,
    order: 10,
    focus: '50% 30%',
    alt: 'Os cinco integrantes da SoundCarvers reunidos em estúdio com seus instrumentos, em preto e branco',
  },
  bastidores: {
    id: 'bastidores',
    src: bastidores,
    order: 11,
    focus: '50% 50%',
    alt: 'Os cinco integrantes da SoundCarvers rindo juntos nos bastidores sob luzinhas no teto',
  },
} satisfies Record<string, LivePhoto>;

export type LivePhotoId = keyof typeof livePhotos;

export const allLivePhotos: LivePhoto[] = Object.values(livePhotos).sort((a, b) => a.order - b.order);
