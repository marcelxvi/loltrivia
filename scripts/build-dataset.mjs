import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Curated Patch 16.23 (26.23) Emerald+ Solo Queue winrates & primary roles,
 * grounded in Patch 16.23 meta data, plus historical All-Time Peak Solo Queue
 * ban rates with era context.
 * Format: [winRate, role, peakBanRate, banEra]
 */
const CHAMPION_STATS = {
  Aatrox: [50.4, 'Top', 51.2, 'Rework · S8'],
  Ahri: [53.8, 'Mid', 31.4, 'Season 5'],
  Akali: [48.1, 'Mid', 66.2, 'Rework · S8'],
  Akshan: [51.6, 'Mid', 38.4, 'Release · S11'],
  Alistar: [50.2, 'Support', 48.7, 'Top Meta · S4'],
  Ambessa: [49.4, 'Top', 44.3, 'Release · S14'],
  Amumu: [51.8, 'Jungle', 46.2, 'Sunfire Meta · S10'],
  Anivia: [52.1, 'Mid', 14.8, 'Season 11'],
  Annie: [51.4, 'Mid', 24.6, 'Rework · S13'],
  Aphelios: [48.2, 'Bot', 57.4, 'Release · S10'],
  Ashe: [50.6, 'Bot', 19.3, 'Support Meta · S13'],
  AurelionSol: [53.6, 'Mid', 47.5, 'CGU Rework · S13'],
  Aurora: [49.2, 'Mid', 41.8, 'Release · S14'],
  Azir: [46.3, 'Mid', 34.2, 'Season 6'],
  Bard: [51.7, 'Support', 11.4, 'Season 10'],
  Belveth: [51.6, 'Jungle', 58.3, 'Release · S12'],
  Blitzcrank: [50.8, 'Support', 51.8, 'Season 4'],
  Brand: [51.3, 'Support', 36.5, 'Jungle Meta · S14'],
  Braum: [50.5, 'Support', 15.2, 'Release · S4'],
  Briar: [51.5, 'Jungle', 49.5, 'Release · S13'],
  Caitlyn: [50.1, 'Bot', 34.7, 'Season 10'],
  Camille: [50.9, 'Top', 61.4, 'Release · S7'],
  Cassiopeia: [52.0, 'Mid', 16.9, 'Season 9'],
  Chogath: [51.4, 'Top', 39.2, 'Gargoyle Meta · S7'],
  Corki: [48.4, 'Mid', 22.8, 'Rework · S14'],
  Darius: [52.6, 'Top', 64.5, 'Juggernaut · S5'],
  Diana: [50.7, 'Jungle', 33.8, 'Sunfire Meta · S12'],
  DrMundo: [51.2, 'Top', 31.6, 'Rework · S11'],
  Draven: [50.9, 'Bot', 45.2, 'Season 13'],
  Ekko: [52.2, 'Mid', 54.3, 'Tank Meta · S6'],
  Elise: [51.5, 'Jungle', 43.1, 'Season 5'],
  Evelynn: [50.3, 'Jungle', 44.6, 'Season 3'],
  Ezreal: [48.5, 'Bot', 27.4, 'Blue Build · S6'],
  Fiddlesticks: [52.1, 'Jungle', 26.8, 'Rework · S10'],
  Fiora: [50.6, 'Top', 49.8, 'Rework · S5'],
  Fizz: [51.4, 'Mid', 47.3, 'Season 4'],
  Galio: [51.1, 'Mid', 37.9, 'Patch 7.21 · S7'],
  Gangplank: [49.1, 'Top', 52.4, 'Rework · S5'],
  Garen: [51.2, 'Top', 34.1, 'Juggernaut · S5'],
  Gnar: [49.5, 'Top', 23.7, 'Season 5'],
  Gragas: [49.7, 'Top', 36.2, 'Season 5'],
  Graves: [49.9, 'Jungle', 48.1, 'Rework · S6'],
  Gwen: [51.8, 'Top', 39.6, 'Release · S11'],
  Hecarim: [50.4, 'Jungle', 53.1, 'Chemtank · S11'],
  Heimerdinger: [51.6, 'Top', 18.4, 'Bot Meta · S8'],
  Hwei: [47.4, 'Mid', 36.8, 'Release · S13'],
  Illaoi: [50.8, 'Top', 31.2, 'Season 14'],
  Irelia: [49.3, 'Top', 55.4, 'Rework · S8'],
  Ivern: [51.9, 'Jungle', 14.3, 'Season 7'],
  Janna: [54.7, 'Support', 43.6, 'Ardent Meta · S7'],
  JarvanIV: [50.5, 'Jungle', 29.4, 'Season 13'],
  Jax: [50.8, 'Top', 44.2, 'Season 4'],
  Jayce: [48.3, 'Top', 26.5, 'Season 7'],
  Jhin: [51.2, 'Bot', 28.9, 'Season 10'],
  Jinx: [51.1, 'Bot', 26.2, 'Season 12'],
  KSante: [46.8, 'Top', 41.2, 'Season 13'],
  Kaisa: [49.6, 'Bot', 42.8, 'Season 8'],
  Kalista: [45.9, 'Bot', 52.8, 'Season 7'],
  Karma: [50.2, 'Support', 24.9, 'Malignance · S14'],
  Karthus: [54.1, 'Bot', 25.4, 'Season 10'],
  Kassadin: [50.6, 'Mid', 99.5, 'Season 3'],
  Katarina: [50.3, 'Mid', 48.9, 'Season 5'],
  Kayle: [54.4, 'Top', 42.1, 'Patch 12.10 · S12'],
  Kayn: [50.7, 'Jungle', 41.5, 'Season 11'],
  Kennen: [51.0, 'Top', 13.6, 'Season 6'],
  Khazix: [50.9, 'Jungle', 52.6, 'Season 4'],
  Kindred: [50.4, 'Jungle', 33.4, 'Release · S5'],
  Kled: [51.7, 'Top', 15.8, 'Season 9'],
  KogMaw: [54.2, 'Bot', 44.9, '5.0 AS Rework · S6'],
  Leblanc: [48.9, 'Mid', 53.9, 'Season 4'],
  LeeSin: [48.7, 'Jungle', 35.6, 'Season 4'],
  Leona: [52.7, 'Support', 31.8, 'Season 11'],
  Lillia: [51.9, 'Jungle', 28.4, 'Season 14'],
  Lissandra: [50.5, 'Mid', 19.7, 'Aftershock · S9'],
  Locke: [49.8, 'Mid', 43.2, 'Release · S16'],
  Lucian: [49.4, 'Bot', 34.8, 'Season 6'],
  Lulu: [51.1, 'Support', 42.3, 'Ardent Meta · S7'],
  Lux: [50.9, 'Support', 33.5, 'Season 9'],
  Malphite: [51.7, 'Top', 41.9, 'Season 3'],
  Malzahar: [51.3, 'Mid', 56.2, 'Mage Update · S6'],
  Maokai: [51.5, 'Support', 44.1, 'Support Meta · S14'],
  MasterYi: [50.6, 'Jungle', 49.2, 'Feral Flare · S4'],
  Mel: [49.1, 'Mid', 48.5, 'Release · S15'],
  Milio: [51.6, 'Support', 37.4, 'Release · S13'],
  MissFortune: [51.1, 'Bot', 23.4, 'Season 10'],
  Mordekaiser: [51.3, 'Top', 63.8, 'Juggernaut · S5'],
  Morgana: [50.4, 'Support', 53.4, 'Season 9'],
  Naafiri: [51.0, 'Mid', 46.5, 'Release · S13'],
  Nami: [51.0, 'Support', 12.8, 'Lucian Meta · S12'],
  Nasus: [50.8, 'Top', 32.7, 'Season 3'],
  Nautilus: [50.3, 'Support', 34.4, 'Season 9'],
  Neeko: [50.9, 'Mid', 38.9, 'Midscope · S13'],
  Nidalee: [48.6, 'Jungle', 47.9, 'Season 6'],
  Nilah: [52.8, 'Bot', 31.1, 'Release · S12'],
  Nocturne: [51.4, 'Jungle', 37.2, 'Stridebreaker · S11'],
  Nunu: [51.2, 'Jungle', 24.3, 'Season 3'],
  Olaf: [51.0, 'Top', 28.6, 'Midscope · S12'],
  Orianna: [49.6, 'Mid', 21.3, 'Season 13'],
  Ornn: [50.9, 'Top', 27.8, 'Season 10'],
  Pantheon: [50.7, 'Top', 54.6, 'Rework · S9'],
  Poppy: [51.3, 'Jungle', 29.1, 'Season 6'],
  Pyke: [50.2, 'Support', 44.8, 'Season 9'],
  Qiyana: [49.0, 'Mid', 31.7, 'Season 11'],
  Quinn: [52.3, 'Top', 22.1, 'Season 8'],
  Rakan: [52.5, 'Support', 24.4, 'Season 8'],
  Rammus: [51.6, 'Jungle', 29.8, 'Season 13'],
  RekSai: [51.1, 'Jungle', 43.4, 'Release · S5'],
  Rell: [52.4, 'Support', 23.6, 'Midscope · S13'],
  Renata: [51.4, 'Support', 36.1, 'Release · S12'],
  Renekton: [49.8, 'Top', 25.7, 'Season 11'],
  Rengar: [49.7, 'Jungle', 48.3, 'Season 6'],
  Riven: [50.6, 'Top', 38.2, 'Season 9'],
  Rumble: [49.3, 'Top', 24.8, 'Season 14'],
  Ryze: [47.9, 'Mid', 46.9, 'Rework · S5'],
  Samira: [50.1, 'Bot', 74.2, 'Release · S10'],
  Sejuani: [49.4, 'Jungle', 52.1, 'Cinderhulk · S5'],
  Senna: [50.7, 'Support', 46.4, 'Release · S9'],
  Seraphine: [51.5, 'Support', 33.9, 'Season 11'],
  Sett: [51.1, 'Top', 51.4, 'Release · S10'],
  Shaco: [50.5, 'Jungle', 46.7, 'Season 11'],
  Shen: [51.4, 'Top', 39.8, 'Season 3'],
  Shyvana: [50.8, 'Jungle', 27.6, 'Season 14'],
  Singed: [51.4, 'Top', 16.4, 'Season 8'],
  Sion: [51.6, 'Top', 21.9, 'Season 12'],
  Sivir: [50.9, 'Bot', 28.1, 'Midscope · S12'],
  Skarner: [50.2, 'Jungle', 55.8, 'Juggernaut · S5'],
  Smolder: [51.3, 'Bot', 46.1, 'Release · S14'],
  Sona: [51.2, 'Support', 14.9, 'Taric-Sona · S9'],
  Soraka: [51.4, 'Support', 34.6, 'Top Meta · S10'],
  Swain: [51.6, 'Support', 35.2, 'Midscope · S12'],
  Sylas: [49.7, 'Mid', 36.4, 'Season 11'],
  Syndra: [50.2, 'Mid', 39.1, 'Midscope · S12'],
  TahmKench: [51.0, 'Top', 45.7, 'Rework · S11'],
  Taliyah: [50.8, 'Mid', 35.8, 'Midscope · S12'],
  Talon: [51.1, 'Mid', 34.3, 'Season 8'],
  Taric: [52.2, 'Support', 9.4, 'Funnel Meta · S8'],
  Teemo: [51.0, 'Top', 26.9, 'Malignance · S14'],
  Thresh: [50.6, 'Support', 43.9, 'Season 3'],
  Tristana: [50.1, 'Bot', 31.5, 'Season 7'],
  Trundle: [50.9, 'Top', 27.2, 'Season 14'],
  Tryndamere: [50.5, 'Top', 32.4, 'Season 11'],
  TwistedFate: [52.9, 'Mid', 41.6, 'AD Meta · S14'],
  Twitch: [51.2, 'Bot', 30.8, 'Season 7'],
  Udyr: [51.3, 'Jungle', 47.6, 'Rework · S12'],
  Urgot: [51.8, 'Top', 32.9, 'Season 8'],
  Varus: [49.2, 'Bot', 22.4, 'Lethality · S10'],
  Vayne: [51.1, 'Bot', 41.3, 'Season 9'],
  Veigar: [51.2, 'Mid', 29.7, 'Patch 13.4 · S13'],
  Velkoz: [53.4, 'Support', 11.2, 'Season 6'],
  Vex: [51.5, 'Mid', 45.8, 'Release · S11'],
  Vi: [49.6, 'Jungle', 26.1, 'Season 4'],
  Viego: [50.2, 'Jungle', 47.8, 'Release · S11'],
  Viktor: [50.4, 'Mid', 35.4, 'VGU · S14'],
  Vladimir: [50.8, 'Mid', 37.6, 'Season 6'],
  Volibear: [51.2, 'Top', 39.4, 'Rework · S10'],
  Warwick: [51.7, 'Jungle', 49.1, 'Patch 4.20 · S4'],
  MonkeyKing: [51.9, 'Jungle', 46.8, 'Rework · S10'],
  Xayah: [52.3, 'Bot', 28.7, 'Season 9'],
  Xerath: [51.5, 'Mid', 21.6, 'Season 13'],
  XinZhao: [50.6, 'Jungle', 33.2, 'Season 11'],
  Yasuo: [49.5, 'Mid', 58.6, 'Season 7'],
  Yone: [48.8, 'Mid', 42.6, 'Release · S10'],
  Yorick: [51.4, 'Top', 23.1, 'Patch 11.7 · S11'],
  Yunara: [50.7, 'Bot', 38.6, 'Release · S15'],
  Yuumi: [49.3, 'Support', 68.4, 'Season 12'],
  Zaahen: [50.9, 'Top', 41.4, 'Release · S15'],
  Zac: [51.6, 'Jungle', 47.1, 'Rework · S7'],
  Zed: [49.8, 'Mid', 56.1, 'Season 11'],
  Zeri: [49.1, 'Bot', 56.8, 'Release · S12'],
  Ziggs: [51.3, 'Bot', 25.9, 'Season 4'],
  Zilean: [52.0, 'Support', 17.5, 'Season 4'],
  Zoe: [50.1, 'Mid', 66.8, 'Release · S8'],
  Zyra: [51.5, 'Support', 24.2, 'Season 6'],
};

