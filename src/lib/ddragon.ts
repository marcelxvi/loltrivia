import {
  DDRAGON_CDN_BASE,
  DDRAGON_VERSION,
  DRAGONTAIL_TARBALL_URL,
  getChampionIconUrl,
  getItemIconUrl,
  getPassiveIconUrl,
  getSpellIconUrl,
} from '../shared/ddragonUrls';

export {
  DDRAGON_CDN_BASE,
  DDRAGON_VERSION,
  DRAGONTAIL_TARBALL_URL,
  getChampionIconUrl,
  getItemIconUrl,
  getPassiveIconUrl,
  getSpellIconUrl,
};

/**
 * Riot's splash/centered/loading folders use legacy casing for FiddleSticks
 * even though champion.json uses "Fiddlesticks".
 */
function normalizeSplashChampId(champId: string): string {
  if (champId === 'Fiddlesticks') return 'FiddleSticks';
  return champId;
}

export function getSplashUrl(champId: string, skinNum = 0): string {
  const splashId = normalizeSplashChampId(champId);
  return `${DDRAGON_CDN_BASE}/img/champion/centered/${splashId}_${skinNum}.jpg`;
}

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

export function getChampionSelectAudioUrl(champKey: number): string {
  return `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-choose-vo/${champKey}.ogg`;
}

export function supportsOggAudio(): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const audio = new Audio();
    const res = audio.canPlayType('audio/ogg; codecs="vorbis"');
    return res === 'probably' || res === 'maybe';
  } catch {
    return false;
  }
}

const preloaded = new Set<string>();

export function preloadSplash(champId: string, skinNum = 0): void {
  const url = getSplashUrl(champId, skinNum);
  if (preloaded.has(url) || typeof Image === 'undefined') return;
  preloaded.add(url);
  const img = new Image();
  img.src = url;
}
