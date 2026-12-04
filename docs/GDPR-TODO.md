# GDPR Inquiry Runbook & To-Do Checklist (`leagueparty.com`)

> [!NOTE]
> This is an operational runbook tailored to LeagueParty's exact architecture and infrastructure, not formal legal counsel (*Rechtsberatung*).

---

## 1. One-Time Preventive Setup Checklist

Complete these once before launch so handling any future GDPR email takes under 5 minutes:

- [ ] **Set up a monitored privacy inbox:** Configure free Cloudflare Email Routing for `privacy@leagueparty.com` forwarding to your real email (or set another real address), and update `PRIVACY_CONTROLLER.contactEmail` in `src/components/PrivacyPolicyPage.tsx`.
- [ ] **Verify Cloudflare Dashboard settings:**
  - `Caching → Tiered Cache → Smart Tiered Cache` = **On** (free)
  - `SSL/TLS → Overview` = **Full (strict)**
  - `SSL/TLS → Edge Certificates → Always Use HTTPS` = **On**
  - Confirm **Cloudflare Web Analytics (RUM)** and **Zaraz** stay **Off**
  - Confirm Cloudflare's **Data Processing Addendum (DPA)** is active in Account Configurations
- [ ] **(Optional) Shorten GCP Cloud Logging retention:** By default, Cloud Run request logs in the `_Default` bucket expire automatically after **30 days**. If you want an even shorter window (e.g., 7 days):
  ```bash
  gcloud logging buckets update _Default --location=global --retention-days=7
  ```
  *(If you change this, update the retention period mentioned in `src/components/PrivacyPolicyPage.tsx` to match.)*
- [ ] **Create a `GDPR Requests` email label/folder:** Keep incoming requests and your sent replies here as proof you responded within the 1-month statutory deadline.

---

## 2. Quick Reference — What Data Actually Exists in `leagueparty.com`

| Layer / Component | Personal Data Stored? | Retention & Control |
| --- | --- | --- |
| **Application Database** | **None** | There are no user accounts, logins, or databases. |
| **Party Rooms (`/ws` WebSockets)** | Nickname, avatar choice, clues, guesses, canvas strokes in **volatile RAM only** | Wiped automatically when the room closes or after 10–15 min idle. Never written to disk. |
| **Browser Storage (`localStorage` / `sessionStorage`)** | High scores, daily grid state, audio settings, nickname/avatar, temporary reconnect token | Stored **strictly on the visitor's own device** (never sent to a persistent backend). Users can wipe it in one click on `https://leagueparty.com/privacy`. |
| **Google Cloud Run (`europe-west1`)** | Standard HTTP request logs (`httpRequest.remoteIp`, timestamp, path, user-agent) in GCP Cloud Logging | Auto-deleted after **30 days** (default `_Default` bucket). Individual log lines cannot be selectively deleted. |
| **Cloudflare (Free Proxy)** | Network routing / TLS / WAF metadata processed by Cloudflare, Inc. | **You have no raw IP log access on the Free plan** (only aggregated metrics / sampled security events). |
| **Riot Data Dragon & CommunityDragon** | Static media fetched directly by visitor's browser | Operated by Riot Games / CommunityDragon — you have no access to their server logs. |
| **The GDPR Inquiry Email Itself** | Sender's email address, name, and message | Stored in your mailbox solely to handle and document the request. |

---

## 3. Step-by-Step To-Do Checklist When Someone Emails You

### Step 1 — Log Receipt & Start the Clock
- [ ] Note the date the email arrived and set a **Day-25 calendar reminder**.
- [ ] **Hard deadline:** Under **Art. 12(3) GDPR**, you must reply **without undue delay and at the latest within 1 calendar month** (free of charge under **Art. 12(5) GDPR**).
- [ ] **Never ignore an inquiry** just because you don't store user data — a formal negative confirmation (*Negativauskunft*) is legally required under Art. 15 GDPR.

