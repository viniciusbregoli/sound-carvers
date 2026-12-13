/** Booking request → the pt-BR message sent over WhatsApp or email. Kept pure so it is easy to test. */
import { suggestionList, type Plan } from './quote';

export const EVENT_TYPES = ['Bar ou pub', 'Evento corporativo', 'Aniversário ou festa particular', 'Casamento', 'Outro'] as const;
export const DURATIONS = ['1 hora', '1h30', '2 horas', 'Ainda não sei'] as const;
export const YES_NO = ['Sim', 'Não', 'Não sei'] as const;
export const SPEAKER_COUNTS = ['1', '2', '3 ou 4', '5 ou mais'] as const;
// Optional, not priced: they help the band build a setlist for this crowd.
export const AGES = ['Até 25 anos', '26 a 35 anos', '36 a 50 anos', 'Mais de 50 anos', 'Bem misturado'] as const;
export const CROWD_GENRES = ['Rock nacional', 'Rock internacional', 'Pop rock', 'Clássicos dos anos 70 e 80', 'Anos 90 e 2000', 'Punk e pop punk', 'De tudo um pouco'] as const;

export interface BookingRequest {
  plan: string;
  /** Song ids picked from the repertoire. */
  picks: string[];
  /** Songs outside the repertoire, one per line. */
  suggestions: string;
  name: string;
  whatsapp: string;
  email: string;
  eventType: string;
  date: string;
  flexibleDate: boolean;
  place: string;
  venue: string;
  time: string;
  duration: string;
  audience: string;
  /** Venue has speakers: one of YES_NO. */
  speakers: string;
  speakerCount: string;
  /** Size of the space, a key of pricing.areas. */
  area: string;
  /** City region, a key of pricing.regions. */
  region: string;
  averageAge: string;
  crowdGenre: string;
  kids: string;
  source: string;
}

export const emptyBooking: BookingRequest = {
  plan: '',
  picks: [],
  suggestions: '',
  name: '',
  whatsapp: '',
  email: '',
  eventType: '',
  date: '',
  flexibleDate: false,
  place: '',
  venue: '',
  time: '',
  duration: '',
  audience: '',
  speakers: '',
  speakerCount: '',
  area: '',
  region: '',
  averageAge: '',
  crowdGenre: '',
  kids: '',
  source: '',
};

export type BookingErrors = Partial<Record<keyof BookingRequest, string>>;

/** Brazilian phone mask: (41) 93618-3832 or (41) 3333-4444. */
export function maskPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const split = rest.length > 8 ? 5 : 4;
  return rest.length > split ? `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}` : `(${ddd}) ${rest}`;
}

export function validateBooking(r: BookingRequest, plan?: Plan): BookingErrors {
  const e: BookingErrors = {};
  if (!plan) e.plan = 'Escolha um plano.';
  if (plan && r.picks.length > plan.songPicks) e.picks = `Escolha até ${plan.songPicks} músicas.`;
  if (plan && suggestionList(r.suggestions).length > plan.maxSuggestions) e.suggestions = `Sugira até ${plan.maxSuggestions} músicas, uma por linha.`;
  if (r.name.trim().length < 2) e.name = 'Diga seu nome.';
  const digits = r.whatsapp.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) e.whatsapp = 'Informe o WhatsApp com DDD.';
  if (r.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())) e.email = 'Confira o seu email.';
  if (!r.eventType) e.eventType = 'Escolha o tipo de evento.';
  if (!r.date && !r.flexibleDate) e.date = 'Escolha a data ou marque “data flexível”.';
  if (!r.region) e.region = 'Diga onde vai ser o evento.';
  if (r.place.trim().length < 2) e.place = 'Diga o bairro ou o endereço.';
  return e;
}

export function soundText(r: BookingRequest): string {
  return r.speakers === 'Sim' && r.speakerCount ? `Sim, ${r.speakerCount}` : r.speakers;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

/** Names the message needs that the request only holds as ids. */
export interface BookingContext {
  plan?: Plan;
  /** "Title – Artist" for each picked song, in pick order. */
  pickTitles: string[];
  /** Budget simulation, e.g. "R$ 2.000 a R$ 2.900". */
  estimate: string;
}

export function bookingMessage(r: BookingRequest, ctx: BookingContext): string {
  const date = r.date ? formatDate(r.date) + (r.flexibleDate ? ' (flexível)' : '') : 'flexível, a combinar';
  const lines: [string, string][] = [
    ['Nome', r.name.trim()],
    ['WhatsApp', r.whatsapp.trim()],
    ['Email', r.email.trim()],
    ['Plano', ctx.plan?.name ?? ''],
    ['Evento', r.eventType],
    ['Data', date],
    ['Local', [r.venue.trim(), r.place.trim(), r.region].filter(Boolean).join(', ')],
    ['Horário', r.time],
    ['Duração', r.duration],
    ['Tamanho do espaço', r.area],
    ['Caixas de som no local', soundText(r)],
    ['Público estimado', r.audience.trim()],
    ['Idade média', r.averageAge],
    ['Gênero preferido', r.crowdGenre],
    ['Vai ter crianças', r.kids],
    ['Como conheceu a banda', r.source.trim()],
    ['Pré-orçamento (simulação)', ctx.estimate],
  ];
  const parts = [
    lines
      .filter(([, v]) => v)
      .map(([k, v]) => `*${k}:* ${v}`)
      .join('\n'),
  ];
  if (ctx.pickTitles.length) parts.push(`*Músicas do repertório:*\n${ctx.pickTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
  const suggestions = suggestionList(r.suggestions);
  if (suggestions.length) {
    const kind = ctx.plan?.suggestions === 'garantida' ? 'garantidas' : 'sem garantia';
    parts.push(`*Sugestões fora do repertório (${kind}):*\n${suggestions.join('\n')}`);
  }
  return `Olá, SoundCarvers! Quero um orçamento de show.\n\n${parts.join('\n\n')}`;
}

/** The JSON body for POST /api/public/booking (see setlist/server/booking.ts). */
export function bookingPayload(r: BookingRequest, ctx: BookingContext, website: string) {
  const suggestions = suggestionList(r.suggestions);
  return {
    name: r.name.trim(),
    whatsapp: r.whatsapp.trim(),
    email: r.email.trim(),
    eventType: r.eventType,
    date: r.date || null,
    flexibleDate: r.flexibleDate,
    place: r.place.trim(),
    region: r.region,
    venue: r.venue.trim(),
    time: r.time,
    duration: r.duration,
    area: r.area,
    sound: soundText(r),
    audience: r.audience.trim(),
    averageAge: r.averageAge,
    crowdGenre: r.crowdGenre,
    kids: r.kids,
    source: r.source.trim(),
    plan: ctx.plan?.name ?? '',
    picks: ctx.pickTitles,
    suggestions: suggestions.length ? `${ctx.plan?.suggestions === 'garantida' ? 'Garantidas' : 'Sem garantia'}:\n${suggestions.join('\n')}` : '',
    estimate: ctx.estimate,
    website,
  };
}
