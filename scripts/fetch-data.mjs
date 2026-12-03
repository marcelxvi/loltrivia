import fs from 'node:fs/promises';
import path from 'node:path';

const DDRAGON_VERSION = '16.23.1';
const DDRAGON_BASE = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}`;
const MERAKI_URL = 'https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champions.json';

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function main() {
  console.log(`Fetching DDragon ${DDRAGON_VERSION} champion.json...`);
  const ddChampsRaw = await fetchJson(`${DDRAGON_BASE}/data/en_US/champion.json`);
  const ddChamps = Object.values(ddChampsRaw.data);
  console.log(`Loaded ${ddChamps.length} champions from DDragon ${DDRAGON_VERSION}.`);

  console.log('Fetching Meraki Analytics static champion & skin data...');
  let merakiChamps = {};
  try {
    merakiChamps = await fetchJson(MERAKI_URL);
    console.log(`Loaded ${Object.keys(merakiChamps).length} champions from Meraki.`);
  } catch (err) {
    console.warn('Could not fetch Meraki:', err.message);
  }

  // Build lookup by numeric key and by id
  const merakiByKey = new Map();
  const merakiById = new Map();
  for (const c of Object.values(merakiChamps)) {
    merakiByKey.set(String(c.id), c);
    merakiById.set(String(c.key).toLowerCase(), c);
  }

  // Fallback release dates for any newest champions missing from Meraki
  const knownNewReleaseDates = {
    Ambessa: '2024-11-06',
    Mel: '2025-01-23',
    Yunara: '2025-07-16',
    Zaahen: '2025-11-19',
    Locke: '2026-06-24',
  };

  // Verify skins against DDragon per-champion JSON for top curated champions or all champions
  // Let's fetch all DDragon champion detail JSONs in parallel batches of 20 so every skin num is 100% DDragon 16.23.1 verified!
  const ddDetails = new Map();
  const batchSize = 20;
  for (let i = 0; i < ddChamps.length; i += batchSize) {
    const batch = ddChamps.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (c) => {
        try {
          const detail = await fetchJson(`${DDRAGON_BASE}/data/en_US/champion/${c.id}.json`);
          return [c.id, detail.data[c.id]];
        } catch {
          return [c.id, null];
        }
      })
    );
    for (const [id, data] of results) {
      if (data) ddDetails.set(id, data);
    }
  }
  console.log(`Fetched ${ddDetails.size} detailed champion files from DDragon ${DDRAGON_VERSION}.`);

  const champions = [];
  const skins = [];

  for (const dd of ddChamps) {
    const m = merakiByKey.get(String(dd.key)) || merakiById.get(dd.id.toLowerCase());
    const releaseDate = m?.releaseDate || knownNewReleaseDates[dd.id] || null;
    const detail = ddDetails.get(dd.id);

    const spellKeys = ['Q', 'W', 'E', 'R'];
    const spells = Array.isArray(detail?.spells)
      ? detail.spells.slice(0, 4).map((sp, idx) => ({
          key: spellKeys[idx] ?? 'Q',
          id: sp.id,
          name: sp.name,
          description: sp.description || '',
          cooldown: Array.isArray(sp.cooldown) ? Number(sp.cooldown[0]) || 0 : 0,
          image: sp.image?.full || `${sp.id}.png`,
        }))
      : [];

    const passive = detail?.passive
      ? {
          name: detail.passive.name || '',
          description: detail.passive.description || '',
          image: detail.passive.image?.full || '',
        }
      : { name: '', description: '', image: '' };

    const rawStats = detail?.stats || dd.stats || {};
    const stats = {
      hp: Number(rawStats.hp) || 0,
      mp: Number(rawStats.mp) || 0,
      movespeed: Number(rawStats.movespeed) || 0,
      armor: Number(rawStats.armor) || 0,
      spellblock: Number(rawStats.spellblock) || 0,
      attackrange: Number(rawStats.attackrange) || 0,
      attackdamage: Number(rawStats.attackdamage) || 0,
      attackspeed: Number(rawStats.attackspeed) || 0,
    };

    const champEntry = {
      id: dd.id,
      key: Number(dd.key),
      name: dd.name,
      title: dd.title,
      tags: dd.tags,
      releaseDate,
      roles: m?.positions || dd.tags,
      positions: Array.isArray(m?.positions) ? m.positions : null,
      resource: m?.resource || detail?.partype || dd.partype || 'None',
      partype: detail?.partype || dd.partype || 'None',
      attackType: m?.attackType || null,
      faction: m?.faction || null,
      lore: detail?.lore || '',
      blurb: detail?.blurb || dd.blurb || '',
      passive,
      spells,
      stats,
    };
    champions.push(champEntry);

    const ddSkinsByNum = new Map();
    if (detail?.skins) {
      for (const s of detail.skins) {
        ddSkinsByNum.set(Number(s.num), s);
      }
    }

    if (m?.skins) {
      for (const s of m.skins) {
        if (s.isBase) continue;
        // Meraki skin id is usually champId * 1000 + skinNum, e.g. 266001 -> num = 1
        const skinNum = Number(s.id) % 1000;
        const ddSkin = ddSkinsByNum.get(skinNum);
        if (!ddSkin) continue; // Only include skins guaranteed to exist in DDragon 16.23.1!

        const numericCost = typeof s.cost === 'number' && s.cost > 0 ? s.cost : null;
        const validRelease =
          typeof s.release === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.release) ? s.release : null;

        if (!validRelease && !numericCost) continue;

        skins.push({
          id: `${dd.id}_${skinNum}`,
          champId: dd.id,
          champName: dd.name,
          skinNum,
          name: ddSkin.name || s.name,
          releaseDate: validRelease,
          cost: numericCost,
          rarity: s.rarity || 'kNoRarity',
          set: Array.isArray(s.set) && s.set.length > 0 ? s.set[0] : null,
        });
      }
    }
  }

  console.log(`Fetching DDragon ${DDRAGON_VERSION} item.json...`);
  const ddItemsRaw = await fetchJson(`${DDRAGON_BASE}/data/en_US/item.json`);
  const itemsByName = new Map();
  const sortedItemEntries = Object.entries(ddItemsRaw.data || {}).sort(
    ([a], [b]) => Number(a) - Number(b)
  );

  for (const [id, item] of sortedItemEntries) {
    const numId = Number(id);
    if (!Number.isFinite(numId) || numId >= 10000) continue;
    if (item.maps?.['11'] !== true) continue;
    if (item.gold?.purchasable !== true || !item.gold?.total || item.gold.total <= 0) continue;
    if (item.inStore === false) continue;
    if (item.requiredChampion || item.requiredAlly) continue;
    const tags = Array.isArray(item.tags) ? item.tags : [];
    if (tags.includes('Trinket') || tags.includes('Consumable')) continue;
    if (!item.name || !item.image?.full) continue;
    // Skip Gangplank / Viktor / Quest / special upgrades that sneak in withoutpurchasable=false
    if (item.specialRecipe && item.specialRecipe > 0) continue;

    if (!itemsByName.has(item.name)) {
      itemsByName.set(item.name, {
        id,
        name: item.name,
        goldTotal: Number(item.gold.total),
        goldBase: Number(item.gold.base || 0),
        from: Array.isArray(item.from) ? item.from.map(String) : [],
        into: Array.isArray(item.into) ? item.into.map(String) : [],
        tags,
        stats: item.stats || {},
        plaintext: item.plaintext || '',
        description: item.description || '',
        depth: Number(item.depth || 1),
        image: item.image.full,
      });
    }
  }
  const items = Array.from(itemsByName.values()).sort((a, b) => a.name.localeCompare(b.name));
  console.log(`Filtered ${items.length} Summoner's Rift items from DDragon ${DDRAGON_VERSION}.`);

  // Sort champions alphabetically
  champions.sort((a, b) => a.name.localeCompare(b.name));

  const missingDates = champions.filter((c) => !c.releaseDate);
  console.log(`Champions with releaseDate: ${champions.length - missingDates.length}/${champions.length}`);
  if (missingDates.length > 0) {
    console.log('Missing releaseDate:', missingDates.map((c) => c.id));
  }

  const skinsWithDate = skins.filter((s) => s.releaseDate);
  const skinsWithCost = skins.filter((s) => s.cost);
  const costDistribution = {};
  for (const s of skinsWithCost) {
    costDistribution[s.cost] = (costDistribution[s.cost] || 0) + 1;
  }
  console.log(`Verified skins: ${skins.length} total, ${skinsWithDate.length} with date, ${skinsWithCost.length} with RP cost`);
  console.log('RP Cost distribution:', costDistribution);

  const outDir = path.resolve('src/data/generated');
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(
    path.join(outDir, 'ddragon-raw.json'),
    JSON.stringify({ version: DDRAGON_VERSION, champions, skins, items }, null, 2)
  );
  console.log('Wrote src/data/generated/ddragon-raw.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
