/**
 * Missile weapon Strength + Range from the Rules Manual chart (this edition p.107).
 * Native UI only — not a page index and not fed into rulebook lookup.
 */

export type MissileWeaponStats = {
  /** Inclusive display, e.g. 24\" */
  range: string;
  strength: number;
};

/** Lowercase keys for lookup after normalize. */
const BY_KEY: Record<string, MissileWeaponStats> = {
  bow: {range: '24"', strength: 2},
  'dwarf bow': {range: '24"', strength: 2},
  longbow: {range: '24"', strength: 2},
  'great bow': {range: '24"', strength: 4},
  'elf bow': {range: '24"', strength: 3},
  'elven bow': {range: '24"', strength: 3},
  'short bow': {range: '18"', strength: 2},
  'uruk-hai bow': {range: '24"', strength: 2},
  'uruk hai bow': {range: '24"', strength: 2},
  crossbow: {range: '24"', strength: 4},
  'throwing spear': {range: '8"', strength: 3},
  'throwing weapon': {range: '6"', strength: 3},
};

function normalizeWeaponKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns chart stats for a catalog wargear string, or null if not a known missile. */
export function getMissileWeaponStats(
  wargearName: string,
): MissileWeaponStats | null {
  const key = normalizeWeaponKey(wargearName);
  if (BY_KEY[key]) {
    return BY_KEY[key];
  }
  // "Orc bow", "Goblin bow", etc. → generic bow row
  if (/\bbow\b/.test(key) && !/\bcrossbow\b/.test(key)) {
    return BY_KEY.bow;
  }
  return null;
}
