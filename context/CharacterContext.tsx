import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import 'react-native-get-random-values';
import {v4 as uuidv4} from 'uuid';
import {Character} from '../types/army';
import {createDemoSeed} from '../utils/devSeed';
import {storage} from '../utils/storage';
import {useArmy} from './ArmyContext';

type CharacterStatKey = 'wounds' | 'might' | 'will' | 'fate';

type CharactersByFaction = {
  good: Character[];
  evil: Character[];
};

interface CharacterContextType {
  characters: Character[];
  isLoading: boolean;

  addCharacter: (
    name: string,
    wounds?: number,
    might?: number,
    will?: number,
    fate?: number,
  ) => void;
  deleteCharacter: (id: string) => void;
  updateCharacterStat: (
    id: string,
    stat: CharacterStatKey,
    value: number,
  ) => void;
  incrementCharacterStat: (
    id: string,
    stat: CharacterStatKey,
    amount?: number,
  ) => void;
  decrementCharacterStat: (
    id: string,
    stat: CharacterStatKey,
    amount?: number,
  ) => void;
  reorderCharacters: (oldIndex: number, newIndex: number) => void;
  /** __DEV__ only — replaces both factions with demo heroes. */
  seedDemoCharacters: () => void;
}

const CharacterContext = createContext<CharacterContextType | undefined>(
  undefined,
);

const emptyByFaction = (): CharactersByFaction => ({
  good: [],
  evil: [],
});

export const CharacterProvider: React.FC<{
  children: React.ReactNode;
  seedDemo?: boolean;
}> = ({children, seedDemo = false}) => {
  const {activeFaction, isLoading: armyLoading} = useArmy();
  const [byFaction, setByFaction] =
    useState<CharactersByFaction>(emptyByFaction);
  const [isLoading, setIsLoading] = useState(true);
  const hydrated = useRef(false);

  // Load both factions once — never reload on tab switch.
  useEffect(() => {
    if (armyLoading) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        if (__DEV__ && seedDemo) {
          const demo = createDemoSeed();
          if (!cancelled) {
            setByFaction({
              good: demo.characters.good,
              evil: demo.characters.evil,
            });
            hydrated.current = true;
          }
          return;
        }
        const [good, evil] = await Promise.all([
          storage.loadCharacters('good'),
          storage.loadCharacters('evil'),
        ]);
        if (!cancelled) {
          setByFaction({good, evil});
          hydrated.current = true;
        }
      } catch (error) {
        console.error('Error loading characters:', error);
        if (!cancelled) {
          setByFaction(emptyByFaction());
          hydrated.current = true;
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [armyLoading, seedDemo]);

  // Persist both lists when either changes (after hydration).
  useEffect(() => {
    if (!hydrated.current || isLoading || armyLoading) {
      return;
    }
    storage.saveCharacters('good', byFaction.good);
    storage.saveCharacters('evil', byFaction.evil);
  }, [byFaction, isLoading, armyLoading]);

  const updateActiveList = useCallback(
    (updater: (list: Character[]) => Character[]) => {
      setByFaction(prev => ({
        ...prev,
        [activeFaction]: updater(prev[activeFaction]),
      }));
    },
    [activeFaction],
  );

  const addCharacter = useCallback(
    (
      name: string,
      wounds?: number,
      might?: number,
      will?: number,
      fate?: number,
    ) => {
      const w = wounds ?? 0;
      const m = might ?? 0;
      const wi = will ?? 0;
      const f = fate ?? 0;
      const newCharacter: Character = {
        id: uuidv4(),
        name,
        wounds: w,
        might: m,
        will: wi,
        fate: f,
        maxWounds: w,
        maxMight: m,
        maxWill: wi,
        maxFate: f,
      };
      updateActiveList(list => [...list, newCharacter]);
    },
    [updateActiveList],
  );

  const deleteCharacter = useCallback(
    (id: string) => {
      updateActiveList(list => list.filter(char => char.id !== id));
    },
    [updateActiveList],
  );

  const updateCharacterStat = useCallback(
    (id: string, stat: CharacterStatKey, value: number) => {
      updateActiveList(list =>
        list.map(char =>
          char.id === id ? {...char, [stat]: Math.max(0, value)} : char,
        ),
      );
    },
    [updateActiveList],
  );

  const incrementCharacterStat = useCallback(
    (id: string, stat: CharacterStatKey, amount = 1) => {
      updateActiveList(list =>
        list.map(char =>
          char.id === id ? {...char, [stat]: char[stat] + amount} : char,
        ),
      );
    },
    [updateActiveList],
  );

  const decrementCharacterStat = useCallback(
    (id: string, stat: CharacterStatKey, amount = 1) => {
      updateActiveList(list =>
        list.map(char =>
          char.id === id
            ? {...char, [stat]: Math.max(0, char[stat] - amount)}
            : char,
        ),
      );
    },
    [updateActiveList],
  );

  const reorderCharacters = useCallback(
    (oldIndex: number, newIndex: number) => {
      updateActiveList(list => {
        const next = [...list];
        const [movedItem] = next.splice(oldIndex, 1);
        next.splice(newIndex, 0, movedItem);
        return next;
      });
    },
    [updateActiveList],
  );

  const seedDemoCharacters = useCallback(() => {
    if (!__DEV__) {
      return;
    }
    const demo = createDemoSeed();
    setByFaction({
      good: demo.characters.good,
      evil: demo.characters.evil,
    });
  }, []);

  const characters = byFaction[activeFaction];

  const value = useMemo<CharacterContextType>(
    () => ({
      characters,
      isLoading,
      addCharacter,
      deleteCharacter,
      updateCharacterStat,
      incrementCharacterStat,
      decrementCharacterStat,
      reorderCharacters,
      seedDemoCharacters,
    }),
    [
      characters,
      isLoading,
      addCharacter,
      deleteCharacter,
      updateCharacterStat,
      incrementCharacterStat,
      decrementCharacterStat,
      reorderCharacters,
      seedDemoCharacters,
    ],
  );

  return (
    <CharacterContext.Provider value={value}>
      {children}
    </CharacterContext.Provider>
  );
};

export const useCharacters = () => {
  const context = useContext(CharacterContext);
  if (!context) {
    throw new Error('useCharacters must be used within a CharacterProvider');
  }
  return context;
};
