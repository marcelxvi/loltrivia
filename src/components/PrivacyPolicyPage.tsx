import { useState } from 'react';
import { ArrowLeft, Check, ShieldCheck, Trash2 } from 'lucide-react';

/**
 * Update `contactEmail` before deploying to production.
 * Postal address is intentionally omitted for this strictly private, non-commercial fan project.
 */
export const PRIVACY_CONTROLLER = {
  projectName: 'LeagueParty',
  domain: 'leagueparty.com',
  contactEmail: 'marcelxvi@protonmail.com',
  lastUpdated: 'December 4, 2026',
} as const;

const LOCAL_STORAGE_KEYS = [
  'leagueparty_high_scores_v1',
  'leagueparty_mini_scores_v1',
  'leagueparty_daily_grid_v1',
  'leagueparty_sound_enabled_v1',
  'leagueparty_music_enabled_v1',
  'leagueparty_sfx_volume_v1',
  'leagueparty_music_volume_v1',
  'leagueparty_player_profile_v1',
  'loltrivia_high_scores_v1',
  'loltrivia_mini_scores_v1',
  'loltrivia_daily_grid_v1',
  'loltrivia_sound_enabled_v1',
  'loltrivia_music_enabled_v1',
  'loltrivia_sfx_volume_v1',
  'loltrivia_music_volume_v1',
  'loltrivia_player_profile_v1',
] as const;

const SESSION_STORAGE_KEYS = ['leagueparty_party_session_v1'] as const;

interface PrivacyPolicyPageProps {
  onBackToMenu: () => void;
}

