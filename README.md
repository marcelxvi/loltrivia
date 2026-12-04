# LeagueParty

A Hextech-styled **League of Legends** trivia & party mini-game hub powered by official Riot Games **Data Dragon `16.23.1`** resources.

## Game Modes

### Classic Higher vs. Lower
- **Champion Release Dates** (173 Champions)
- **Skin Release Dates** (1,824 Skins)
- **Skin Cost (RP)** (1,620 Skins across 390–3,250 RP)
- **Champion Winrate** (Patch 16.23 Emerald+ Solo Queue)
- **All-Time Ban Rate** (Historical peak Solo Queue ban rates)

### Knowledge & Guessing Mini-Games (100% Client-Side)
- **Ability / Passive Guesser** — Spot the champion from a single Q/W/E/R/Passive icon (with Normal + grayscale/rotated Hard Mode & bonus key guess).
- **Zoomed Splash Crop** — 4.2× macro splash detective (Champions or Skins) that zooms out and unlocks clues on each miss.
- **Champion Grid (LoLdle)** — Daily (with shareable emoji grid) & Endless mode comparing Role, Resource, Range, Region, and Release Year.
- **Shopkeeper's Quiz** — 3 item modes across 202 Summoner's Rift items: Gold Cost, Build Recipe, and Itemdle.
- **Imposter Kit** — Spot the odd-one-out ability from a kit or outsider skin from a skinline.
- **Rift Stat Duel** — Head-to-head Higher vs. Lower on Level 1 Move Speed, Attack Range, Base HP, Base AD, Base Armor, and Rank 1 Ult Cooldown.
- **Quote & Lore Match** — Deduce champions from `[REDACTED]` official lore bios, iconic quotes, and champ-select voice clips.

### Group & Party Arena (Real-Time Rooms + Local Pass-and-Play)
- **Champion Imposter** — Blind or Decoy Spyfall-style clue rounds + secret voting + optional last-chance champion guess (Online + Local Pass-and-Play).
- **Hextech Wavelength** — Interactive semicircular spectrum dial where the Psychic names 1 champion clue (Online Co-op/Competitive + Local Pass-and-Play).
- **Speed Buzzer ("Who's That Champ?")** — Live 5-stage progressive clue race (`Region + Year` → `Role + Resource` → `Ability Icon` → `Zoomed Splash` → `Full Splash`).
- **Rift Sketch** — Real-time HTML5 canvas drawing game with stroke streaming, flood-fill, progressive word hints, and close-guess detection.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Party Server:** Single-container Node.js 22 HTTP + WebSockets (`ws`) serving static `dist/` assets + `/ws` rooms on `$PORT` (`8080`)
- **Artwork & Data:** Riot Games [Data Dragon `16.23.1`](https://ddragon.leagueoflegends.com/cdn/dragontail-16.23.1.tgz)

## Getting Started

### Local Development

```bash
npm install
npm run dev
```

Runs Vite (`http://localhost:5173`) and the WebSocket party server (`http://127.0.0.1:8080`, proxied via `/ws` and `/healthz`).

### Production Build & Tests

```bash
npm test
npm run build
npm start
```

### Docker

```bash
docker compose up --build -d
```

Open `http://localhost:8080`.

## Deploying to GCP Cloud Run + Cloudflare HTTPS (`leagueparty.com`)

The container runs as a non-root `node:22-alpine` server (`dist-server/index.mjs`) on `$PORT` (`8080`) with security headers, gzip compression, `/healthz`, SPA fallback, and `/ws` party rooms.

Because room state lives in memory with zero external database/Redis dependencies, [cloudbuild.yaml](cloudbuild.yaml) configures:
- `--max-instances=1` and `--concurrency=500` (all friends share one instance for 4-letter room codes)
- `--min-instances=0` and `--memory=256Mi` (scales to zero when idle)
- `--timeout=3600` (60-minute WebSocket sessions)
- **Server-side idle watchdog**: Inactive party rooms warn players and automatically disband + close WebSockets (`4001`) after 15 minutes (10 minutes for solo lobbies) so Cloud Run scales back to zero.

### Cloudflare Caching & Privacy Configuration

- **Privacy contact:** Before deploying, update `PRIVACY_CONTROLLER.contactEmail` in `src/components/PrivacyPolicyPage.tsx` (currently `privacy@leagueparty.com`). Fonts are self-hosted via `@fontsource/*`, so no Google Fonts requests leave the visitor's browser.
- **Recommended free Cloudflare settings:**
  - **SSL/TLS → Overview:** `Full (strict)`
  - **SSL/TLS → Edge Certificates:** `Always Use HTTPS` = **On**
  - **Caching → Tiered Cache:** `Smart Tiered Cache` = **On** (free; reduces origin hits to Cloud Run `europe-west1`). *Cache Reserve is unnecessary here given the ~5 MB total static bundle.*
- **Optional free HTML Cache Rule:** Cloudflare does not cache HTML by default. To let solo visitors load `/` from the edge without waking Cloud Run (`min-instances=0`), add a Cache Rule matching `(http.request.uri.path eq "/")` with **Eligible for cache** and a short Edge TTL (e.g., 10 minutes), leaving `/ws` and `/healthz` untouched.

## Updating Patch Data

```bash
npm run fetch-data
npm run build-data
```

## Versioning

`package.json` (kept in sync with `package-lock.json`) is the single source of truth for the LeagueParty app version in `1.X.X` SemVer format (`1.MINOR.PATCH`): bump `PATCH` for fixes/tweaks and `MINOR` for new features or modes. The header displays `v{APP_VERSION}`, while the League of Legends patch (`DDRAGON_VERSION`) appears in the footer's Data Dragon credit.

## Disclaimer

LeagueParty isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties, are trademarks or registered trademarks of Riot Games, Inc.
