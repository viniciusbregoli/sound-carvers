import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import { createMusic } from './music.ts';
import { createFiles } from './files.ts';
import { isoDay } from './booking.ts';
import type { Mail } from './mail.ts';

const SITE = 'https://soundcarvers.com.br';
const inDays = (n: number) => isoDay(Date.now() + n * 86_400_000);

function setup(opts: { mailer?: 'ok' | 'fail' | 'none' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'setlist-booking-'));
  const db = openDb(dir);
  const sent: Mail[] = [];
  const mode = opts.mailer ?? 'ok';
  const app = createApp(db, {
    bandPassword: 'correct horse', secureCookies: false, bandName: 'Test', enrichOnAdd: false, publicOrigin: SITE,
    music: createMusic(join(dir, 'covers')), files: createFiles(join(dir, 'files')),
    mailer:
      mode === 'none'
        ? undefined
        : async (mail) => {
            if (mode === 'fail') throw new Error('provider down');
            sent.push(mail);
          },
  });
  let cookie = '';
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(path, {
      method,
      headers: { 'content-type': 'application/json', host: 'setlist.soundcarvers.com.br', ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    return { status: res.status, body: data, headers: res.headers };
  };
  const count = () => ({ ...(db.prepare('SELECT COUNT(*) AS n, SUM(emailed) AS emailed FROM bookings').get() as { n: number; emailed: number | null }) });
  return { call, sent, count, cleanup: () => { db.close(); rmSync(dir, { recursive: true }); } };
}

const request = (extra: Record<string, unknown> = {}) => ({
  name: 'Carla Souza', whatsapp: '(41) 99999-9999', email: 'carla@example.com', eventType: 'Casamento', date: inDays(30),
  place: 'Batel', region: 'Curitiba', area: 'Médio (50 a 150 pessoas)', sound: 'Sim, 2', averageAge: '26 a 35 anos', kids: 'Não', plan: 'Premium', picks: ['Zombie – The Cranberries', 'Tempo Perdido – Legião Urbana'],
  suggestions: 'Evidências', estimate: 'R$ 2.000 a R$ 2.600', ...extra,
});

test('availability lists future show dates only, without logging in', async () => {
  const { call, cleanup } = setup();
  await call('POST', '/api/login', { password: 'correct horse' });
  await call('POST', '/api/setlists', { name: 'Show', kind: 'show', date: inDays(10) });
  await call('POST', '/api/setlists', { name: 'Old show', kind: 'show', date: inDays(-3) });
  await call('POST', '/api/setlists', { name: 'Ensaio', kind: 'rehearsal', date: inDays(12) });
  await call('POST', '/api/logout');
  const res = await call('GET', '/api/public/availability', undefined, { origin: SITE });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.busy, [inDays(10)]);
  assert.equal(res.body.today, inDays(0));
  assert.equal(res.headers.get('access-control-allow-origin'), SITE);
  // The rest of the API still needs the password.
  assert.equal((await call('GET', '/api/state')).status, 401);
  cleanup();
});

test('booking is stored and emailed to the band', async () => {
  const { call, sent, count, cleanup } = setup();
  const res = await call('POST', '/api/public/booking', request(), { origin: SITE });
  assert.equal(res.status, 200);
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /Casamento.*Premium/);
  assert.match(sent[0].text, /Carla Souza/);
  assert.match(sent[0].text, /Local: Batel, Curitiba/);
  assert.match(sent[0].text, /Caixas de som no local: Sim, 2/);
  assert.match(sent[0].text, /Idade média: 26 a 35 anos/);
  assert.match(sent[0].text, /1\. Zombie – The Cranberries\n2\. Tempo Perdido/);
  assert.match(sent[0].text, /Sugestões fora do repertório:\nEvidências/);
  assert.match(sent[0].text, /https:\/\/wa\.me\/5541999999999/);
  assert.equal(sent[0].replyTo, 'carla@example.com');
  assert.deepEqual(count(), { n: 1, emailed: 1 });
  cleanup();
});

test('booking validation, busy dates and other sites', async () => {
  const { call, sent, cleanup } = setup();
  assert.equal((await call('POST', '/api/public/booking', request({ whatsapp: '123' }))).status, 400);
  assert.equal((await call('POST', '/api/public/booking', request({ date: inDays(-1) }))).status, 400);
  assert.equal((await call('POST', '/api/public/booking', request({ date: null }))).status, 400);
  assert.equal((await call('POST', '/api/public/booking', request({ picks: 'Zombie' }))).status, 400);
  assert.equal((await call('POST', '/api/public/booking', request({ email: 'nope' }))).status, 400);
  assert.equal((await call('POST', '/api/public/booking', request({ date: null, flexibleDate: true }))).status, 200);

  await call('POST', '/api/login', { password: 'correct horse' });
  await call('POST', '/api/setlists', { name: 'Show', kind: 'show', date: inDays(30) });
  assert.equal((await call('POST', '/api/public/booking', request())).status, 409);

  assert.equal((await call('POST', '/api/public/booking', request(), { origin: 'https://evil.example' })).status, 403);
  const preflight = await call('OPTIONS', '/api/public/booking', undefined, { origin: SITE, 'access-control-request-method': 'POST' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), SITE);
  assert.equal(sent.length, 1);
  cleanup();
});

test('booking honeypot, rate limit and mail failures', async () => {
  const quiet = setup();
  assert.equal((await quiet.call('POST', '/api/public/booking', request({ website: 'http://spam' }))).status, 200);
  assert.equal(quiet.sent.length, 0);
  for (let i = 0; i < 5; i++) {
    assert.equal((await quiet.call('POST', '/api/public/booking', request({ date: inDays(40 + i) }), { 'x-forwarded-for': '203.0.113.7' })).status, 200);
  }
  assert.equal((await quiet.call('POST', '/api/public/booking', request(), { 'x-forwarded-for': '203.0.113.7' })).status, 429);
  quiet.cleanup();

  const failing = setup({ mailer: 'fail' });
  assert.equal((await failing.call('POST', '/api/public/booking', request())).status, 502);
  assert.deepEqual(failing.count(), { n: 1, emailed: 0 });
  failing.cleanup();

  const off = setup({ mailer: 'none' });
  assert.equal((await off.call('POST', '/api/public/booking', request())).status, 503);
  assert.deepEqual(off.count(), { n: 1, emailed: 0 });
  off.cleanup();
});
