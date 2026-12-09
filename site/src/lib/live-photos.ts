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

export interface LivePhoto {
  id: string;
  src: ImageMetadata;
  alt: string;
  /** Short pt-BR caption, styled like the edge print of a 35mm frame. */
  caption: string;
  /** Frame number on the contact sheet (the source file's prefix). */
  frame: string;
  show: string;
  /** object-position focal point, see lib/focus.ts. */
  focus?: string;
}

/**
 * The approved live shots (Monólito Esculpido kit). Only spontaneous photos of the band playing:
 * no posed pictures anywhere on the site. Each section imports the one it needs by id.
 */
export const livePhotos = {
  banda: { id: 'banda', src: banda, frame: '01', show: 'Show 05', focus: '50% 60%', caption: 'Banda completa sob o globo de luz', alt: 'A SoundCarvers inteira tocando num salão, com um globo espelhado jogando luz no teto' },
  bandaNoir: { id: 'bandaNoir', src: bandaNoir, frame: '02', show: 'Show 05', focus: '50% 60%', caption: 'A mesma noite, em preto e branco', alt: 'A banda tocando sob o globo de luz, em preto e branco de alto contraste' },
  vocalBatera: { id: 'vocalBatera', src: vocalBatera, frame: '03', show: 'Show 05', focus: '60% 40%', caption: 'Guitarra vermelha e bateria', alt: 'Guitarrista de guitarra vermelha cantando, com a baterista tocando ao fundo' },
  quarteto: { id: 'quarteto', src: quarteto, frame: '04', show: 'Show 27', focus: '60% 50%', caption: 'Teclado, baixo e duas guitarras', alt: 'Quatro integrantes da SoundCarvers tocando juntos: teclado, baixo e duas guitarras, diante de uma parede de bambu' },
  dupla: { id: 'dupla', src: dupla, frame: '05', show: 'Show 27', focus: '50% 40%', caption: 'Teclado e baixo, de perto', alt: 'Close da tecladista e do baixista concentrados, sob luz quente de palco' },
  vertical: { id: 'vertical', src: vertical, frame: '06', show: 'Show 27', focus: '40% 60%', caption: 'Vista da plateia', alt: 'A banda vista da plateia, com a vocalista à frente e luz quente vinda do teto' },
  trio: { id: 'trio', src: trio, frame: '07', show: 'Show 27', focus: '50% 50%', caption: 'Baixo e duas guitarras na frente', alt: 'Baixista e dois guitarristas tocando lado a lado na frente do palco' },
  palco: { id: 'palco', src: palco, frame: '08', show: 'Show 27', focus: '50% 50%', caption: 'O palco inteiro', alt: 'Plano aberto do palco com a banda completa tocando' },
  closeup: { id: 'closeup', src: closeup, frame: '09', show: 'Show 27', focus: '30% 40%', caption: 'Violão, guitarra e bateria', alt: 'Close do vocalista no violão, com guitarrista e baterista atrás' },
} satisfies Record<string, LivePhoto>;

export type LivePhotoId = keyof typeof livePhotos;

/** Contact-sheet order (frame 01 to 09). */
export const allLivePhotos: LivePhoto[] = Object.values(livePhotos).sort((a, b) => a.frame.localeCompare(b.frame));
