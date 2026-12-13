<img src="src/assets/favicon.jpg" width="64" alt="">

# soundcarvers-site

[SoundCarvers](https://soundcarvers.com.br) is a rock cover band from Curitiba. The site is in Brazilian Portuguese.

## Brasa

The homepage opens with a live photo and the first three clips in show order. The member portraits open individual
profiles with bios, influences and Instagram links. The full gallery includes the stage photos and backstage shots.

Astro builds static pages with Tailwind v4. Instrument Serif and Inter are self-hosted. The warm photo filters and
palette live in `src/styles/global.css` and the component styles. The header and the 64 px favicon share the gold
emblem in `src/assets/favicon.jpg`. The booking form loads React when it comes into view. The visitor can review
the request in WhatsApp, copy it or use email. Contact details live in `src/site.ts`.

Press `?`, `Cmd+K` or `Ctrl+K` to open the menu. Use Tab or Shift+Tab to move between links. Letter shortcuts
work only inside the menu. On `/repertorio`, press `/` to focus the search field and Esc to clear it. The menu
has a checkbox to disable `?` and `/`. The browser saves this preference when local storage is available.

In a viewer, use the arrow keys to change slides and Esc to close. The gallery and member profiles also accept horizontal swipes.

## Content

Astro validates the JSON files in `src/content/` against `src/content.config.ts`.

| File | Usage |
|---|---|
| `songs.json` | The full repertoire. The homepage shows up to nine songs with covers from `public/covers/`, prioritizing `featured` entries. `genre` feeds the genre filter on `/repertorio` and the song picker in the booking form. |
| `reels.json` | One recording per song. Match the song ID, set the date, duration in seconds and display order. |
| `members.json` | Portrait file, focal point, name, instrument, bio, influences and Instagram handle. |
| `packages.json` | The plans (Padrão, Premium, Plus), shown under Contato and as the first step of the booking form. `price` is the plan's base fee in reais, `songPicks` how many repertoire songs the client chooses, `suggestions` whether songs outside the repertoire are not offered (`none`), considered without guarantee (`consulta`) or guaranteed (`garantida`), up to `maxSuggestions`. |
| `pricing.json` | The rest of the budget simulation: extra fee per show length, sound fee and speakers needed per space size, travel fee per region, fee per guaranteed song and the margin on the upper bound. The `areas` and `regions` keys are the form's options. While `placeholder` is `true` the form shows a "Valores de exemplo" badge and the build prints a warning. |
| `faq.json` | Expandable questions under the plans. Items marked `placeholder` stay hidden. |
| `testimonials.json` | The section stays hidden while the list is empty. |

Each recording needs `public/media/reels/<id>.mp4` and `src/assets/photos/reels/<id>.jpg`. The build checks
for both files and a matching song. Use a vertical MP4 with H.264 video and AAC audio. Only poster images load
before a visitor selects a clip. Closing the player or changing tracks releases the previous video.

## Booking

The form under Contato (`src/components/BookingForm.tsx`) walks the visitor through the plan, a date, the event, the
songs (plans with `songPicks` or `suggestions`) and the audience, and keeps a budget simulation
(`src/lib/quote.ts`) up to date as they answer. The estimate is a range: answers left blank widen it. The form says
plainly that it is a simulation and that the final quote comes after the band talks to the client.

The calendar and the email come from the setlist app (`setlist/server/booking.ts`):

- `GET /api/public/availability` lists the dates that already have a show; the calendar strikes them out. If the
  request fails the calendar still works and says the band will confirm the date.
- `POST /api/public/booking` checks the request, stores it and emails it to banda@soundcarvers.com.br. If it fails,
  the form asks the visitor to send it over WhatsApp with the message already written.

By default the site calls `/api/public/*` on its own origin, which Caddy proxies to the setlist app (see Deploy). Set
`PUBLIC_BOOKING_API=https://setlist.soundcarvers.com.br` at build time to call the setlist host directly instead;
that needs `PUBLIC_SITE_ORIGIN` on the setlist app and the host in the site's `connect-src`.

## Photos

Put original photos in `src/assets/photos/`. Astro generates AVIF and WebP sizes with a fallback in the source
format. Register gallery shots in `src/lib/live-photos.ts` with alt text and an optional focal point. The first
three gallery images are chosen in `LiveGallery.astro`. The hero and link previews use `quarteto`.

Member portraits default to `src/assets/photos/members/<id>.jpg`. Set `photo` in `members.json` to override the file
name. Tassy's original portrait gets a warm tint in `Members.astro`.

- Use lowercase file names without spaces or accents, e.g. `ensaio-2026.jpg`.
- Thumbnails crop with `object-fit: cover`. If the crop cuts off someone's head, set a focal point:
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

After building, run the browser checks against the files in `dist/`. The script uses global Playwright with
Chromium, intercepts the WhatsApp link and fakes the setlist app's `/api/public/*` (a taken date, one failed and
one successful booking). Set `CHROMIUM_PATH` to use a specific Chromium executable.

```sh
node scripts/test-site.mjs
bash scripts/test-deploy.sh
```

The deployment test runs both publish scripts against temporary directories with local rsync and no elevated privileges.

To capture full pages at 1440 px and 390 px in the ignored `screenshots/` directory, run this against a local preview.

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

Both deploy scripts keep older files under `/_astro/` so open tabs can still fetch photos after a release.
These files accumulate until explicitly removed. If a photo must be taken offline, remove its older variants too.

The scripts sync `dist/` into `~/services/public-proxy/data/sites/soundcarvers-site` (sudo, root-owned), which is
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

The booking form needs `/api/public/*` on `soundcarvers.com.br` to reach the setlist app. Add this to the
`(soundcarvers_site)` snippet, before the file server, using the same upstream as the `setlist.soundcarvers.com.br`
block:

```caddy
handle /api/public/* {
	reverse_proxy <setlist upstream>
}
```

