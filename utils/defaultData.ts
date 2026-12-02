import { AppData, Army } from "../types/army";

const createDefaultArmy = (faction: "good" | "evil"): Army => ({
  id: faction,
  faction,
  totalSize: 0,
  unitsLost: 0,
  warsLost: 0,
});

export const defaultAppData: AppData = {
  armies: {
    good: createDefaultArmy("good"),
    evil: createDefaultArmy("evil"),
  },
  characters: {
    good: [],
    evil: [],
  },
};
