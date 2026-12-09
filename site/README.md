<img src="public/favicon.svg" width="64" height="64" alt="">

# soundcarvers-site

Public website of SoundCarvers, a rock cover band from Curitiba: **https://soundcarvers.com.br**.
It sells the band to people who book shows (bars, events). The cover repertoire and videos lead, booking goes
through WhatsApp, and the band's original songs get a smaller section. Visitor-facing copy is pt-BR.

## Stack

Astro (static output) with Tailwind v4, plus one React island: the booking form, loaded only when it scrolls into
view. Fonts are self-hosted: Anton for display, Inter for body, Special Elite for the typewriter bits.
The other interactive pieces (header, reels, kinetic marquee, floating WhatsApp button) are small bundled scripts.
Astro's CSP support hashes inline scripts into a `<meta>` policy, so nothing uses inline `style` attributes.

The hero is a photocopied gig poster taped to a wall (`src/styles/poster.css`: paper, tape, tear-off tabs,
halftone, riso misregistration; the torn edges are static polygons).

Motion lives in `src/styles/motion.css`:
- CSS keyframes for the hero entrance (`.enter-*` with delay classes `.d-N`);
- scroll-driven timelines for reveals and parallax (`.reveal`, `.reveal-title`, `.parallax`, `.parallax-hero`).
  These use longhand properties on purpose: the minifier would otherwise fold them into an `animation` shorthand
  that Chromium rejects;
- a CSS equalizer (`Equalizer.astro`).

The only JS-driven motion is `KineticMarquee.astro`, whose speed and skew follow scroll velocity.
Everything is off under `prefers-reduced-motion`.

Several components are re-implemented from 21st.dev sources (credited in each file's header comment): the
grain, marquee, hover-play reel card, admit-one ticket, duotone roster, editorial testimonial, contact form, header
and large-name footer.

## Content

Everything the band edits lives in `src/content/*.json`, validated by the schemas in `src/content.config.ts`:

| File | What |
|---|---|
| `songs.json` | Cover repertoire. `cover` is a file in `public/covers/`; `featured` puts the song on the home page. |
| `shows.json` | Agenda. `private: true` shows as "Evento fechado". Past dates drop off at the next build. |
| `reels.json` | Video cards. Without `video` the card says "Vídeo em breve". |
| `packages.json`, `faq.json` | Formats and FAQ. |
| `members.json` | The band. Optional `photo` (file name) and `focus` (see Photos). |
| `band-photos.json` | Alt text, `focus` and optional `caption` for the band shots in `src/assets/photos/band/`. |
| `originals.json`, `testimonials.json`, `venues.json` | Original songs, quotes (section hidden while empty), venues played. |

Contact details (WhatsApp, email, Instagram) are in `src/site.ts`.

Items with `"placeholder": true` are seed data and render with a striped **EXEMPLO** badge. Replace them before launch.

## Photos

Photos go in `src/assets/photos/`, not `public/`: Astro resizes them at build time and serves AVIF and WebP
with the original format as fallback, so commit the full-size original. `.jpg`, `.png`, `.webp` and `.avif` all work.
Until a file exists, its spot keeps the placeholder (or the album cover in the hero).

| Spot | File | Shape | Minimum size |
|---|---|---|---|
| Member card | `src/assets/photos/members/<member-id>.jpg` | 4:5 portrait | 1000 × 1250 |
| Hero collage print (replaces the Livin' on a Prayer cover) | `src/assets/photos/band/hero.jpg` | 3:2 landscape | 1600 × 1067 |
| Group banner above the member cards | `src/assets/photos/band/group.jpg` | 21:9 on desktop, 16:9 on phones; shoot 16:9 and keep heads away from the top and bottom edges | 2400 × 1350 |
| Gallery under the member cards | `src/assets/photos/band/<any-name>.jpg` | 3:2 landscape | 1500 × 1000 |

- Member ids are the `id` values in `members.json`: `vini`, `tassy`, `beca`, `athos`, `julio`. To use another
  file name, set `"photo": "athos-palco.jpg"` on that member.
- Band photos only show once they have an entry in `band-photos.json` (alt text is required). `hero` and
  `group` are already there; for a gallery shot add `{ "id": "<file name without extension>", "alt": "…" }`,
  plus optional `"caption"` and `"order"`.
- Use lowercase file names without spaces or accents, e.g. `ensaio-2026.jpg`.
- Every spot crops with `object-fit: cover`. If the crop cuts off someone's head, add a focal point to that
  photo's entry: `"focus": "50% 30%"` means 50% from the left and 30% from the top (like CSS
  `object-position`), so the crop stays around that point. Keywords also work: `"top"`, `"bottom left"`,
  `"center"`. Values snap to steps of 10%, because the CSP rules out inline styles and the classes are
  generated in advance (`@source inline` in `global.css`). Bad values fail the build with a clear message.
- Member photos get the amber duotone and turn to color on hover. Strip any EXIF location data before committing.

## Develop

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # astro check + static build into dist/
npm run preview    # serve dist/ locally
```

Review screenshots (full page, 1440 px and 390 px, into `screenshots/`, which is gitignored) of a running
preview server:

```sh
node scripts/screenshot.mjs http://127.0.0.1:4321 /
```

It uses the globally installed Playwright so the cached Chromium is reused, and exits non-zero on console or CSP
errors. For the still images it freezes scroll-driven and entrance animations at their resting state.
`node scripts/record-hero.mjs http://127.0.0.1:4321` records the hero entrance plus some scrolling into
`screenshots/hero.mp4`.

Note: `astro preview` (Astro 7) detaches into a background daemon; stop it with `npx astro preview stop`.

## Deploy

The site is static and served by `public-caddy` on bregoli (`~/services/public-proxy`). Merges to `main` deploy automatically via `soundcarvers-deploy.timer`. To publish manually:

```sh
../scripts/deploy.sh site              # npm run build, then sync site/dist/ to the served directory
../scripts/deploy.sh site --no-build   # sync the current site/dist/
scripts/deploy.sh                      # same, run directly from site/
```

It rsyncs `dist/` into `~/services/public-proxy/data/sites/soundcarvers-site` (sudo, root-owned), which is
`/data/sites/soundcarvers-site` inside the container. That directory sits in Caddy's existing `/data` volume, so
publishing needs neither a container restart nor a Caddy reload. The other static sites use dedicated read-only
mounts instead; adding one would mean recreating the container and briefly dropping every public site.

Caddy config (`~/services/public-proxy/Caddyfile`): `soundcarvers.com.br` serves the files, `www` redirects to the
apex, and `http://127.0.0.1:28102` is a loopback copy for local checks. They share the `(soundcarvers_site)` snippet:
zstd/gzip, a header CSP that complements the page's `<meta>` CSP (frame-ancestors, base-uri, form-action,
object-src), `immutable` caching for `/_astro/*`, a week for covers/media and `no-cache` for HTML. TLS is ACME
TLS-ALPN-01 on port 443, like the other public sites, so it needs `soundcarvers.com.br` and `www` to resolve to
bregoli's public IP. Edit the Caddyfile in place (it is a single-file bind mount), then
`sudo docker exec public-caddy caddy validate --config /etc/caddy/Caddyfile` and
`sudo docker exec public-caddy caddy reload --config /etc/caddy/Caddyfile --address 127.0.0.1:2020`.

Local check without DNS: `curl -I http://127.0.0.1:28102/`.

