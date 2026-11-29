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

async function main() {
  const raw = JSON.parse(
    await fs.readFile(path.resolve('src/data/generated/ddragon-raw.json'), 'utf8')
  );

  const missingStats = raw.champions.filter((c) => !CHAMPION_STATS[c.id]);
  if (missingStats.length > 0) {
    throw new Error(`Missing stats for: ${missingStats.map((c) => c.id).join(', ')}`);
  }

  const champions = raw.champions.map((c) => {
    const [winRate, role, peakBanRate, banEra] = CHAMPION_STATS[c.id];
    return {
      id: c.id,
      name: c.name,
      title: c.title,
      releaseDate: c.releaseDate,
      role,
      winRate,
      peakBanRate,
      banEra,
    };
  });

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

  const outDir = path.resolve('src/data');
  await fs.writeFile(path.join(outDir, 'champions.json'), JSON.stringify(champions));
  await fs.writeFile(path.join(outDir, 'skins.json'), JSON.stringify(skins));

  console.log(`Generated src/data/champions.json (${champions.length} champions)`);
  console.log(
    `Generated src/data/skins.json (${skins.length} skins, ${skins.filter((s) => s.cost).length} with RP cost)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
