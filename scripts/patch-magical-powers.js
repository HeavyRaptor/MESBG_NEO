#!/usr/bin/env node
/**
 * Patch magicalPowers from a local raw profiles dump into the existing
 * assets/mesbg_profiles.json without a full regenerate (keeps local renames).
 *
 * Usage:
 *   node scripts/patch-magical-powers.js
 *   PROFILE_RAW_URL=… node scripts/patch-magical-powers.js --fetch
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const RAW_PATH = path.join(__dirname, 'data', 'profiles-raw.json');
const LEGACY_RAW_PATH = path.join(__dirname, 'data', 'data2024.json');
const OUT_PATH = path.join(ROOT, 'assets', 'mesbg_profiles.json');

const NAME_OVERRIDES = {
  Mumak: 'War Mumak of Harad',
  'Iron Hills Dwarf Siege Veteran': 'Iron Hills Siege Veteran',
};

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

function displayName(name) {
  return String(name).replace(/`/g, "'");
}

function catalogName(rawName) {
  const base = displayName(rawName);
  return NAME_OVERRIDES[base] ?? NAME_OVERRIDES[rawName] ?? base;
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
    throw new Error(`Missing raw dump at ${rawPath}`);
  }

  const raw = JSON.parse(
    fs.readFileSync(shouldFetch ? RAW_PATH : rawPath, 'utf8'),
  );
  const data = raw.data || {};
  const catalog = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));

  /** @type {Map<string, object[]>} */
  const powersByKey = new Map();
  const addPowers = item => {
    const powers = asMagicalPowers(item.magicalPowers);
    if (!powers.length || !item?.name) {
      return;
    }
    const dumpName = displayName(item.name);
    const targetName = catalogName(item.name);
    const keys = new Set([
      targetName,
      dumpName,
      slugify(targetName),
      slugify(dumpName),
      slugify(item.name),
    ]);
    for (const key of keys) {
      const prev = powersByKey.get(key) || [];
      const byName = new Map(prev.map(p => [p.name, p]));
      for (const p of powers) {
        byName.set(p.name, p);
      }
      powersByKey.set(key, Array.from(byName.values()));
    }
  };

  for (const item of data.heroes || []) {
    addPowers(item);
  }
  for (const item of data.warriors || []) {
    addPowers(item);
  }

  let patched = 0;
  for (const profile of catalog.profiles) {
    const hit =
      powersByKey.get(profile.name) ||
      powersByKey.get(profile.id) ||
      null;
    if (hit && hit.length) {
      profile.magicalPowers = hit;
      patched += 1;
    } else {
      delete profile.magicalPowers;
    }
  }

  catalog.meta = {
    contentVersion: catalog.meta.contentVersion || 'unknown',
    generatedAt: catalog.meta.generatedAt,
    profileCount: catalog.meta.profileCount,
    trackableCount: catalog.meta.trackableCount,
    magicalPowersUpdatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(OUT_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(
    `Patched ${OUT_PATH}: ${patched} profiles received magicalPowers.`,
  );
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
