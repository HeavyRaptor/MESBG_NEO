import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppData, Army, ArmyFaction, Character } from "../types/army";

const STORAGE_KEY = "MESBG_ARMY_TRACKER_DATA";

const defaultAppData: AppData = {
  armies: {
    good: { id: "good", faction: "good", totalSize: 0, unitsLost: 0, warsLost: 0 },
    evil: { id: "evil", faction: "evil", totalSize: 0, unitsLost: 0, warsLost: 0 },
  },
  characters: {
    good: [],
    evil: [],
  },
};

/** Migrate legacy `faith` field to `fate`. */
function normalizeCharacter(raw: Character & { faith?: number }): Character {
  const { faith, ...rest } = raw as Character & { faith?: number };
  return {
    ...rest,
    fate: rest.fate ?? faith ?? 0,
  };
}

function normalizeAppData(data: AppData): AppData {
  return {
    ...data,
    characters: {
      good: (data.characters?.good ?? []).map(normalizeCharacter),
      evil: (data.characters?.evil ?? []).map(normalizeCharacter),
    },
  };
}

export const storage = {
  async loadData(): Promise<AppData> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      return data ? normalizeAppData(JSON.parse(data)) : defaultAppData;
    } catch (error) {
      console.error("Error loading data from storage:", error);
      return defaultAppData;
    }
  },

  async saveData(data: AppData): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("Error saving data to storage:", error);
    }
  },

  async clearData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Error clearing data from storage:", error);
    }
  },

  async saveArmy(faction: ArmyFaction, army: Army): Promise<void> {
    try {
      const data = await this.loadData();
      if (data) {
        data.armies[faction] = army;
        await this.saveData(data);
      }
    } catch (error) {
      console.error("Error saving army:", error);
    }
  },

  async loadArmy(faction: ArmyFaction): Promise<Army | null> {
    try {
      const data = await this.loadData();
      return data?.armies[faction] || null;
    } catch (error) {
      console.error("Error loading army:", error);
      return null;
    }
  },

  async saveCharacters(
    faction: ArmyFaction,
    characters: Character[],
  ): Promise<void> {
    try {
      const data = await this.loadData();
      if (data) {
        data.characters[faction] = characters;
        await this.saveData(data);
      }
    } catch (error) {
      console.error("Error saving characters:", error);
    }
  },

  async loadCharacters(faction: ArmyFaction): Promise<Character[]> {
    try {
      const data = await this.loadData();
      return (data?.characters[faction] || []).map(normalizeCharacter);
    } catch (error) {
      console.error("Error loading characters:", error);
      return [];
    }
  },
};