const CHAMPION_REGIONS = {
  Aatrox: 'Runeterra',
  Ahri: 'Ionia',
  Akali: 'Ionia',
  Akshan: 'Shurima',
  Alistar: 'Runeterra',
  Ambessa: 'Noxus',
  Amumu: 'Shurima',
  Anivia: 'Freljord',
  Annie: 'Noxus',
  Aphelios: 'Targon',
  Ashe: 'Freljord',
  AurelionSol: 'Targon',
  Aurora: 'Freljord',
  Azir: 'Shurima',
  Bard: 'Runeterra',
  Belveth: 'Void',
  Blitzcrank: 'Zaun',
  Brand: 'Runeterra',
  Braum: 'Freljord',
  Briar: 'Noxus',
  Caitlyn: 'Piltover',
  Camille: 'Piltover',
  Cassiopeia: 'Noxus',
  Chogath: 'Void',
  Corki: 'Bandle City',
  Darius: 'Noxus',
  Diana: 'Targon',
  DrMundo: 'Zaun',
  Draven: 'Noxus',
  Ekko: 'Zaun',
  Elise: 'Shadow Isles',
  Evelynn: 'Runeterra',
  Ezreal: 'Piltover',
  Fiddlesticks: 'Runeterra',
  Fiora: 'Demacia',
  Fizz: 'Bilgewater',
  Galio: 'Demacia',
  Gangplank: 'Bilgewater',
  Garen: 'Demacia',
  Gnar: 'Freljord',
  Gragas: 'Freljord',
  Graves: 'Bilgewater',
  Gwen: 'Shadow Isles',
  Hecarim: 'Shadow Isles',
  Heimerdinger: 'Piltover',
  Hwei: 'Ionia',
  Illaoi: 'Bilgewater',
  Irelia: 'Ionia',
  Ivern: 'Ionia',
  Janna: 'Zaun',
  JarvanIV: 'Demacia',
  Jax: 'Runeterra',
  Jayce: 'Piltover',
  Jhin: 'Ionia',
  Jinx: 'Zaun',
  KSante: 'Shurima',
  Kaisa: 'Void',
  Kalista: 'Shadow Isles',
  Karma: 'Ionia',
  Karthus: 'Shadow Isles',
  Kassadin: 'Void',
  Katarina: 'Noxus',
  Kayle: 'Demacia',
  Kayn: 'Ionia',
  Kennen: 'Ionia',
  Khazix: 'Void',
  Kindred: 'Runeterra',
  Kled: 'Noxus',
  KogMaw: 'Void',
  Leblanc: 'Noxus',
  LeeSin: 'Ionia',
  Leona: 'Targon',
  Lillia: 'Ionia',
  Lissandra: 'Freljord',
  Locke: 'Demacia',
  Lucian: 'Demacia',
  Lulu: 'Bandle City',
  Lux: 'Demacia',
  Malphite: 'Ixtal',
  Malzahar: 'Void',
  Maokai: 'Shadow Isles',
  MasterYi: 'Ionia',
  Mel: 'Noxus',
  Milio: 'Ixtal',
  MissFortune: 'Bilgewater',
  Mordekaiser: 'Noxus',
  Morgana: 'Demacia',
  Naafiri: 'Shurima',
  Nami: 'Runeterra',
  Nasus: 'Shurima',
  Nautilus: 'Bilgewater',
  Neeko: 'Ixtal',
  Nidalee: 'Ixtal',
  Nilah: 'Bilgewater',
  Nocturne: 'Runeterra',
  Nunu: 'Freljord',
  Olaf: 'Freljord',
  Orianna: 'Piltover',
  Ornn: 'Freljord',
  Pantheon: 'Targon',
  Poppy: 'Demacia',
  Pyke: 'Bilgewater',
  Qiyana: 'Ixtal',
  Quinn: 'Demacia',
  Rakan: 'Ionia',
  Rammus: 'Shurima',
  RekSai: 'Void',
  Rell: 'Noxus',
  Renata: 'Zaun',
  Renekton: 'Shurima',
  Rengar: 'Ixtal',
  Riven: 'Noxus',
  Rumble: 'Bandle City',
  Ryze: 'Runeterra',
  Samira: 'Noxus',
  Sejuani: 'Freljord',
  Senna: 'Shadow Isles',
  Seraphine: 'Piltover',
  Sett: 'Ionia',
  Shaco: 'Runeterra',
  Shen: 'Ionia',
  Shyvana: 'Demacia',
  Singed: 'Zaun',
  Sion: 'Noxus',
  Sivir: 'Shurima',
  Skarner: 'Ixtal',
  Smolder: 'Runeterra',
  Sona: 'Demacia',
  Soraka: 'Targon',
  Swain: 'Noxus',
  Sylas: 'Demacia',
  Syndra: 'Ionia',
  TahmKench: 'Bilgewater',
  Taliyah: 'Shurima',
  Talon: 'Noxus',
  Taric: 'Targon',
  Teemo: 'Bandle City',
  Thresh: 'Shadow Isles',
  Tristana: 'Bandle City',
  Trundle: 'Freljord',
  Tryndamere: 'Freljord',
  TwistedFate: 'Bilgewater',
  Twitch: 'Zaun',
  Udyr: 'Freljord',
  Urgot: 'Zaun',
  Varus: 'Ionia',
  Vayne: 'Demacia',
  Veigar: 'Bandle City',
  Velkoz: 'Void',
  Vex: 'Shadow Isles',
  Vi: 'Piltover',
  Viego: 'Shadow Isles',
  Viktor: 'Zaun',
  Vladimir: 'Noxus',
  Volibear: 'Freljord',
  Warwick: 'Zaun',
  MonkeyKing: 'Ionia',
  Xayah: 'Ionia',
  Xerath: 'Shurima',
  XinZhao: 'Demacia',
  Yasuo: 'Ionia',
  Yone: 'Ionia',
  Yorick: 'Shadow Isles',
  Yunara: 'Ionia',
  Yuumi: 'Bandle City',
  Zaahen: 'Shurima',
  Zac: 'Zaun',
  Zed: 'Ionia',
  Zeri: 'Zaun',
  Ziggs: 'Zaun',
  Zilean: 'Runeterra',
  Zoe: 'Targon',
  Zyra: 'Ixtal',
};

