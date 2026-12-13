// Public endpoints for the band's website (soundcarvers.com.br): which dates are taken,
// and booking requests that are stored and emailed to the band. No session needed.
import type { Context, Env, Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import type { Db } from './db.ts';
import type { Mailer } from './mail.ts';
import * as v from './validate.ts';

const DAY = 86_400_000;
/** How far ahead the calendar on the site can look. */
const HORIZON_DAYS = 400;
const MAX_PICKS = 20;

/** YYYY-MM-DD in Curitiba, so "today" flips at local midnight. */
export const isoDay = (at: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(at);
const brDate = (iso: string) => iso.split('-').reverse().join('/');

/** Sliding window per client: `max` requests every `windowMs`. */
class RateLimit {
  private hits = new Map<string, number[]>();
  private readonly max: number;
  private readonly windowMs: number;
  constructor(max: number, windowMs: number) {
    this.max = max;
    this.windowMs = windowMs;
  }
  take(key: string) {
    const at = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => at - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    this.hits.set(key, [...recent, at]);
    // Forget idle clients so the map doesn't grow forever.
    if (this.hits.size > 5_000) for (const [k, times] of this.hits) if (times.every((t) => at - t >= this.windowMs)) this.hits.delete(k);
    return true;
  }
}

export type Booking = {
  name: string; whatsapp: string; email: string; eventType: string; date: string | null; flexibleDate: boolean;
  place: string; region: string; venue: string; time: string; duration: string; area: string; sound: string;
  audience: string; averageAge: string; crowdGenre: string; kids: string; source: string;
  plan: string; picks: string[]; suggestions: string; estimate: string;
};

function parseBooking(body: Record<string, unknown>, today: string): Booking {
  const name = v.str(body, 'name', 80, { required: true })!;
  if (name.length < 2) throw new v.BadRequest('Diga seu nome.');
  const whatsapp = v.str(body, 'whatsapp', 20, { required: true })!;
  const digits = whatsapp.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) throw new v.BadRequest('Informe o WhatsApp com DDD.');
  const email = v.str(body, 'email', 120) ?? '';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new v.BadRequest('Confira o seu email.');
  const flexibleDate = v.bool(body, 'flexibleDate') ?? false;
  const date = v.date(body, 'date') ?? null;
  if (!date && !flexibleDate) throw new v.BadRequest('Escolha a data ou marque “data flexível”.');
  if (date && date < today) throw new v.BadRequest('Essa data já passou.');
  const picks = body.picks ?? [];
  if (!Array.isArray(picks) || picks.length > MAX_PICKS || picks.some((p) => typeof p !== 'string' || !p.trim() || p.length > 160)) {
    throw new v.BadRequest('Lista de músicas inválida.');
  }
  return {
    name,
    whatsapp,
    email,
    eventType: v.str(body, 'eventType', 60, { required: true })!,
    date,
    flexibleDate,
    place: v.str(body, 'place', 120, { required: true })!,
    region: v.str(body, 'region', 60) ?? '',
    venue: v.str(body, 'venue', 120) ?? '',
    time: v.time(body, 'time') ?? '',
    duration: v.str(body, 'duration', 20) ?? '',
    area: v.str(body, 'area', 60) ?? '',
    sound: v.str(body, 'sound', 40) ?? '',
    audience: v.str(body, 'audience', 60) ?? '',
    averageAge: v.str(body, 'averageAge', 40) ?? '',
    crowdGenre: v.str(body, 'crowdGenre', 60) ?? '',
    kids: v.str(body, 'kids', 20) ?? '',
    source: v.str(body, 'source', 120) ?? '',
    plan: v.str(body, 'plan', 60, { required: true })!,
    picks: (picks as string[]).map((p) => p.trim()),
    suggestions: (v.text(body, 'suggestions', 1_000) ?? '').trim(),
    estimate: v.str(body, 'estimate', 120) ?? '',
  };
}

/** The email the band receives, in pt-BR. */
export function bookingEmail(b: Booking) {
  const when = b.date ? brDate(b.date) + (b.flexibleDate ? ' (flexível)' : '') : 'flexível, a combinar';
  const lines: [string, string][] = [
    ['Nome', b.name],
    ['WhatsApp', b.whatsapp],
    ['Email', b.email],
    ['Plano', b.plan],
    ['Evento', b.eventType],
    ['Data', when],
    ['Local', [b.venue, b.place, b.region].filter(Boolean).join(', ')],
    ['Horário', b.time],
    ['Duração', b.duration],
    ['Tamanho do espaço', b.area],
    ['Caixas de som no local', b.sound],
    ['Público estimado', b.audience],
    ['Idade média', b.averageAge],
    ['Gênero preferido', b.crowdGenre],
    ['Vai ter crianças', b.kids],
    ['Como conheceu a banda', b.source],
    ['Pré-orçamento (simulação do site)', b.estimate],
  ];
  const sections = [lines.filter(([, value]) => value).map(([k, value]) => `${k}: ${value}`).join('\n')];
  if (b.picks.length) sections.push(`Músicas escolhidas do repertório (${b.picks.length}):\n${b.picks.map((p, i) => `${i + 1}. ${p}`).join('\n')}`);
  if (b.suggestions) sections.push(`Sugestões fora do repertório:\n${b.suggestions}`);
  const digits = b.whatsapp.replace(/\D/g, '');
  sections.push(`Responder pelo WhatsApp: https://wa.me/55${digits}`);
  return {
    subject: `Pedido de show: ${b.eventType}, ${when} (${b.plan})`,
    text: sections.join('\n\n'),
    replyTo: b.email || undefined,
  };
}

/** Busy dates for the site's calendar: every show on the band's calendar from today on. */
export function busyDates(db: Db, today: string) {
  const until = isoDay(Date.parse(`${today}T12:00:00-03:00`) + HORIZON_DAYS * DAY);
  return (db.prepare("SELECT DISTINCT date FROM setlists WHERE kind = 'show' AND date >= ? AND date <= ? ORDER BY date").all(today, until) as { date: string }[]).map(
    (r) => r.date,
  );
}

export function mountBooking<E extends Env>(app: Hono<E>, db: Db, opts: { mailer?: Mailer; clientIp: (c: Context<E>) => string }) {
  const limit = new RateLimit(5, 3_600_000);

  app.get('/api/public/availability', (c) => {
    const today = isoDay(Date.now());
    c.header('Cache-Control', 'public, max-age=300');
    return c.json({ today, busy: busyDates(db, today) });
  });

  app.post('/api/public/booking', async (c) => {
    const body = v.obj(await c.req.json());
    // Honeypot: people never see this field, so anything in it came from a bot. Pretend it worked.
    if (typeof body.website === 'string' && body.website.trim()) return c.json({ ok: true });
    const today = isoDay(Date.now());
    const booking = parseBooking(body, today);
    // Counted after validation, so typos the visitor fixes don't use up their attempts.
    if (!limit.take(opts.clientIp(c))) return c.json({ error: 'Muitos pedidos seguidos. Tente de novo mais tarde ou chame no WhatsApp.' }, 429);
    if (booking.date && !booking.flexibleDate && busyDates(db, today).includes(booking.date)) {
      return c.json({ error: 'Essa data já está ocupada. Escolha outra ou marque “data flexível”.' }, 409);
    }
    const id = randomUUID();
    db.prepare('INSERT INTO bookings (id, payload, emailed, created_at) VALUES (?, ?, 0, ?)').run(id, JSON.stringify(booking), Date.now());
    if (!opts.mailer) return c.json({ error: 'O envio por email está desligado. Mande pelo WhatsApp.' }, 503);
    try {
      await opts.mailer(bookingEmail(booking));
    } catch (err) {
      console.error('booking email failed', id, err);
      return c.json({ error: 'Não conseguimos enviar agora. Mande pelo WhatsApp.' }, 502);
    }
    db.prepare('UPDATE bookings SET emailed = 1 WHERE id = ?').run(id);
    return c.json({ ok: true, id });
  });
}
