/**
 * Base names of common special rules from the Rules Manual “List of Special
 * Rules” (names only — not page numbers). Used to route UI taps:
 *   - listed here → live rulebook lookup
 *   - anything else on a profile → that character’s army-guide sheet
 *
 * Not a page index; must not be fed into lookup scoring.
 */

const COMMON_SPECIAL_RULE_NAMES = [
  'Ancient Enemies',
  'Blades of the Dead',
  'Backstabbers',
  'Bodyguard',
  'Bane of Kings',
  'Bane Weapons',
  'Burly',
  'Cave Dweller',
  'Expert Shot',
  'Dominant',
  'Fearful',
  'Fearless',
  'Fell Sight',
  'Expert Rider',
  'Fly',
  'General Hunter',
  'Harbinger of Evil',
  'Hatred',
  'Horse Lord',
  'Large Target',
  'Invisible',
  'Leader',
  'Master of Battle',
  'Mighty Blow',
  'Mighty Hero',
  'Poisoned Attacks',
  'Monstrous Charge',
  'Resistant to Magic',
  'Mountain Dweller',
  'Set Ablaze',
  'Sharpshooter',
  'Stalk Unseen',
  'Shieldwall',
  'Survival Instinct',
  'Spectral Walk',
  'Swift Movement',
  'Sworn Protector',
  'Throw Stones',
  'Terror',
  'Timid',
  'Unyielding Combat Stance',
  'Venom',
  'Woodland Creature',
  'Will of Evil',
] as const;

/** Strip (X) / quotes then fold for set membership — mirrors rulebook query normalize. */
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

const COMMON_KEYS = new Set(
  COMMON_SPECIAL_RULE_NAMES.map(n => normalizeKey(n)),
);

/** True when this profile special-rule string is a common rulebook entry. */
export function isCommonSpecialRule(name: string): boolean {
  const key = normalizeKey(name);
  return key.length > 0 && COMMON_KEYS.has(key);
}
