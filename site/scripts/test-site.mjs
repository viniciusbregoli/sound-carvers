import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
const { chromium } = createRequire(join(globalRoot, 'noop.js'))('playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

try {
  const page = await browser.newPage({ locale: 'pt-BR', reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const problems = [];
  const videos = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    // The booking test makes the API fail on purpose once.
    if (message.location().url.endsWith('/api/public/booking')) return;
    if (message.type() === 'error') problems.push(message.text());
  });

  // Keep the built CSP active and prevent the booking test from contacting WhatsApp.
  const origin = 'https://soundcarvers.test';
  // The setlist app's public API, faked: today is taken, bookings answer with `bookingStatus`.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const bookings = [];
  let bookingStatus = 502;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/public/availability') return route.fulfill({ json: { today, busy: [today] } });
    if (url.pathname === '/api/public/booking') {
      bookings.push(route.request().postDataJSON());
      return route.fulfill({ status: bookingStatus, json: bookingStatus === 200 ? { ok: true } : { error: 'Não conseguimos enviar agora.' } });
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (path.endsWith('.mp4')) videos.push(path);
    await route.fulfill({ path: join('dist', extname(path) ? path : path + '.html') });
  });
  await page.addInitScript(() => {
    window.open = (url) => {
      window.bookingUrl = url;
    };
  });

  const press = (key) => page.keyboard.press(key);
  const focused = (selector) => page.locator(selector + ':focus').waitFor();
  await page.goto(origin);
  await page.locator('form').scrollIntoViewIfNeeded();
  await page.locator('astro-island:not([ssr]) form').waitFor();
  await page.locator(`[data-day="${today}"][disabled]`).waitFor();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const clipped = await page.locator('form, form input, form select, form button, form a').evaluateAll((fields) =>
      fields
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return box.left < 0 || box.right > innerWidth;
        })
        .map((el) => el.name || el.tagName),
    );
    assert.deepEqual(clipped, [], 'Clipped booking fields at ' + width);
  }
  assert.deepEqual(videos, []);
  const clips = page.locator('[data-hero] [data-viewer="player"]');
  assert.equal(await clips.count(), 3);
  await clips.first().click();
  await focused('#player .close');
  for (let i = 0; i < 3; i++) {
    if (i) await press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#player [data-slide]:not([hidden]) video').currentTime > 0);
    assert.equal(await page.locator('video[src]').getAttribute('src'), await clips.nth(i).getAttribute('href'));
  }
  await press('Escape');
  await page.locator('video[src]').waitFor({ state: 'detached' });
  await focused('[data-hero] [data-viewer="player"]');
  await page.locator('#ao-vivo [data-viewer="player"]').nth(1).click();
  assert.equal(await page.locator('video[src]').getAttribute('src'), await clips.nth(1).getAttribute('href'));
  await page.locator('#player .close').click();

  await page.setViewportSize({ width: 390, height: 844 });
  const members = page.locator('[data-viewer="profiles"]');
  assert.equal(await members.count(), 5);
  for (const member of await members.all()) {
    await member.click();
    const slide = page.locator('#profiles [data-slide]:not([hidden])');
    assert.equal(await slide.getAttribute('data-slide'), await member.getAttribute('data-key'));
    await slide.locator('img').evaluate((img) => img.decode());
    assert.match(await slide.locator('a').getAttribute('href'), /^https:\/\/instagram\.com\//);
    await press('Escape');
    await focused('[data-viewer="profiles"]');
  }

  await page.locator('[data-viewer="photos"]').first().click();
  await press('ArrowLeft');
  assert.ok(await page.locator('#photos [data-slide]').last().isVisible());
  await page.locator('#photos [data-step="1"]').click();
  assert.ok(await page.locator('#photos [data-slide]').first().isVisible());
  for (const slide of await page.locator('#photos [data-slide]').all()) {
    await slide.locator('img').evaluate((img) => img.decode());
    await press('ArrowRight');
  }
  await press('Escape');

  await members.first().click();
  await page.locator('#profiles [data-slide]:visible a').focus();
  await press('ArrowRight');
  await focused('#profiles .close');
  await press('ArrowLeft');
  assert.ok(await page.locator('#profiles [data-slide]').first().isVisible());
  await page.locator('#profiles [data-step="1"]').focus();
  await press('ArrowRight');
  await focused('#profiles [data-step="1"]');
  await press('ArrowLeft');
  await page.locator('#profiles .stage').evaluate((stage) => {
    const point = (clientX) => new Touch({ identifier: 0, target: stage, clientX, clientY: 120 });
    stage.dispatchEvent(new TouchEvent('touchstart', { touches: [point(260)] }));
    stage.dispatchEvent(new TouchEvent('touchend', { changedTouches: [point(40)] }));
  });
  assert.equal(
    await page.locator('#profiles [data-slide]:not([hidden])').getAttribute('data-slide'),
    await members.nth(1).getAttribute('data-key'),
  );
  await press('Escape');

  await page.locator('[data-menu-open]').click();
  await focused('#commands button');
  assert.match(await page.locator('#commands').innerText(), /Shift.*Tab/i);
  await press('Tab');
  await focused('#commands [data-hotkey="A"]');
  await press('Shift+Tab');
  await focused('#commands button');
  await press('Escape');
  await focused('[data-menu-open]');
  for (const key of ['Control+k', 'Meta+k', '?']) {
    await press(key);
    await focused('#commands button');
    await press('Escape');
  }
  await press('?');
  await press('c');
  await page.waitForURL('**/#contrate');
  const submit = () => page.locator('form [type=submit]').click();
  await submit();
  await focused('[name=name][aria-invalid=true]');
  await page.keyboard.type('Carla?');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.equal(new URL(page.url()).hash, '#contrate');
  await page.fill('[name=whatsapp]', '41999999999');
  await submit();
  await focused('select[aria-invalid=true]');
  await page.locator('form select').first().selectOption({ index: 1 });
  await page.check('[name=flexibleDate]');
  await page.fill('[name=place]', 'Batel');
  await submit();
  await focused('select[aria-invalid=true]');
  await page.locator('select[aria-invalid=true]').selectOption('Curitiba');

  // Premium: pick songs from the repertoire, answer the sound questions and watch the simulation follow.
  await page.locator('label', { has: page.locator('[name=plan][value=premium]') }).click();
  await page.locator('[data-song-section] [type=search]').fill('legiao');
  await page.locator('[name=picks]').first().check();
  await page.locator('[data-song-section] [type=search]').fill('');
  await page.locator('[name=picks]:not(:checked)').first().check();
  assert.equal(await page.locator('[name=picks]:checked').count(), 2);
  const estimateBefore = await page.locator('[data-estimate]').innerText();
  const speakers = page.locator('form select').nth(3);
  await speakers.selectOption('Não');
  await page.locator('form select').nth(2).selectOption({ index: 1 });
  assert.match(await page.locator('[data-quote]').innerText(), /Som da banda/);
  assert.notEqual(await page.locator('[data-estimate]').innerText(), estimateBefore);
  assert.match(await page.locator('[data-quote]').innerText(), /simulação/i);

  // Choosing a date: the taken day can't be picked, a free one can.
  const free = page.locator('[data-day]:not([disabled])').first();
  await free.click();
  assert.equal(await free.getAttribute('aria-pressed'), 'true');

  // The API fails: the visitor is pointed to WhatsApp with the request already written.
  await submit();
  await page.locator('[data-delivery].text-red-300').waitFor();
  await page.getByRole('button', { name: 'WhatsApp' }).click();
  const booking = new URL(await page.evaluate(() => window.bookingUrl));
  assert.equal(booking.hostname, 'wa.me');
  assert.match(booking.searchParams.get('text'), /Carla\?.*Premium.*Batel, Curitiba.*Legião Urbana/s);

  bookingStatus = 200;
  await submit();
  await page.locator('[data-booking-sent]').waitFor();
  const sent = bookings.at(-1);
  assert.equal(sent.plan, 'Premium');
  assert.equal(sent.region, 'Curitiba');
  assert.equal(sent.sound, 'Não');
  assert.equal(sent.picks.length, 2);
  assert.match(sent.estimate, /^R\$/);
  assert.equal(sent.website, '');

  await press('Control+k');
  await press('l');
  await page.waitForURL('**/repertorio');
  await press('i');
  await press('?');
  await focused('#commands button');
  assert.equal(new URL(page.url()).pathname, '/repertorio');
  await page.uncheck('#quick-keys');
  await press('Escape');
  await page.reload();
  await press('?');
  await press('/');
  assert.equal(await page.locator('dialog[open], #song-filter:focus').count(), 0);
  assert.equal(await page.locator('#song-filter + kbd').isVisible(), false);
  await press('Meta+k');
  await focused('#commands button');
  await page.check('#quick-keys');
  await press('Escape');
  assert.ok(await page.locator('#song-filter + kbd').isVisible());
  assert.equal(await page.locator('[data-fab]').count(), 0);
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(await page.locator('[data-song] p').evaluateAll((rows) => rows.every((row) => row.scrollWidth <= row.clientWidth)));
  await press('/');
  await focused('#song-filter');
  await page.keyboard.type('tempo perdido');
  assert.equal(await page.locator('[data-song]:visible').count(), 1);
  await press('Escape');
  assert.equal(await page.locator('#song-filter').inputValue(), '');
  await page.selectOption('#genre-filter', 'Pop rock');
  assert.equal(await page.locator('[data-song]:visible').count(), 3);
  await page.selectOption('#artist-filter', 'Los Hermanos');
  assert.equal(await page.locator('[data-song]:visible').count(), 1);
  await page.selectOption('#genre-filter', '');
  await page.selectOption('#artist-filter', '');
  await page.locator('[data-key="tempo-perdido"]').click();
  await page.waitForFunction(() => document.querySelector('video[src]').currentTime > 0);
  assert.equal(await page.locator('video[src]').getAttribute('src'), '/media/reels/tempo-perdido.mp4');
  await press('Escape');
  for (const path of ['/', '/repertorio', '/termos', '/privacidade']) {
    await page.goto(origin + path);
    const dimensions = await page.locator('link[rel="icon"]').evaluate(async (link) => {
      const img = new Image();
      img.src = link.href;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    assert.deepEqual(dimensions, [64, 64]);
    assert.equal(await page.locator('main').count(), 1);
  }
  assert.deepEqual(problems, []);
  console.log('Passed layout, playback, profiles, gallery, shortcuts, booking, calendar, budget and repertoire checks.');
} finally {
  await browser.close();
}
