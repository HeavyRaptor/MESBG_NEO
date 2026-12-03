export type ArmyFaction = "good" | "evil";

export interface Character {
  id: string;
  name: string;
  wounds: number;
  might: number;
  will: number;
  fate: number;
  /** Starting values — used for ↑ mute/over-max accent. */
  maxWounds?: number;
  maxMight?: number;
  maxWill?: number;
  maxFate?: number;
}

export interface Army {
  id: string;
  faction: ArmyFaction;
  totalSize: number;
  unitsLost: number;
  warsLost: number;
}

export interface AppData {
  armies: {
    good: Army;
    evil: Army;
  };
  characters: {
    good: Character[];
    evil: Character[];
  };
}
