/**
 * Common Weapons / Wargear names from the Rules Manual (names only — not
 * page numbers). Used to route UI taps:
 *   - listed here (or known missile chart) → rulebook / native S+range sheet
 *   - anything else on a profile → that character’s army-guide sheet
 *
 * Not a page index; must not be fed into lookup scoring.
 */

const COMMON_WARGEAR_NAMES = [
  // Confirmation / chapter definitions
  'Spear',
  'Lance',
  'Bow',
  'Crossbow',
  'Elf bow',
  'Elven bow',
  'Great bow',
  'Short bow',
  'Throwing spear',
  'Throwing spears',
  'Throwing weapon',
  'Throwing weapons',
  'Elven Cloak',
  'Elven cloak',
  'Armour',
  'Light armour',
  'Heavy armour',
  'Heavy Armour',
  'Dwarf armour',
  'Dwarf Armour',
  'Heavy Dwarf armour',
  'Heavy Dwarf Armour',
  'Mithril armour',
  'Shield',
  'Shields',
  // Ubiquitous kit / mounts treated as common chapter gear
  'Hand weapon',
  'Hand weapons',
  'Two-handed weapon',
  'Two-Handed weapon',
  'Pike',
  'Pikes',
  'Horse',
  'Armoured horse',
  'Armoured Horse',
  'Pony',
  'Warg',
  'Armoured warg',
  'Whip',
  'Staff',
] as const;

function normalizeKey(name: string): string {
  let s = name.trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith('\u201c') && s.endsWith('\u201d'))
  ) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  s = s.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const COMMON_KEYS = new Set(COMMON_WARGEAR_NAMES.map(n => normalizeKey(n)));

/**
 * True when the tag should open the rules manual (or missile sheet), not the
 * character profile. Named relics / companions / unique kit return false.
 */
export function isCommonWargear(name: string): boolean {
  const key = normalizeKey(name);
  if (!key) {
    return false;
  }
  if (COMMON_KEYS.has(key)) {
    return true;
  }
  // "Orc bow", "Dwarf bow", etc. — still the missile chart / bow entry.
  if (/\bbow\b/.test(key) && !/\bcrossbow\b/.test(key)) {
    return true;
  }
  return false;
}
