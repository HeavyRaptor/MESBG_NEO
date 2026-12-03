import {AppData, Character} from '../types/army';

type SeedHero = Omit<Character, 'id'> & {id: string};

const goodHeroes: SeedHero[] = [
  {
    id: 'demo-good-aragorn',
    name: 'Aragorn (Strider)',
    wounds: 3,
    might: 3,
    will: 3,
    fate: 3,
  },
  {
    id: 'demo-good-gimli',
    name: 'Gimli, Son of Gloin',
    wounds: 2,
    might: 3,
    will: 2,
    fate: 3,
  },
  {
    id: 'demo-good-legolas',
    name: 'Legolas Greenleaf',
    wounds: 2,
    might: 3,
    will: 2,
    fate: 3,
  },
  {
    id: 'demo-good-frodo',
    name: 'Frodo Baggins',
    wounds: 2,
    might: 2,
    will: 3,
    fate: 3,
  },
  {
    id: 'demo-good-gandalf',
    name: 'Gandalf the Grey',
    wounds: 3,
    might: 3,
    will: 6,
    fate: 3,
  },
  {
    id: 'demo-good-boromir',
    name: 'Boromir of Gondor',
    wounds: 3,
    might: 6,
    will: 1,
    fate: 0,
  },
];

const evilHeroes: SeedHero[] = [
  {
    id: 'demo-evil-lurtz',
    name: 'Lurtz, Uruk-hai Scout Captain',
    wounds: 3,
    might: 3,
    will: 3,
    fate: 1,
  },
  {
    id: 'demo-evil-gorbag',
    name: 'Gorbag, Orc Captain',
    wounds: 2,
    might: 3,
    will: 2,
    fate: 1,
  },
  {
    id: 'demo-evil-shagrat',
    name: 'Shagrat, Captain of Cirith Ungol',
    wounds: 3,
    might: 3,
    will: 3,
    fate: 3,
  },
  {
    id: 'demo-evil-witchking',
    name: 'The Witch-King of Angmar',
    wounds: 1,
    might: 1,
    will: 10,
    fate: 1,
  },
  {
    id: 'demo-evil-saruman',
    name: 'Saruman',
    wounds: 3,
    might: 3,
    will: 6,
    fate: 3,
  },
  {
    id: 'demo-evil-gothmog',
    name: 'Gothmog, Lieutenant of Sauron',
    wounds: 3,
    might: 3,
    will: 3,
    fate: 1,
  },
];

function withInitialMax(h: SeedHero): Character {
  return {
    ...h,
    maxWounds: h.maxWounds ?? h.wounds,
    maxMight: h.maxMight ?? h.might,
    maxWill: h.maxWill ?? h.will,
    maxFate: h.maxFate ?? h.fate,
  };
}

/** Demo armies + heroes for local/simulator testing. DEV only. */
export function createDemoSeed(): AppData {
  return {
    armies: {
      good: {
        id: 'good',
        faction: 'good',
        totalSize: 15,
        unitsLost: 9,
        warsLost: 0,
      },
      evil: {
        id: 'evil',
        faction: 'evil',
        totalSize: 20,
        unitsLost: 4,
        warsLost: 0,
      },
    },
    characters: {
      good: goodHeroes.map(withInitialMax),
      evil: evilHeroes.map(withInitialMax),
    },
  };
}
