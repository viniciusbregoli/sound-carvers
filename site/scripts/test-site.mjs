import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import pricing from '../src/content/pricing.json' with { type: 'json' };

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
    if (message.type() === 'error') problems.push(message.text());
  });

  // Keep the built CSP active and prevent the booking test from contacting WhatsApp.
  const origin = 'https://soundcarvers.test';
  const today = '2031-01-28';
  let availability = { today, busy: [today, '2031-01-30', '2031-02-01', '2031-02-09'] };
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/public/availability') return route.fulfill({ json: availability });
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (path.endsWith('.mp4')) videos.push(path);
    await route.fulfill({ path: join('dist', extname(path) ? path : path + '.html') });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => { window.copiedRequest = text; } },
    });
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
  if (pricing.placeholder) {
    assert.doesNotMatch(await page.locator('#contrate').textContent(), /R\$|simulação|valores de exemplo/i);
    assert.equal(await page.locator('[data-quote]').count(), 0);
    assert.doesNotMatch(await page.locator('astro-island:has(form)').getAttribute('props'), /guaranteedSong|includedDuration/);
  }
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.locator('[role=radiogroup] label span').evaluateAll((labels) =>
      labels.every((label) => label.scrollWidth <= label.clientWidth),
    ), 'Plan text spills out at ' + width);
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
  const estimateBefore = pricing.placeholder ? null : await page.locator('[data-estimate]').innerText();
  const speakers = page.locator('form select').nth(3);
  await speakers.selectOption('Não');
  await page.locator('form select').nth(2).selectOption({ index: 1 });
  if (!pricing.placeholder) {
    assert.match(await page.locator('[data-quote]').innerText(), /Som da banda/);
    assert.notEqual(await page.locator('[data-estimate]').innerText(), estimateBefore);
    assert.match(await page.locator('[data-quote]').innerText(), /simulação/i);
  }

  await page.uncheck('[name=flexibleDate]');
  await submit();
  await focused('[data-day="2031-01-29"]');
  const nextMonth = page.locator('[aria-label="Próximo mês"]');
  await nextMonth.focus();
  await press('Tab');
  await focused('[data-day="2031-01-29"]');
  await press('ArrowRight');
  await focused('[data-day="2031-01-31"]');
  await press('ArrowRight');
  await focused('[data-day="2031-02-02"]');
  await press('ArrowDown');
  await focused('[data-day="2031-02-16"]');
  await press('ArrowUp');
  await press('ArrowLeft');
  await focused('[data-day="2031-01-31"]');
  await nextMonth.click();
  await press('Tab');
  await focused('[data-day="2031-02-02"]');
  await press('Enter');
  assert.equal(await page.locator('[data-day="2031-02-02"]').getAttribute('aria-pressed'), 'true');

  await submit();
  const booking = new URL(await page.evaluate(() => window.bookingUrl));
  assert.equal(booking.hostname, 'wa.me');
  const text = booking.searchParams.get('text');
  assert.match(text, /Carla\?.*Plano:\* Premium.*02\/02\/2031.*Batel, Curitiba.*Legião Urbana/s);
  if (pricing.placeholder) assert.doesNotMatch(text, /R\$|simulação/i);
  else assert.match(text, /Pré-orçamento \(simulação\):\* R\$/);
  assert.match(await page.locator('form [role=status]').innerText(), /Abrimos o WhatsApp/);
  await page.locator('form button', { hasText: 'Copiar pedido' }).click();
  assert.equal(await page.evaluate(() => window.copiedRequest), text);

  availability = { today: '2031-01-31', busy: ['2031-01-31'] };
  await page.reload();
  await page.locator('form').scrollIntoViewIfNeeded();
  await nextMonth.waitFor();
  assert.match(await page.locator('form').innerText(), /Não há datas livres neste mês/);
  assert.equal(await page.locator('[data-day][tabindex="0"]').count(), 0);
  await nextMonth.focus();
  await press('Enter');
  await press('Tab');
  await focused('[data-day="2031-02-01"]');

  // A malformed feed must not be mistaken for an empty calendar.
  availability = { today };
  await page.reload();
  await page.locator('form').scrollIntoViewIfNeeded();
  const preferred = page.locator('[name=date]');
  await preferred.waitFor();
  assert.equal(await page.locator('[data-day]').count(), 0);
  assert.match(await page.locator('form').innerText(), /Agenda indisponível/);
  await page.fill('[name=name]', 'Carla');
  await page.fill('[name=whatsapp]', '41999999999');
  await page.locator('form select').first().selectOption({ index: 1 });
  await page.locator('form select').nth(1).selectOption('Curitiba');
  await page.fill('[name=place]', 'Batel');
  await preferred.fill('2020-01-01');
  await page.locator('form button', { hasText: 'Copiar pedido' }).click();
  assert.equal(await page.evaluate(() => window.copiedRequest), undefined);
  await submit();
  await focused('[name=date][aria-invalid=true]');
  await preferred.fill('2099-05-10');
  await submit();
  const fallback = new URL(await page.evaluate(() => window.bookingUrl));
  assert.match(fallback.searchParams.get('text'), /Data a confirmar:\* 10\/05\/2099/);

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
