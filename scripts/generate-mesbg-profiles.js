#!/usr/bin/env node
/**
 * Generate assets/mesbg_profiles.json from Now For Wrath data2024.json.
 *
 * Usage:
 *   node scripts/generate-mesbg-profiles.js
 *   node scripts/generate-mesbg-profiles.js --fetch
 *
 * --fetch downloads the latest community dump into scripts/data/data2024.json first.
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const RAW_PATH = path.join(__dirname, 'data', 'data2024.json');
const OUT_PATH = path.join(ROOT, 'assets', 'mesbg_profiles.json');
const SOURCE_URL = 'https://nowforwrath.github.io/data2024.json';

function fetchToFile(url, dest) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    const file = fs.createWriteStream(dest);
    https
      .get(url, res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          fs.unlinkSync(dest);
          fetchToFile(res.headers.location, dest).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => file.close(() => resolve()));
      })
      .on('error', err => {
        try {
          fs.unlinkSync(dest);
        } catch {
          /* ignore */
        }
        reject(err);
      });
  });
}

function slugify(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[`'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function displayName(name) {
  // NF uses backticks around nicknames, e.g. Fredegar `Fatty` Bolger
  return String(name).replace(/`/g, "'");
}

function asStringList(value) {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value
      .map(v => {
        if (typeof v === 'string') {
          return v;
        }
        if (v && typeof v === 'object' && typeof v.name === 'string') {
          return v.name;
        }
        return null;
      })
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    return [value];
  }
  return [];
}

function numOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function firstBaseSize(value) {
  const list = asStringList(value);
  return list[0] ?? null;
}

function alignmentFor(factions, factionAlign) {
  const votes = {good: 0, evil: 0};
  for (const name of factions) {
    const a = factionAlign.get(name);
    if (a === 'good' || a === 'evil') {
      votes[a] += 1;
    }
  }
  if (votes.good === 0 && votes.evil === 0) {
    return null;
  }
  if (votes.good === votes.evil) {
    return null;
  }
  return votes.good > votes.evil ? 'good' : 'evil';
}

function mergeProfile(existing, incoming) {
  // Prefer non-null numeric/profile fields; union list fields.
  const out = {...existing};
  for (const key of ['points', 'wounds', 'might', 'will', 'fate', 'baseSize']) {
    if (out[key] == null && incoming[key] != null) {
      out[key] = incoming[key];
    }
  }
  for (const key of Object.keys(incoming.profile)) {
    if (out.profile[key] == null && incoming.profile[key] != null) {
      out.profile[key] = incoming.profile[key];
    }
  }
  for (const key of [
    'factions',
    'heroicActions',
    'specialRules',
    'wargear',
    'unitType',
    'race',
  ]) {
    out[key] = Array.from(new Set([...(out[key] || []), ...(incoming[key] || [])]));
  }
  out.legacy = out.legacy || incoming.legacy;
  // Prefer hero role over warrior when the same name appears in both lists.
  if (incoming.role === 'hero') {
    out.role = 'hero';
    out.trackable = incoming.trackable;
  }
  return out;
}

function toProfile(raw, role, factionAlign) {
  const name = displayName(raw.name);
  const factions = asStringList(raw.factions);
  const hideStats = Boolean(raw.hideStats);
  const trackable = role === 'hero' && !hideStats;

  return {
    id: slugify(name),
    name,
    role,
    trackable,
    alignment: alignmentFor(factions, factionAlign),
    legacy: Boolean(raw.legacy),
    points: numOrNull(raw.points),
    wounds: numOrNull(raw.wounds),
    might: numOrNull(raw.might),
    will: numOrNull(raw.will),
    fate: numOrNull(raw.fate),
    profile: {
      move: numOrNull(raw.movement),
      fight: numOrNull(raw.fight),
      shoot: numOrNull(raw.shoot),
      strength: numOrNull(raw.strength),
      defence: numOrNull(raw.defence),
      attacks: numOrNull(raw.attack),
      courage: numOrNull(raw.courage),
      intelligence: numOrNull(raw.intelligence),
    },
    factions,
    heroicActions: asStringList(raw.heroicActions),
    specialRules: asStringList(raw.specialRules),
    wargear: asStringList(raw.wargear),
    unitType: asStringList(raw.unitType ?? raw.uniType ?? raw.unitTYpe),
    race: asStringList(raw.race),
    baseSize: firstBaseSize(raw.baseSize ?? raw.basseSize),
  };
}

async function main() {
  const shouldFetch = process.argv.includes('--fetch');
  if (shouldFetch || !fs.existsSync(RAW_PATH)) {
    console.log(`Fetching ${SOURCE_URL} …`);
    await fetchToFile(SOURCE_URL, RAW_PATH);
  }

  const raw = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'));
  const data = raw.data || {};
  const contentVersion = raw.update?.contentVersion || 'unknown';

  const factionAlign = new Map();
  for (const f of data.factions || []) {
    if (f?.name && (f.alignment === 'good' || f.alignment === 'evil')) {
      factionAlign.set(f.name, f.alignment);
    }
  }

  /** @type {Map<string, any>} */
  const byId = new Map();

  const ingest = (list, role) => {
    for (const item of list || []) {
      if (!item?.name) {
        continue;
      }
      const profile = toProfile(item, role, factionAlign);
      const prev = byId.get(profile.id);
      byId.set(profile.id, prev ? mergeProfile(prev, profile) : profile);
    }
  };

  // Warriors first, then heroes so hero role/trackable wins on name collision.
  ingest(data.warriors, 'warrior');
  ingest(data.heroes, 'hero');

  const profiles = Array.from(byId.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'en', {sensitivity: 'base'}),
  );

  const catalog = {
    meta: {
      source: 'Now For Wrath / Tabletop Admiral data2024',
      sourceUrl: SOURCE_URL,
      contentVersion,
      generatedAt: new Date().toISOString(),
      profileCount: profiles.length,
      trackableCount: profiles.filter(p => p.trackable).length,
    },
    profiles,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), {recursive: true});
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(
    `Wrote ${OUT_PATH} (${catalog.meta.profileCount} profiles, ${catalog.meta.trackableCount} trackable, contentVersion ${contentVersion})`,
  );
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