### Step 2 — Classify the Request
- [ ] Identify what the sender is asking for:
  - **Art. 15 (Access / *Auskunft*):** Wants to know what data you hold about them.
  - **Art. 17 (Erasure / *Löschung*):** Wants their personal data deleted.
  - **Art. 21 (Objection / *Widerspruch*):** Objects to processing (e.g., server logs, Cloudflare, or Riot/CommunityDragon requests).
  - **General Question:** Asks how cookies, storage, or hosting work.
  - **Security / Data Breach Report:** If someone reports an actual personal data breach, check whether **Art. 33 GDPR (72-hour notification to the supervisory authority)** is triggered. *(Unlikely here given zero database, unless your own mailbox or GCP account was compromised.)*

### Step 3 — Apply Art. 11(2) & Art. 12(6) GDPR (Do NOT Over-Identify or Leak IPs)
- [ ] **If they only give a name or email address:** You **cannot** link a name or email address to any browser session, `localStorage` entry, or Cloud Run IP log (**Art. 11(2) GDPR**). Do **not** ask them for an ID card, passport, or extra personal data! Send **Template A** (negative confirmation).
- [ ] **If they ask for IP-based server logs:** Never send raw request logs to someone unless they provide **reasonable verification** that they controlled that specific IP address at that specific date/time (e.g., screenshot from an ISP/router or matching timestamp + exact URL), so you don't leak another visitor's IP address (**Art. 12(6) GDPR**).

### Step 4 — Check GCP Logs (Only If Verified IP + Timestamp Provided Within 30 Days)
- [ ] Only if the requester supplies a specific IP address and date/time within your Cloud Logging retention window (default 30 days) and you are reasonably sure it belongs to them, run a read-only lookup in Cloud Logging:
  ```bash
  gcloud logging read \
    'resource.type="cloud_run_revision" AND resource.labels.service_name="loltrivia" AND httpRequest.remoteIp="REQUESTER_IP" AND timestamp>="2026-12-01T00:00:00Z"' \
    --limit=50 --format=json
  ```
- [ ] **For Art. 17 deletion requests on logs:** Individual entries inside GCP's `_Default` log bucket cannot be selectively purged, and retaining short-lived security/operational logs for up to 30 days until automatic expiry is justified under **Art. 6(1)(f) & Art. 17(3) GDPR**. Explain when the log entry expires automatically.

### Step 5 — Send Your Reply Within 1 Month
- [ ] Choose and customize the matching template from **Section 4** below.
- [ ] Double-check that you do not include any third party's IP address or unrelated metadata.

### Step 6 — Archive for Accountability Only
- [ ] Move the request and your reply into your `GDPR Requests` folder as proof of compliance (**Art. 5(2), Art. 6(1)(c)/(f) GDPR**).
- [ ] Do **not** use the requester's email address for any other purpose.
- [ ] Delete the archived correspondence once the accountability retention period is no longer needed (commonly **3 years** under German civil limitation rules / *Verjährungsfrist*).

---

## 4. Ready-to-Use Email Reply Templates

### Template A — Art. 15 Access Request (Name / Email Only — Negative Confirmation)

