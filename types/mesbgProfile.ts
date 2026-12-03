/** App-owned MESBG profile catalog. */

export type MesbgProfileRole = 'hero' | 'warrior';

export type MesbgAlignment = 'good' | 'evil';

/** Combat profile line: Mv, Fv, Sv, S, D, A (+ W on card), C, I (shoot = Sv target). */
export type MesbgCombatProfile = {
  move: number | null;
  fight: number | null;
  shoot: number | null;
  strength: number | null;
  defence: number | null;
  attacks: number | null;
  courage: number | null;
  intelligence: number | null;
};

/** Magical power (name for rulebook lookup; range/casting for UI). */
export type MesbgMagicalPower = {
  name: string;
  range: string | number | null;
  casting: number | null;
};

export type MesbgProfile = {
  /** Stable slug from display name. */
  id: string;
  name: string;
  role: MesbgProfileRole;
  /**
   * Suitable for the in-game W/M/W/F tracker.
   * Heroes (non-composite) are trackable; warriors are reference-only for now.
   */
  trackable: boolean;
  alignment: MesbgAlignment | null;
  legacy: boolean;
  points: number | null;
  wounds: number | null;
  might: number | null;
  will: number | null;
  fate: number | null;
  profile: MesbgCombatProfile;
  factions: string[];
  heroicActions: string[];
  specialRules: string[];
  magicalPowers?: MesbgMagicalPower[];
  wargear: string[];
  unitType: string[];
  race: string[];
  baseSize: string | null;
};

export type MesbgProfileCatalog = {
  meta: {
    contentVersion: string;
    generatedAt: string;
    profileCount: number;
    trackableCount: number;
    magicalPowersUpdatedAt?: string;
  };
  profiles: MesbgProfile[];
};
