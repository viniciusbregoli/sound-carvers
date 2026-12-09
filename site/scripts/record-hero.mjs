// Records the hero entrance plus a bit of scrolling at 1440x900 and writes screenshots/hero.mp4 (H.264).
// Usage: node scripts/record-hero.mjs [baseUrl]   (needs ffmpeg; Playwright from the global npm install)
import { execFileSync, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
const { chromium } = createRequire(join(globalRoot, 'noop.js'))('playwright');

const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const size = { width: 1440, height: 900 };
const tmp = 'screenshots/.video';
await mkdir(tmp, { recursive: true });

const browser = await chromium.launch({ args: ['--lang=pt-BR'] });
const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, recordVideo: { dir: tmp, size }, locale: 'pt-BR' });
const started = Date.now();
const page = await context.newPage();
await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
const navigated = (Date.now() - started) / 1000;

await page.waitForTimeout(3600); // entrance
await page.mouse.move(980, 420);
await page.waitForTimeout(400);
for (let i = 0; i < 26; i++) {
  await page.mouse.wheel(0, i < 18 ? 70 : 140); // gentle, then faster so the marquee kicks
  await page.waitForTimeout(60);
}
await page.waitForTimeout(900);
for (let i = 0; i < 10; i++) {
  await page.mouse.wheel(0, -120); // scroll back up: the marquee runs backwards
  await page.waitForTimeout(50);
}
await page.waitForTimeout(800);
await context.close();
await browser.close();

const [webm] = (await readdir(tmp)).filter((f) => f.endsWith('.webm'));
const out = 'screenshots/hero.mp4';
execFileSync('ffmpeg', [
  '-loglevel', 'error', '-y',
  '-ss', Math.max(0, navigated - 0.1).toFixed(2),
  '-i', join(tmp, webm),
  '-t', '9.8',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an',
  out,
]);
await rm(tmp, { recursive: true, force: true });
console.log(out);
