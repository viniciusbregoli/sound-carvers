// Public endpoint for the band's website (soundcarvers.com.br): which dates already have a show,
// so the booking calendar can strike them out. No session needed; only dates leave the app.
import type { Env, Hono } from 'hono';
import type { Db } from './db.ts';

const DAY = 86_400_000;
/** How far ahead the calendar on the site can look. */
const HORIZON_DAYS = 400;

/** YYYY-MM-DD in Curitiba, so "today" flips at local midnight. */
export const isoDay = (at: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(at);

/** Every show on the band's calendar from today on (rehearsals don't count). */
export function busyDates(db: Db, today: string) {
  const until = isoDay(Date.parse(`${today}T12:00:00-03:00`) + HORIZON_DAYS * DAY);
  return (db.prepare("SELECT DISTINCT date FROM setlists WHERE kind = 'show' AND date >= ? AND date <= ? ORDER BY date").all(today, until) as { date: string }[]).map(
    (r) => r.date,
  );
}

export function mountAvailability<E extends Env>(app: Hono<E>, db: Db, opts: { publicOrigin?: string }) {
  app.get('/api/public/availability', (c) => {
    const today = isoDay(Date.now());
    // The site may call this host directly instead of through its own origin.
    if (opts.publicOrigin && c.req.header('origin') === opts.publicOrigin) {
      c.header('Access-Control-Allow-Origin', opts.publicOrigin);
      c.header('Vary', 'Origin');
    }
    c.header('Cache-Control', 'public, max-age=300');
    return c.json({ today, busy: busyDates(db, today) });
  });
}
