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
- **Containerization:** Multi-stage non-root Docker build (`node:22-alpine` → `nginxinc/nginx-unprivileged:1.27-alpine`), ready for GCP Cloud Run (`$PORT` support + `/healthz`)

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

## Deploying to GCP Cloud Run + Cloudflare HTTPS (`loltrivia.vendigo.cc`)

The container runs as a non-root unprivileged Nginx server listening on Cloud Run's injected `$PORT` (default `8080`), with HSTS, security headers, SPA fallback, `/healthz` healthchecks, and immutable caching for hashed assets.

### 1. Deploy to Cloud Run

> **Region note:** Use `europe-west1` (Belgium) or `europe-west4` (Netherlands) so you can use free native Cloud Run custom domain mappings with Google-managed HTTPS certificates (`europe-west3` does not support native domain mappings without a Load Balancer).

**Quick direct deploy from source:**

```bash
gcloud config set project YOUR_GCP_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

gcloud run deploy loltrivia \
  --source . \
  --region europe-west1 \
  --port 8080 \
  --allow-unauthenticated \
  --cpu 1 \
  --memory 256Mi \
  --min-instances 0 \
  --max-instances 10
```

**Automated CI/CD via Cloud Build (`cloudbuild.yaml`):**

```bash
gcloud artifacts repositories create loltrivia \
  --repository-format=docker \
  --location=europe-west1
```

Then connect the GitHub repo in **Cloud Build → Triggers** pointing to `cloudbuild.yaml` (grant the Cloud Build service account `roles/run.admin`, `roles/iam.serviceAccountUser`, and `roles/artifactregistry.writer`).

### 2. Map `loltrivia.vendigo.cc` & Configure Cloudflare HTTPS

1. **Verify domain ownership** for `vendigo.cc` in [Google Search Console](https://search.google.com/search-console) (TXT record in Cloudflare) if not already verified for your GCP account.
2. **Create the Cloud Run domain mapping:**
   ```bash
   gcloud beta run domain-mappings create \
     --service loltrivia \
     --domain loltrivia.vendigo.cc \
     --region europe-west1
   ```
3. **Add the DNS record in Cloudflare** (Cloud Run will print the exact `CNAME` target, normally `ghs.googlehosted.com.`):
   - Type: `CNAME`
   - Name: `loltrivia`
   - Target: `ghs.googlehosted.com`
   - **Proxy status:** Start with **DNS only (grey cloud)** so Google can complete ACME validation and provision the managed TLS certificate!
4. **Wait for the managed HTTPS certificate to become Active** (typically 5–15 minutes):
   ```bash
   gcloud beta run domain-mappings describe \
     --domain loltrivia.vendigo.cc \
     --region europe-west1
   ```
   Once `CertificateProvisioned` is `True`, `https://loltrivia.vendigo.cc` serves valid end-to-end HTTPS directly from Cloud Run.
5. **Enable Cloudflare Proxy (optional, recommended for Cloudflare CDN & WAF):**
   - In Cloudflare **SSL/TLS → Overview**, set encryption mode to **Full (strict)** *(never Flexible, which causes redirect loops)*.
   - In Cloudflare **SSL/TLS → Edge Certificates**, enable **Always Use HTTPS** and **Automatic HTTPS Rewrites**.
   - Switch the `loltrivia` CNAME record from **DNS only (grey)** to **Proxied (orange cloud)**.

## Updating Patch Data

To refresh champion and skin metadata from Data Dragon:

```bash
npm run fetch-data
node scripts/build-dataset.mjs
```

## Disclaimer

LoLTrivia isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties, are trademarks or registered trademarks of Riot Games, Inc.
