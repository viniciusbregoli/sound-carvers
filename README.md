<img src="public/favicon.svg" width="64" height="64" alt="">

# soundcarvers-site

Public website of SoundCarvers, a rock cover band from Curitiba: **https://soundcarvers.com.br** (not deployed yet).
It sells the band to people who book shows (bars, events). The cover repertoire and videos lead, booking goes
through WhatsApp, and the band's original songs get a smaller section. Visitor-facing copy is pt-BR.

## Stack

Astro (static output) with Tailwind v4, plus one React island: the booking form. Fonts are self-hosted
(Anton for display, Inter for body). The other interactive pieces (header, reels, floating WhatsApp button) are
small bundled scripts. Astro's CSP support hashes inline scripts into a `<meta>` policy.

Several components are re-implemented from 21st.dev sources (credited in each file's header comment): the spotlight,
grain, marquee, hover-play reel card, admit-one ticket, duotone roster, editorial testimonial, contact form, header
and large-name footer.

## Content

Everything the band edits lives in `src/content/*.json`, validated by the schemas in `src/content.config.ts`:

| File | What |
|---|---|
| `songs.json` | Cover repertoire. `cover` is a file in `public/covers/`; `moments` places the song in the night. |
| `shows.json` | Agenda. `private: true` shows as "Evento fechado". Past dates drop off at the next build. |
| `reels.json` | Video cards. Without `video` the card says "Vídeo em breve". |
| `packages.json`, `faq.json` | Formats and FAQ. |
| `members.json`, `originals.json`, `testimonials.json`, `venues.json` | The band, original songs, quotes (section hidden while empty), venues played. |

Contact details (WhatsApp, email, Instagram) are in `src/site.ts`.

Items with `"placeholder": true` are seed data and render with a striped **EXEMPLO** badge. Replace them before launch.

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
errors.
