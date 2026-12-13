// Full-page review screenshots of a running local server, plus any console/CSP errors.
// Usage: node scripts/screenshot.mjs [baseUrl] [path...]
// Playwright comes from the global npm install so its cached Chromium is reused.
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
const { chromium } = createRequire(join(globalRoot, 'noop.js'))('playwright');

const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const paths = process.argv.length > 3 ? process.argv.slice(3) : ['/'];
const viewports = [
  { name: 'desktop', width: 1440, height: 900, deviceScaleFactor: 1 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];

await mkdir('screenshots', { recursive: true });
const browser = await chromium.launch({ args: ['--lang=pt-BR'] });
let problems = 0;

for (const path of paths) {
  for (const vp of viewports) {
    const { name, ...opts } = vp;
    // bypassCSP only so the capture-only style below can be injected; the page's own CSP errors are still logged.
    const context = await browser.newContext({ viewport: { width: opts.width, height: opts.height }, ...opts, locale: 'pt-BR', bypassCSP: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(base + path, { waitUntil: 'networkidle' });
    const favicon = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="icon"]');
      if (!link) return false;
      const image = new Image();
      image.src = link.href;
      await image.decode().catch(() => {});
      return image.naturalWidth === 64 && image.naturalHeight === 64;
    });
    if (!favicon) errors.push('Expected a 64 × 64 favicon');
    await page.evaluate(() => document.fonts.ready);
    // Scroll through once so client:visible islands hydrate and lazy images load.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(3200); // let the hero entrance finish
    // A full-page capture never scrolls, so sections below the fold would sit at the start of their scroll-driven
    // reveal (invisible). Chromium's beyond-viewport capture also drops some pieces whose entrance animation started
    // late. Freeze all of them at their resting state (which is what a visitor sees) for the still image.
    await page.addStyleTag({
      content: '.reveal,.reveal-title,.parallax,.parallax-hero,[class*="enter-"]{animation:none!important}',
    });
    await page.waitForTimeout(100);
    const slug = path === '/' ? 'home' : path.replace(/^\/|\/$/g, '').replaceAll('/', '-');
    const file = `screenshots/${slug}-${name}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(`${file}${errors.length ? `  ${errors.length} error(s)` : ''}`);
    for (const e of errors) console.log(`  ! ${e}`);
    problems += errors.length;
    await context.close();
  }
}

await browser.close();
process.exit(problems ? 1 : 0);
