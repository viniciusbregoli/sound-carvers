<img src="public/favicon.svg" width="64" height="64" alt="">

# soundcarvers-site

Public website of SoundCarvers, a rock cover band from Curitiba: **https://soundcarvers.com.br**.
It sells the band to people who book shows (bars, events). The cover repertoire and videos lead, booking goes
through WhatsApp, and the band's original songs get a smaller section. Visitor-facing copy is pt-BR.

## Stack

Astro (static output) with Tailwind v4, plus one React island: the booking form, loaded only when it scrolls into
view. Fonts are self-hosted: Anton for display and Inter for body; film-edge captions use the system monospace.
The other interactive pieces (header, reels, kinetic marquee, floating WhatsApp button) are small bundled scripts.
Astro's CSP support hashes inline scripts into a `<meta>` policy, so nothing uses inline `style` attributes.

## Visual identity: Monólito Esculpido

Cinematic and heavy, like an album cover shot on 35mm at a gig. The palette is fixed and lives in `@theme` in
`src/styles/global.css`:

| Token | Hex | Use |
|---|---|---|
| `obsidian`, `obsidian-2` | `#0B0D10`, `#0E1014` | page backgrounds |
| `graphite`, `graphite-2` | `#171A20`, `#232730` | surfaces and cards |
| `bone`, `stone` | `#EDE6D8`, `#A39B8F` | primary and secondary text |
| `bronze`, `bronze-hot`, `bronze-deep` | `#B38A5A`, `#C89E6C`, `#6B533B` | accents, CTAs, hairlines; hover; depth |

The brand mark is the `SC` monogram carved inside a bronze ring (`src/assets/monogram.svg`, rendered by
`Logo.astro`; `public/favicon.svg` is the same mark on an obsidian disc). Shared classes in `global.css`:
`.display` (Anton caps), `.eyebrow`, `.film-label` (35mm edge-print captions), `.ticks` (architectural corner
ticks), `.grade` (common photo grade) and the `.btn` family.

Motion lives in `src/styles/motion.css`:
- CSS keyframes for the hero entrance (`.enter-settle`, `.enter-carve`, `.enter-rise`, `.enter-fade`, `.enter-draw`
  with delay classes `.d-N`);
- scroll-driven timelines for reveals and parallax (`.reveal`, `.reveal-title`, `.parallax`, `.parallax-hero`).
  These use longhand properties on purpose: the minifier would otherwise fold them into an `animation` shorthand
  that Chromium rejects;
- a CSS equalizer (`Equalizer.astro`).

The only JS-driven motion is `KineticMarquee.astro`, whose speed and skew follow scroll velocity.
Everything is off under `prefers-reduced-motion`.

Several components are re-implemented from 21st.dev sources (credited in each file's header comment): the
grain, marquee, hover-play reel card, editorial testimonial, contact form, header and large-name footer.

## Content

Everything the band edits lives in `src/content/*.json`, validated by the schemas in `src/content.config.ts`:

| File | What |
|---|---|
| `songs.json` | Cover repertoire. `cover` is a file in `public/covers/`; `featured` puts the song on the home page. |
| `shows.json` | Agenda. `private: true` shows as "Evento fechado". Past dates drop off at the next build. |
| `reels.json` | Video cards. Without `video` the card says "Vídeo em breve". |
| `packages.json`, `faq.json` | Formats and FAQ. |
| `members.json` | The band. Optional `photo` (file name) and `focus` (see Photos). |
| `originals.json`, `testimonials.json`, `venues.json` | Original songs, quotes (section hidden while empty), venues played. |

Contact details (WhatsApp, email, Instagram) are in `src/site.ts`.

The home page shows the `featured` songs; `/repertorio` (`src/pages/repertorio.astro`) lists the whole of `songs.json`,
grouped nacional / internacional, with a filter (`/` focuses it, Esc clears it).

Items with `"placeholder": true` are seed data and render with a striped **EXEMPLO** badge. Replace them before launch.

## Photos

Photos go in `src/assets/photos/`, not `public/`: Astro resizes them at build time and serves AVIF and WebP
with the original format as fallback, so commit the full-size original. Only spontaneous photos of the band
playing are used; no posed shots.

The approved live shots are in `src/assets/photos/live/` and listed, with alt text, caption, frame number and
focal point, in `src/lib/live-photos.ts`. Sections import them by key:

| Frame | Key | Where |
|---|---|---|
| 01 | `banda` | A banda (diptych, color) |
| 02 | `bandaNoir` | A banda (diptych, black and white) |
| 03 | `vocalBatera` | Hero (inset portrait, large screens) |
| 04 | `quarteto` | Hero background, OG/link preview image |
| 05 | `dupla` | Agenda |
| 06 | `vertical` | Vídeos |
| 07 | `trio` | Contato / orçamento backdrop |
| 08 | `palco` | Formatos (banda completa) |
| 09 | `closeup` | Formatos (acústico) |

All nine also appear in the **Ao vivo** gallery (`LiveGallery.astro`), which opens a keyboard-navigable lightbox
(arrow keys, Esc). To add a shot, drop the file in `src/assets/photos/live/` and add an entry to `livePhotos`.

Member photos are optional: `src/assets/photos/members/<member-id>.jpg` (4:5 portrait, at least 1000 × 1250),
where the ids are the `id` values in `members.json` (`vini`, `tassy`, `beca`, `athos`, `julio`). To use another file
name, set `"photo": "athos-palco.jpg"` on that member.

- Use lowercase file names without spaces or accents, e.g. `ensaio-2026.jpg`.
- Every spot crops with `object-fit: cover`. If the crop cuts off someone's head, set a focal point:
  `"50% 30%"` means 50% from the left and 30% from the top (like CSS `object-position`). Keywords also work:
  `"top"`, `"bottom left"`, `"center"`. Values snap to steps of 10%, because the CSP rules out inline styles and the
  classes are generated in advance (`@source inline` in `global.css`). Bad values fail the build with a clear message.
- Strip any EXIF location data before committing.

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

