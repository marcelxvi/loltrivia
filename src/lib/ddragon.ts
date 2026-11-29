export const DDRAGON_VERSION = '16.23.1';
export const DRAGONTAIL_TARBALL_URL = `https://ddragon.leagueoflegends.com/cdn/dragontail-${DDRAGON_VERSION}.tgz`;
export const DDRAGON_CDN_BASE = 'https://ddragon.leagueoflegends.com/cdn';

/**
 * Riot's splash/centered/loading folders use legacy casing for FiddleSticks
 * even though champion.json uses "Fiddlesticks".
 */
function normalizeSplashChampId(champId: string): string {
  if (champId === 'Fiddlesticks') return 'FiddleSticks';
  return champId;
}

/**
 * Returns the official Riot Data Dragon champion-centered splash art URL
 * (matching the centered splash assets in dragontail-16.23.1.tgz) so every
 * champion and skin—including group splashes—is framed cleanly in the center.
 */
export function getSplashUrl(champId: string, skinNum = 0): string {
  const splashId = normalizeSplashChampId(champId);
  return `${DDRAGON_CDN_BASE}/img/champion/centered/${splashId}_${skinNum}.jpg`;
}

/**
 * Graceful fallback cascade if a specific centered splash is unavailable.
 */
export function getSplashFallbackUrls(champId: string, skinNum = 0): string[] {
  const splashId = normalizeSplashChampId(champId);
  const urls: string[] = [
    `${DDRAGON_CDN_BASE}/img/champion/splash/${splashId}_${skinNum}.jpg`,
    `${DDRAGON_CDN_BASE}/img/champion/loading/${splashId}_${skinNum}.jpg`,
  ];
  if (skinNum !== 0) {
    urls.push(`${DDRAGON_CDN_BASE}/img/champion/centered/${splashId}_0.jpg`);
  }
  urls.push(`${DDRAGON_CDN_BASE}/${DDRAGON_VERSION}/img/champion/${champId}.png`);
  return urls;
}

/**
 * Official Data Dragon 16.23.1 square champion icon URL.
 */
export function getChampionIconUrl(champId: string): string {
  return `${DDRAGON_CDN_BASE}/${DDRAGON_VERSION}/img/champion/${champId}.png`;
}

const preloaded = new Set<string>();

export function preloadSplash(champId: string, skinNum = 0): void {
  const url = getSplashUrl(champId, skinNum);
  if (preloaded.has(url) || typeof Image === 'undefined') return;
  preloaded.add(url);
  const img = new Image();
  img.src = url;
}
