/** Booking request → the pt-BR message sent over WhatsApp or email. Kept pure so it is easy to test. */

export const EVENT_TYPES = ['Bar ou pub', 'Evento corporativo', 'Aniversário ou festa particular', 'Casamento', 'Outro'] as const;
export const DURATIONS = ['Até 1 hora', '2 horas', '3 horas ou mais', 'Ainda não sei'] as const;
export const FORMATS = ['Acústico', 'Banda completa', 'Ainda não sei'] as const;
export const SOUND = ['Sim, o local tem som', 'Não tem som', 'Não sei'] as const;

export interface BookingRequest {
  name: string;
  whatsapp: string;
  eventType: string;
  date: string;
  flexibleDate: boolean;
  place: string;
  venue: string;
  time: string;
  duration: string;
  audience: string;
  format: string;
  sound: string;
  songs: string;
  source: string;
}

export const emptyBooking: BookingRequest = {
  name: '',
  whatsapp: '',
  eventType: '',
  date: '',
  flexibleDate: false,
  place: '',
  venue: '',
  time: '',
  duration: '',
  audience: '',
  format: '',
  sound: '',
  songs: '',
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

export function validateBooking(r: BookingRequest): BookingErrors {
  const e: BookingErrors = {};
  if (r.name.trim().length < 2) e.name = 'Diga seu nome.';
  const digits = r.whatsapp.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) e.whatsapp = 'Informe o WhatsApp com DDD.';
  if (!r.eventType) e.eventType = 'Escolha o tipo de evento.';
  if (!r.date && !r.flexibleDate) e.date = 'Escolha a data ou marque “data flexível”.';
  if (r.place.trim().length < 2) e.place = 'Diga a cidade e o bairro.';
  return e;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export function bookingMessage(r: BookingRequest): string {
  const date = r.date ? formatDate(r.date) + (r.flexibleDate ? ' (flexível)' : '') : 'flexível, a combinar';
  const lines: [string, string][] = [
    ['Nome', r.name.trim()],
    ['WhatsApp', r.whatsapp.trim()],
    ['Evento', r.eventType],
    ['Data', date],
    ['Local', [r.venue.trim(), r.place.trim()].filter(Boolean).join(', ')],
    ['Horário', r.time],
    ['Duração', r.duration],
    ['Público estimado', r.audience.trim()],
    ['Formato', r.format],
    ['Som no local', r.sound],
    ['Músicas que não podem faltar', r.songs.trim()],
    ['Como conheceu a banda', r.source.trim()],
  ];
  const body = lines
    .filter(([, v]) => v)
    .map(([k, v]) => `*${k}:* ${v}`)
    .join('\n');
  return `Olá, SoundCarvers! Quero um orçamento de show.\n\n${body}`;
}
