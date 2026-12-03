import type { ChampionRecord } from '../types/game';

export const CHAMPION_ALIASES: Record<string, string[]> = {
  AurelionSol: ['asol'],
  Belveth: ['bel', 'belveth'],
  Chogath: ['cho', 'chogath'],
  DrMundo: ['mundo'],
  Evelynn: ['eve'],
  Ezreal: ['ez'],
  Fiddlesticks: ['fiddle', 'fidd'],
  Gangplank: ['gp'],
  JarvanIV: ['j4', 'jarvan'],
  Kaisa: ['kaisa'],
  Kassadin: ['kass'],
  Katarina: ['kat'],
  Khazix: ['k6', 'kha'],
  KogMaw: ['kog'],
  KSante: ['ksante'],
  Leblanc: ['lb'],
  LeeSin: ['lee'],
  Malphite: ['malph'],
  MasterYi: ['yi'],
  MissFortune: ['mf'],
  MonkeyKing: ['wukong', 'wu'],
  Mordekaiser: ['morde'],
  Nautilus: ['naut'],
  Nidalee: ['nid'],
  Nunu: ['nunu', 'willump'],
  Orianna: ['ori'],
  Pantheon: ['panth'],
  RekSai: ['rek', 'reksai'],
  Renata: ['renata', 'glasc'],
  Sejuani: ['sej'],
  Seraphine: ['sera'],
  TahmKench: ['tk', 'tahm'],
  Tristana: ['trist'],
  Tryndamere: ['trynd'],
  TwistedFate: ['tf'],
  Velkoz: ['vel', 'velkoz'],
  Vladimir: ['vlad'],
  Volibear: ['voli'],
  Warwick: ['ww'],
  XinZhao: ['xin'],
};

export function normalizeChampionQuery(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function searchChampions(
  pool: readonly ChampionRecord[],
  query: string,
  limit?: number
): ChampionRecord[] {
  const q = normalizeChampionQuery(query);
  if (!q) {
    return typeof limit === 'number' ? pool.slice(0, limit) : [...pool];
  }

  const startsWith: ChampionRecord[] = [];
  const contains: ChampionRecord[] = [];

  for (const champ of pool) {
    const normName = normalizeChampionQuery(champ.name);
    const normId = normalizeChampionQuery(champ.id);
    const aliases = CHAMPION_ALIASES[champ.id] ?? [];
    const aliasMatch = aliases.some((a) => a.startsWith(q) || a === q);

    if (normName.startsWith(q) || normId.startsWith(q) || aliasMatch) {
      startsWith.push(champ);
    } else if (normName.includes(q) || normId.includes(q)) {
      contains.push(champ);
    }
  }

  const combined = [...startsWith, ...contains];
  return typeof limit === 'number' ? combined.slice(0, limit) : combined;
}
