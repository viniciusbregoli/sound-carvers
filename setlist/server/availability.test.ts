import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import { createMusic } from './music.ts';
import { createFiles } from './files.ts';
import { isoDay } from './availability.ts';

const SITE = 'https://soundcarvers.com.br';
const inDays = (n: number) => isoDay(Date.now() + n * 86_400_000);

test('availability lists future show dates only, without logging in', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'setlist-availability-'));
  const db = openDb(dir);
  const app = createApp(db, {
    bandPassword: 'correct horse', secureCookies: false, bandName: 'Test', enrichOnAdd: false, publicOrigin: SITE,
    music: createMusic(join(dir, 'covers')), files: createFiles(join(dir, 'files')),
  });
  let cookie = '';
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(path, {
      method,
      headers: { 'content-type': 'application/json', host: 'localhost', ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    return res;
  };

  await call('POST', '/api/login', { password: 'correct horse' });
  await call('POST', '/api/setlists', { name: 'Show', kind: 'show', date: inDays(10) });
  await call('POST', '/api/setlists', { name: 'Old show', kind: 'show', date: inDays(-3) });
  await call('POST', '/api/setlists', { name: 'Ensaio', kind: 'rehearsal', date: inDays(12) });
  await call('POST', '/api/logout');

  const res = await call('GET', '/api/public/availability', undefined, { origin: SITE });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { today: inDays(0), busy: [inDays(10)] });
  assert.equal(res.headers.get('access-control-allow-origin'), SITE);
  const other = await call('GET', '/api/public/availability', undefined, { origin: 'https://evil.example' });
  assert.equal(other.headers.get('access-control-allow-origin'), null);
  // The rest of the API still needs the password.
  assert.equal((await call('GET', '/api/state')).status, 401);
  db.close();
  rmSync(dir, { recursive: true });
});
