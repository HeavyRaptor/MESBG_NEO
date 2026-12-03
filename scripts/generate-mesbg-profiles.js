#!/usr/bin/env node
/**
 * Generate assets/mesbg_profiles.json from a local raw profiles dump.
 *
 * Usage:
 *   node scripts/generate-mesbg-profiles.js
 *   PROFILE_RAW_URL=… node scripts/generate-mesbg-profiles.js --fetch
 *
 * --fetch downloads into scripts/data/profiles-raw.json (requires PROFILE_RAW_URL).
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const RAW_PATH = path.join(__dirname, 'data', 'profiles-raw.json');
/** Legacy local dump path — preferred if present so existing checkouts keep working. */
const LEGACY_RAW_PATH = path.join(__dirname, 'data', 'data2024.json');
const OUT_PATH = path.join(ROOT, 'assets', 'mesbg_profiles.json');

function resolveRawPath() {
  if (fs.existsSync(RAW_PATH)) {
    return RAW_PATH;
  }
  if (fs.existsSync(LEGACY_RAW_PATH)) {
    return LEGACY_RAW_PATH;
  }
  return RAW_PATH;
}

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
  // Raw dump uses backticks around nicknames, e.g. Fredegar `Fatty` Bolger
  return String(name).replace(/`/g, "'");
}

/**
 * Local catalog renames vs raw dump names (see git history on
 * assets/mesbg_profiles.json since first add). Applied after displayName.
 */
const NAME_OVERRIDES = {
  Mumak: 'War Mumak of Harad',
  'Iron Hills Dwarf Siege Veteran': 'Iron Hills Siege Veteran',
};

function catalogName(rawName) {
  const base = displayName(rawName);
  return NAME_OVERRIDES[base] ?? NAME_OVERRIDES[rawName] ?? base;
}

function asMagicalPowers(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const out = [];
  const seen = new Set();
  for (const v of value) {
    if (!v || typeof v !== 'object' || typeof v.name !== 'string') {
      continue;
    }
    const name = displayName(v.name).trim();
    if (!name || seen.has(name)) {
      continue;
    }
    seen.add(name);
    const range =
      typeof v.range === 'number' || typeof v.range === 'string'
        ? v.range
        : null;
    const casting =
      typeof v.casting === 'number' && Number.isFinite(v.casting)
        ? v.casting
        : null;
    out.push({name, range, casting});
  }
  return out;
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
  {
    const byName = new Map();
    for (const p of [...(out.magicalPowers || []), ...(incoming.magicalPowers || [])]) {
      if (p?.name) {
        byName.set(p.name, p);
      }
    }
    const merged = Array.from(byName.values());
    if (merged.length) {
      out.magicalPowers = merged;
    } else {
      delete out.magicalPowers;
    }
  }
  out.legacy = out.legacy || incoming.legacy;
  if (incoming.role === 'hero') {
    out.role = 'hero';
    out.trackable = incoming.trackable;
  }
  return out;
}

function toProfile(raw, role, factionAlign) {
  const name = catalogName(raw.name);
  const factions = asStringList(raw.factions);
  const hideStats = Boolean(raw.hideStats);
  const trackable = role === 'hero' && !hideStats;

  const profile = {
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
  const magicalPowers = asMagicalPowers(raw.magicalPowers);
  if (magicalPowers.length) {
    profile.magicalPowers = magicalPowers;
  }
  return profile;
}

async function main() {
  const shouldFetch = process.argv.includes('--fetch');
  const rawPath = resolveRawPath();
  if (shouldFetch) {
    const url = process.env.PROFILE_RAW_URL;
    if (!url) {
      throw new Error('PROFILE_RAW_URL is required with --fetch');
    }
    console.log('Fetching profile dump …');
    await fetchToFile(url, RAW_PATH);
  } else if (!fs.existsSync(rawPath)) {
    throw new Error(`Missing raw dump at ${rawPath} (or set PROFILE_RAW_URL and pass --fetch)`);
  }

  const raw = JSON.parse(fs.readFileSync(shouldFetch ? RAW_PATH : rawPath, 'utf8'));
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

  ingest(data.warriors, 'warrior');
  ingest(data.heroes, 'hero');

  const profiles = Array.from(byId.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'en', {sensitivity: 'base'}),
  );

  const catalog = {
    meta: {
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