> **Subject:** Re: Your GDPR Data Access Request — leagueparty.com
>
> Hello [Name / there],
>
> Thank you for your message regarding **LeagueParty** (`https://leagueparty.com`).
>
> LeagueParty is a strictly private, non-commercial trivia and party game website with no user accounts, no persistent database, no cookies, and no analytics or tracking tools.
>
> Because we do not collect names, email addresses, or user profiles, we cannot identify you in our systems based on your name or email address (Art. 11(2) GDPR), and we hold no personal user records associated with you.
>
> For completeness, here is how technical data is handled when someone visits the site:
> - **Browser storage (`localStorage` / `sessionStorage`):** Solo high scores, audio settings, and temporary party session tokens are stored solely on your own device and can be deleted anytime via the **"Clear Local Game Data"** button on `https://leagueparty.com/privacy`.
> - **Online Party Rooms (`/ws`):** Any nickname, avatar, or game input entered in a multiplayer room exists only in temporary server memory (RAM) and is wiped automatically when the room closes (after at most 10–15 minutes of inactivity).
> - **Infrastructure logs:** Standard HTTP request metadata (such as IP addresses) is processed temporarily by Cloudflare (reverse proxy/DDoS shield) and Google Cloud Run (`europe-west1`, Belgium), where default Cloud Logging retention automatically deletes request logs after 30 days. We have no raw IP log access on Cloudflare's Free plan and cannot attribute Cloud Run logs to an individual without a specific, verified IP address and timestamp.
>
> Your inquiry email and this reply will be kept solely to document our response under the GDPR and deleted once no longer required for legal accountability.
>
> Best regards,  
> LeagueParty Privacy Contact

---

### Template B — Art. 17 Erasure / Deletion Request

> **Subject:** Re: Your GDPR Erasure Request — leagueparty.com
>
> Hello [Name / there],
>
> Thank you for contacting us regarding **LeagueParty** (`https://leagueparty.com`).
>
> LeagueParty does not operate user accounts or a persistent database, sets zero application cookies, and uses no analytics or tracking scripts. Accordingly, there is no personal user profile or account data stored on our servers to delete.
>
> Here is how data across each layer is handled:
> 1. **Data on your device:** Your high scores, audio preferences, and preferred nickname/avatar are stored locally in your own browser (`localStorage` / `sessionStorage`). You can erase all of them immediately by clicking **"Clear Local Game Data"** on `https://leagueparty.com/privacy` or by clearing site data in your browser settings.
> 2. **Party Room data:** Any temporary room state (nickname, avatar, clues, or drawings) is stored only in volatile server memory and automatically deleted when the room closes (within 10–15 minutes of inactivity).
> 3. **Server request logs:** Google Cloud Run (`europe-west1`) automatically records standard HTTP request logs for operational security and reliability, which are automatically and permanently deleted after 30 days (individual log lines cannot be selectively erased earlier; Art. 6(1)(f) and Art. 17(3) GDPR).
>
> If you would also like us to delete your inquiry email thread once this matter is closed (instead of keeping it solely as proof of our GDPR response), please let us know—note that we may retain minimal proof of compliance where legally required.
>
> Best regards,  
> LeagueParty Privacy Contact

---

### Template C — Art. 21 Objection / General Privacy Inquiry

> **Subject:** Re: Your Privacy Inquiry — leagueparty.com
>
> Hello [Name / there],
>
> Thank you for your message regarding **LeagueParty** (`https://leagueparty.com`).
>
> LeagueParty is a private, non-commercial fan project with zero user accounts, zero databases, zero ads, zero analytics, and self-hosted fonts (no connections to Google Fonts).
>
> The only external technical processing occurs to deliver the site securely and display official game assets:
> - **Cloudflare, Inc.:** Reverse proxy, TLS encryption, static asset caching, and DDoS protection (Web Analytics and Zaraz are disabled).
> - **Google Cloud Run (`europe-west1`, Belgium):** Hosts the static app and ephemeral WebSocket rooms, with automatic 30-day Cloud Logging rotation.
> - **Riot Games Data Dragon (`ddragon.leagueoflegends.com`) & CommunityDragon (`raw.communitydragon.org`):** Your browser fetches official champion/skin artwork, icons, and optional voice-over audio directly from these CDNs.
>
> Because these network transmissions are technically necessary to serve the requested website and game media over the internet (Art. 6(1)(f) GDPR), they cannot be disabled per-user on the server side while using the web app; however, you can clear all local browser data anytime via `https://leagueparty.com/privacy` or block third-party media domains in your browser/content blocker.
>
> Best regards,  
> LeagueParty Privacy Contact
