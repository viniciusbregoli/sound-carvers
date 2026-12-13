<img src="site/src/assets/favicon.jpg" width="64" height="64" alt="">

# SoundCarvers

Monorepo for **SoundCarvers** (rock cover band from Curitiba): both the public landing page and the band's internal setlist/rehearsal app.

| App | Directory | Live URL | Stack |
|---|---|---|---|
| **Public website** | [`site/`](site/) | **https://soundcarvers.com.br** | Astro 7 + Tailwind v4 + React island (static) |
| **Setlist & song board** | [`setlist/`](setlist/) | **https://setlist.soundcarvers.com.br** (also `soundcarvers.viniciusbregoli.dev`) | Node 26 + Hono + `node:sqlite` + React 19 + Vite + MCP |

See [`site/README.md`](site/README.md) and [`setlist/README.md`](setlist/README.md) for app-specific details, content schemas, and development commands.

## Develop

### Public website (`site/`)

```sh
cd site
npm install
npm run dev     # http://localhost:4321
npm run build   # astro check + static build into site/dist/
```

### Setlist app (`setlist/`)

```sh
cd setlist
npm install
BAND_PASSWORD=devpassword SECURE_COOKIES=false npm run dev   # API :8787 + Vite :5180
npm test        # server tests
npm run build   # typecheck + production bundle into setlist/dist/
```

## CI & Automatic Deployment

- **CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):** runs on every pull request and push to `main` — typechecks, builds, and tests `setlist/`, builds the `setlist/` Docker image, and typechecks/builds `site/`.
- **Automatic deploy on merge to `main`:** the server (`bregoli`) runs [`soundcarvers-deploy.timer`](deploy/systemd/soundcarvers-deploy.timer) every minute, calling [`scripts/auto-deploy.sh`](scripts/auto-deploy.sh) against a dedicated clean deploy checkout (`~/services/soundcarvers/repo`). Whenever a new commit lands on `origin/main`, it checks which paths changed and automatically deploys:
  - `site/` changes → builds Astro and atomically rsyncs `site/dist/` into `public-caddy`'s served directory (`~/services/public-proxy/data/sites/soundcarvers-site`), then verifies `http://127.0.0.1:28102/`.
  - `setlist/` changes → rebuilds and restarts the `soundcarvers` container (`~/services/compose.yaml`, which runs build + tests inside Docker before swapping), then waits for `http://127.0.0.1:8099/api/health`.
  - If a deploy fails, the previous live version stays up and the commit SHA is recorded in `~/services/soundcarvers/failed-sha` so it won't loop until a new commit lands (or `--force` is passed).

### Manual deploy & operations (on `bregoli`)

```sh
scripts/deploy.sh          # deploy both site and setlist from the current checkout
scripts/deploy.sh site     # deploy only the public website
scripts/deploy.sh setlist  # deploy only the setlist container

# Trigger or inspect the automatic deployer
sudo systemctl start soundcarvers-deploy.service
journalctl -u soundcarvers-deploy.service -n 50 --no-pager
```
