# LoLTrivia

A modern **Higher vs. Lower** trivia web app for **League of Legends**, styled with a dark Hextech aesthetic and powered by official Riot Games **Data Dragon `16.23.1`** resources.

## Categories

| Category | Pool | Comparison |
| :--- | :--- | :--- |
| **Champion Release Dates** | 173 Champions | Newer (later) vs. Older (earlier) release date |
| **Skin Release Dates** | 1,822 Skins | Newer (later) vs. Older (earlier) skin release |
| **Skin Cost (RP)** | 1,620 Skins | Higher vs. Lower Riot Points price (tier-balanced across 390–3,250 RP) |
| **Champion Winrate** | 173 Champions | Higher vs. Lower Patch 16.23 Emerald+ Solo Queue winrate |
| **All-Time Ban Rate** | 173 Champions | Higher vs. Lower historical peak Solo Queue ban rate (with era reveal) |

## Features

- **Classic Split-Screen Gameplay** — Full-bleed splash art panels, rolling count-up stat reveals, animated `VS` / result medallion, and smooth 3-panel slide promotions.
- **Official Centered Artwork** — Uses Riot's official Data Dragon `centered/` splash art with multi-stage fallbacks and background preloading so champions and group skins stay cleanly framed.
- **Progression & Ranks** — Persistent per-category high scores in `localStorage`, League trivia rank tiers (`Iron` → `Challenger`), and a Game Over recap showing your final matchup and cleared run history.
- **Keyboard Controls & Audio** — Play with `↑`/`W` (Higher/Newer), `↓`/`S` (Lower/Older), `Enter`/`Space` (Play Again), and `Esc` (Categories), plus toggleable synthesized Web Audio sound effects.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Artwork & Data:** Riot Games [Data Dragon `16.23.1`](https://ddragon.leagueoflegends.com/cdn/dragontail-16.23.1.tgz)
- **Containerization:** Multi-stage Docker build (`node:22-alpine` → `nginx:1.27-alpine`)

## Getting Started

### Local Development

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

To create a production build:

```bash
npm run build
npm run preview
```

### Docker

**Production (Nginx on port `8080`):**

```bash
docker compose up --build -d
```

Open `http://localhost:8080` (override the host port with `PORT=3000 docker compose up --build -d`).

**Development (Vite hot reload on port `5173`):**

```bash
docker compose --profile dev up loltrivia-dev
```

## Updating Patch Data

To refresh champion and skin metadata from Data Dragon:

```bash
npm run fetch-data
node scripts/build-dataset.mjs
```

## Disclaimer

LoLTrivia isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties, are trademarks or registered trademarks of Riot Games, Inc.
