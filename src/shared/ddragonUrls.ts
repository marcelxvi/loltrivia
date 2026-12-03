export const DDRAGON_VERSION = '16.23.1';
export const DRAGONTAIL_TARBALL_URL = `https://ddragon.leagueoflegends.com/cdn/dragontail-${DDRAGON_VERSION}.tgz`;
export const DDRAGON_CDN_BASE = 'https://ddragon.leagueoflegends.com/cdn';

export function getChampionIconUrl(champId: string): string {
  return `${DDRAGON_CDN_BASE}/${DDRAGON_VERSION}/img/champion/${champId}.png`;
}

export function getPassiveIconUrl(imageFull: string): string {
  return `${DDRAGON_CDN_BASE}/${DDRAGON_VERSION}/img/passive/${imageFull}`;
}

export function getSpellIconUrl(imageFull: string): string {
  return `${DDRAGON_CDN_BASE}/${DDRAGON_VERSION}/img/spell/${imageFull}`;
}

export function getItemIconUrl(imageFull: string): string {
  return `${DDRAGON_CDN_BASE}/${DDRAGON_VERSION}/img/item/${imageFull}`;
}