function clearAllBrowserGameData(): void {
  try {
    for (const key of LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
  try {
    for (const key of SESSION_STORAGE_KEYS) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function PrivacyPolicyPage({ onBackToMenu }: PrivacyPolicyPageProps) {
  const [cleared, setCleared] = useState(false);

  const handleClearData = () => {
    clearAllBrowserGameData();
    setCleared(true);
  };

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col bg-[#010A13] text-[#F0E6D2]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 42% at 50% 0%, rgba(200, 155, 60, 0.1) 0%, transparent 70%), radial-gradient(ellipse 50% 45% at 100% 100%, rgba(10, 200, 185, 0.08) 0%, transparent 70%)',
      }}
    >
      <header className="sticky top-0 z-30 border-b border-[#C89B3C]/20 bg-[#010A13]/88 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-[#091428]/90 px-3 text-xs font-semibold text-[#F0E6D2] transition hover:border-[#C89B3C]/60 hover:bg-[#091428]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#C89B3C]" />
              <span>Hub</span>
            </button>
            <div>
              <h1 className="font-[var(--font-display)] text-sm font-extrabold tracking-[0.08em] text-[#F0E6D2] sm:text-base">
                Privacy Policy
              </h1>
              <p className="text-[11px] text-[#A09B8C]">
                GDPR / TDDDG Notice · {PRIVACY_CONTROLLER.domain}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0AC8B9]/35 bg-[#0AC8B9]/10 px-3 py-1 text-[11px] font-semibold text-[#0AC8B9]">
            <ShieldCheck className="h-3.5 w-3.5" />
            No Tracking · No Ads
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <article className="space-y-6 rounded-2xl border border-[#C89B3C]/25 bg-[#091428]/80 p-6 text-sm leading-relaxed text-[#C8C3B8] shadow-[0_24px_64px_rgba(0,0,0,0.45)] sm:p-8">
          <div className="border-b border-white/10 pb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C89B3C]">
              Data Protection Information (Art. 13 GDPR)
            </p>
            <h2 className="mt-1 font-[var(--font-display)] text-2xl font-bold text-[#F0E6D2] sm:text-3xl">
              {PRIVACY_CONTROLLER.projectName} Privacy Policy
            </h2>
            <p className="mt-2 text-xs text-[#A09B8C]">
              Last updated: {PRIVACY_CONTROLLER.lastUpdated}
            </p>
          </div>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              1. Overview &amp; Controller
            </h3>
            <p>
              <strong className="text-[#F0E6D2]">{PRIVACY_CONTROLLER.projectName}</strong> (
              {PRIVACY_CONTROLLER.domain}) is a strictly private, non-commercial fan-made League of
              Legends trivia and party game website. It has no user accounts, no persistent
              database, no advertisements, and no analytics or behavioral tracking.
            </p>
            <p>
              For privacy inquiries or to exercise your rights under the GDPR, contact:{' '}
              <a
                href={`mailto:${PRIVACY_CONTROLLER.contactEmail}`}
                className="text-[#0AC8B9] underline decoration-[#0AC8B9]/40 underline-offset-2 hover:text-[#F0E6D2]"
              >
                {PRIVACY_CONTROLLER.contactEmail}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              2. Hosting &amp; Server Logs (Google Cloud Run — EU)
            </h3>
            <p>
              This application is hosted on{' '}
              <strong className="text-[#F0E6D2]">Google Cloud Run</strong> in the European Union (
              <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#0AC8B9]">
                europe-west1
              </code>
              , Belgium), operated by Google Cloud EMEA Ltd. / Google LLC.
            </p>
            <p>
              The application itself does not store IP addresses or create user profiles. However,
              when your browser requests pages, assets, or WebSocket connections, standard HTTP
              request metadata (such as your IP address, timestamp, requested path, HTTP status, and
              user agent) is automatically recorded by Google Cloud Logging for operational
              reliability and abuse prevention. By default, Google Cloud Logging retains request
              logs for up to <strong className="text-[#F0E6D2]">30 days</strong> before automatic
              deletion.
            </p>
            <p className="text-xs text-[#A09B8C]">
              Legal basis: Art. 6(1)(f) GDPR (legitimate interest in secure and reliable service
              delivery). Google Cloud&apos;s Cloud Data Processing Addendum (CDPA), EU-US Data
              Privacy Framework certification, and Standard Contractual Clauses apply where relevant.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              3. CDN, Reverse Proxy &amp; DDoS Protection (Cloudflare)
            </h3>
            <p>
              Traffic to {PRIVACY_CONTROLLER.domain} is routed through{' '}
              <strong className="text-[#F0E6D2]">Cloudflare, Inc.</strong> as a reverse proxy, TLS
              termination layer, DDoS shield, and static asset cache. To protect and deliver the
              site, Cloudflare processes network connection metadata including your IP address and
              HTTP request headers.
            </p>
            <p>
              Cloudflare Web Analytics (RUM) and Cloudflare Zaraz are disabled on this site.
              LeagueParty does not set any marketing or analytics cookies. Strictly necessary
              security cookies (such as{' '}
              <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                __cf_bm
              </code>{' '}
              or{' '}
              <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                cf_clearance
              </code>
              ) are only set by Cloudflare if automated bot/security verification is triggered.
            </p>
            <p className="text-xs text-[#A09B8C]">
              Legal basis: Art. 6(1)(f) GDPR (legitimate interest in DDoS mitigation, transport
              security, and fast delivery) and § 25(2) No. 2 TDDDG for strictly necessary security
              tokens. Cloudflare participates in the EU-US Data Privacy Framework and provides a
              Data Processing Addendum with Standard Contractual Clauses.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              4. Self-Hosted Fonts
            </h3>
            <p>
              All display, UI, and monospace fonts (Cinzel, Plus Jakarta Sans, and JetBrains Mono)
              are bundled and served directly from this site&apos;s own origin/CDN. No requests are
              made to Google Fonts servers.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              5. Third-Party Game Media CDNs
            </h3>
            <p>
              To display League of Legends champion/skin splash art, ability icons, item icons, and
              champion voice-over audio clips, your browser fetches static media directly from:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong className="text-[#F0E6D2]">Riot Games Data Dragon</strong> (
                <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                  ddragon.leagueoflegends.com
                </code>
                )
              </li>
              <li>
                <strong className="text-[#F0E6D2]">CommunityDragon</strong> (
                <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                  raw.communitydragon.org
                </code>
                ) — champion select voice-over audio in Quote &amp; Lore Match
              </li>
            </ul>
            <p className="text-xs text-[#A09B8C]">
              When your browser loads these images or audio files, those external CDNs receive your
              IP address and standard request headers. Legal basis: Art. 6(1)(f) GDPR (legitimate
              interest in presenting official game artwork and audio without mirroring gigabytes of
              assets).
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              6. Real-Time Party Rooms (WebSockets)
            </h3>
            <p>
              If you create or join an online Party Room via{' '}
              <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                /ws
              </code>
              , your chosen display nickname, champion avatar selection, game answers/clues, and
              Rift Sketch canvas strokes are shared with the other players in that room and held
              strictly in volatile server memory. No party room data is written to disk or a
              database, and all room state is automatically deleted when the room closes (or after
              10–15 minutes of inactivity).
            </p>
          </section>

          <section className="space-y-3">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              7. Browser Storage (No Cookies)
            </h3>
            <p>
              LeagueParty sets <strong className="text-[#F0E6D2]">zero HTTP cookies</strong>. To
              save your solo progress and audio preferences locally on your own device, the app uses
              browser{' '}
              <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                localStorage
              </code>{' '}
              and{' '}
              <code className="rounded bg-[#010A13] px-1.5 py-0.5 font-[var(--font-mono)] text-xs text-[#F0E6D2]">
                sessionStorage
              </code>
              :
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong className="text-[#F0E6D2]">High scores &amp; Daily Grid state</strong> (
                <code className="text-xs text-[#A09B8C]">
                  leagueparty_high_scores_v1, leagueparty_mini_scores_v1, leagueparty_daily_grid_v1
                </code>
                )
              </li>
              <li>
                <strong className="text-[#F0E6D2]">Audio &amp; music preferences</strong> (
                <code className="text-xs text-[#A09B8C]">
                  leagueparty_sound_enabled_v1, leagueparty_music_enabled_v1,
                  leagueparty_sfx_volume_v1, leagueparty_music_volume_v1
                </code>
                )
              </li>
              <li>
                <strong className="text-[#F0E6D2]">Party profile preference</strong> (
                <code className="text-xs text-[#A09B8C]">leagueparty_player_profile_v1</code> —
                nickname and avatar champion)
              </li>
              <li>
                <strong className="text-[#F0E6D2]">Temporary party reconnect token</strong> in{' '}
                <code className="text-xs text-[#A09B8C]">sessionStorage</code> (
                <code className="text-xs text-[#A09B8C]">leagueparty_party_session_v1</code> —
                cleared automatically when the tab closes or you leave a room)
              </li>
            </ul>
            <p className="text-xs text-[#A09B8C]">
              This local browser storage is strictly necessary for the features you explicitly use
              and never leaves your device (except the chosen party nickname/avatar when joining a
              room). Under § 25(2) No. 2 TDDDG, no consent banner is required.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={handleClearData}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C89B3C]/45 bg-[#010A13] px-4 py-2 text-xs font-bold text-[#C89B3C] transition hover:border-[#C89B3C] hover:bg-[#C89B3C]/10"
              >
                {cleared ? (
                  <>
                    <Check className="h-4 w-4 text-[#0AC8B9]" />
                    <span className="text-[#0AC8B9]">Local Game Data Cleared</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    <span>Clear Local Game Data</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-[var(--font-display)] text-base font-bold text-[#F0E6D2]">
              8. Your Rights Under the GDPR
            </h3>
            <p>
              Where personal data is processed, you have the right to request access (Art. 15 GDPR),
              rectification (Art. 16 GDPR), erasure (Art. 17 GDPR), restriction of processing (Art.
              18 GDPR), data portability (Art. 20 GDPR), and to object to processing based on
              legitimate interests (Art. 21 GDPR), as well as the right to lodge a complaint with a
              supervisory authority (Art. 77 GDPR).
            </p>
          </section>

          <section className="border-t border-white/10 pt-4 text-xs text-[#7E7A6E]">
            LeagueParty isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or
            opinions of Riot Games or anyone officially involved in producing or managing Riot
            Games properties. Riot Games, and all associated properties, are trademarks or
            registered trademarks of Riot Games, Inc.
          </section>
        </article>
      </main>
    </div>
  );
}