const MIXED_RANGE_CHAMPS = new Set(['Jayce', 'Nidalee', 'Elise', 'Gnar', 'Kayle']);

function stripHtml(text) {
  return String(text || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePosition(pos) {
  const upper = String(pos || '').toUpperCase();
  if (upper === 'TOP') return 'Top';
  if (upper === 'JUNGLE') return 'Jungle';
  if (upper === 'MIDDLE' || upper === 'MID') return 'Mid';
  if (upper === 'BOTTOM' || upper === 'BOT' || upper === 'ADC') return 'Bot';
  if (upper === 'SUPPORT' || upper === 'UTILITY') return 'Support';
  return null;
}

function normalizeResource(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (!val || val === 'none' || val === 'manaless') return 'Manaless';
  if (val === 'mana') return 'Mana';
  if (val === 'energy') return 'Energy';
  if (val === 'fury' || val === 'rage' || val === 'ferocity' || val === 'heat' || val === 'grit' || val === 'flow') {
    return 'Fury';
  }
  if (val === 'health' || val === 'bloodwell' || val === 'crimson rush') return 'Health';
  return 'Other';
}

function normalizeRangeType(champ) {
  if (MIXED_RANGE_CHAMPS.has(champ.id)) return 'Mixed';
  if (champ.attackType === 'MELEE') return 'Melee';
  if (champ.attackType === 'RANGED') return 'Ranged';
  return (champ.stats?.attackrange ?? 0) <= 275 ? 'Melee' : 'Ranged';
}

function extractStatLabels(item) {
  const labels = new Set();
  const s = item.stats || {};
  const desc = stripHtml(item.description || '').toLowerCase();
  const tags = new Set(item.tags || []);

  if (s.FlatPhysicalDamageMod > 0 || tags.has('Damage')) labels.add('AD');
  if (s.FlatMagicDamageMod > 0 || tags.has('SpellDamage')) labels.add('AP');
  if (s.FlatHPPoolMod > 0 || tags.has('Health')) labels.add('HP');
  if (s.FlatArmorMod > 0 || tags.has('Armor')) labels.add('Armor');
  if (s.FlatSpellBlockMod > 0 || tags.has('SpellBlock')) labels.add('MR');
  if (s.FlatCritChanceMod > 0 || tags.has('CriticalStrike')) labels.add('Crit');
  if (s.PercentAttackSpeedMod > 0 || tags.has('AttackSpeed')) labels.add('Attack Speed');
  if (s.FlatMPPoolMod > 0 || tags.has('Mana')) labels.add('Mana');
  if (s.FlatMovementSpeedMod > 0 || s.PercentMovementSpeedMod > 0 || tags.has('Boots') || tags.has('NonbootsMovement')) {
    labels.add('Move Speed');
  }
  if (tags.has('AbilityHaste') || desc.includes('ability haste')) labels.add('Ability Haste');
  if (desc.includes('lethality')) labels.add('Lethality');
  if (s.PercentLifeStealMod > 0 || tags.has('LifeSteal') || desc.includes('life steal')) labels.add('Life Steal');
  if (desc.includes('omnivamp')) labels.add('Omnivamp');
  if (desc.includes('magic penetration')) labels.add('Magic Pen');
  if (desc.includes('armor penetration')) labels.add('Armor Pen');
  if (desc.includes('heal and shield power')) labels.add('Heal & Shield');

  return Array.from(labels);
}

function classifyItemTier(item) {
  const tags = new Set(item.tags || []);
  if (tags.has('Boots')) return 'Boots';
  if (tags.has('Lane') || (item.goldTotal <= 500 && item.from.length === 0 && item.into.length === 0)) {
    return 'Starter';
  }
  if (item.from.length === 0 && item.goldTotal <= 1300) return 'Basic';
  if (item.into.length === 0 || item.goldTotal >= 2200) return 'Legendary';
  return 'Epic';
}

async function main() {
  const raw = JSON.parse(
    await fs.readFile(path.resolve('src/data/generated/ddragon-raw.json'), 'utf8')
  );

  const missingStats = raw.champions.filter((c) => !CHAMPION_STATS[c.id]);
  if (missingStats.length > 0) {
    throw new Error(`Missing stats for: ${missingStats.map((c) => c.id).join(', ')}`);
  }
  const missingRegions = raw.champions.filter((c) => !CHAMPION_REGIONS[c.id]);
  if (missingRegions.length > 0) {
    throw new Error(`Missing regions for: ${missingRegions.map((c) => c.id).join(', ')}`);
  }

  const champions = raw.champions.map((c) => {
    const [winRate, role, peakBanRate, banEra] = CHAMPION_STATS[c.id];
    const normalizedPositions = Array.isArray(c.positions)
      ? Array.from(new Set(c.positions.map(normalizePosition).filter(Boolean)))
      : [];
    const positions = normalizedPositions.length > 0 ? normalizedPositions : [role];

    return {
      id: c.id,
      key: c.key,
      name: c.name,
      title: c.title,
      releaseDate: c.releaseDate,
      role,
      positions,
      region: CHAMPION_REGIONS[c.id],
      resource: normalizeResource(c.resource || c.partype),
      rangeType: normalizeRangeType(c),
      tags: Array.isArray(c.tags) ? c.tags : [],
      winRate,
      peakBanRate,
      banEra,
    };
  });

  const championDetails = {};
  for (const c of raw.champions) {
    championDetails[c.id] = {
      id: c.id,
      key: c.key,
      passive: {
        name: c.passive?.name || '',
        description: stripHtml(c.passive?.description || ''),
        image: c.passive?.image || '',
      },
      spells: (c.spells || []).map((sp) => ({
        key: sp.key,
        id: sp.id,
        name: sp.name,
        description: stripHtml(sp.description || ''),
        cooldown: Number(sp.cooldown || 0),
        image: sp.image,
      })),
      stats: c.stats,
      lore: stripHtml(c.lore || c.blurb || ''),
    };
  }

  // Filter out Blue Essence Urfwick (cost === 150000) from RP cost and sanitize invalid placeholder dates
  const skins = raw.skins
    .map((s) => {
      const validDate =
        typeof s.releaseDate === 'string' &&
        !s.releaseDate.startsWith('0000') &&
        Number.isFinite(Date.parse(`${s.releaseDate}T00:00:00Z`))
          ? s.releaseDate
          : null;
      return {
        id: s.id,
        champId: s.champId,
        champName: s.champName,
        skinNum: s.skinNum,
        name: s.name,
        releaseDate: validDate,
        cost: s.cost && s.cost < 10000 ? s.cost : null,
        set: s.set || null,
      };
    })
    .filter((s) => s.releaseDate || s.cost);

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const validItemIds = new Set(rawItems.map((it) => it.id));
  const items = rawItems.map((it) => {
    const cleanFrom = (it.from || []).filter((fid) => validItemIds.has(fid));
    const cleanInto = (it.into || []).filter((iid) => validItemIds.has(iid));
    const normalized = {
      ...it,
      from: cleanFrom,
      into: cleanInto,
    };
    return {
      id: it.id,
      name: it.name,
      goldTotal: it.goldTotal,
      goldBase: it.goldBase,
      from: cleanFrom,
      into: cleanInto,
      tier: classifyItemTier(normalized),
      statLabels: extractStatLabels(normalized),
      plaintext: stripHtml(it.plaintext || ''),
      image: it.image,
    };
  });

  const outDir = path.resolve('src/data');
  await fs.writeFile(path.join(outDir, 'champions.json'), JSON.stringify(champions));
  await fs.writeFile(path.join(outDir, 'champion-details.json'), JSON.stringify(championDetails));
  await fs.writeFile(path.join(outDir, 'skins.json'), JSON.stringify(skins));
  await fs.writeFile(path.join(outDir, 'items.json'), JSON.stringify(items));

  console.log(`Generated src/data/champions.json (${champions.length} champions)`);
  console.log(`Generated src/data/champion-details.json (${Object.keys(championDetails).length} entries)`);
  console.log(
    `Generated src/data/skins.json (${skins.length} skins, ${skins.filter((s) => s.cost).length} with RP cost)`
  );
  console.log(`Generated src/data/items.json (${items.length} Summoner's Rift items)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
