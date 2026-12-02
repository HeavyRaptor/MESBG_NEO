import type {MesbgProfile, MesbgProfileCatalog} from '../types/mesbgProfile';

// Metro resolves JSON requires; keep a single load site for the catalog.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const catalog = require('../assets/mesbg_profiles.json') as MesbgProfileCatalog;

export function getMesbgProfileCatalog(): MesbgProfileCatalog {
  return catalog;
}

export function getMesbgProfiles(): MesbgProfile[] {
  return catalog.profiles ?? [];
}

/** Profiles suitable for the W/M/W/F tracker Add Character search. */
export function getTrackableMesbgProfiles(): MesbgProfile[] {
  return getMesbgProfiles().filter(p => p.trackable);
}

export function findMesbgProfileByName(name: string): MesbgProfile | undefined {
  return getMesbgProfiles().find(p => p.name === name);
}
