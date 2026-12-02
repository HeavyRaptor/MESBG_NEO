import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import "react-native-get-random-values";
import { v4 as uuidv4 } from "uuid";
import { Character } from "../types/army";
import { storage } from "../utils/storage";
import { useArmy } from "./ArmyContext";

interface CharacterContextType {
  characters: Character[];
  isLoading: boolean;

  addCharacter: (
    name: string,
    wounds?: number,
    might?: number,
    will?: number,
    faith?: number,
  ) => void;
  deleteCharacter: (id: string) => void;
  updateCharacterStat: (
    id: string,
    stat: "wounds" | "might" | "will" | "faith",
    value: number,
  ) => void;
  incrementCharacterStat: (
    id: string,
    stat: "wounds" | "might" | "will" | "faith",
    amount?: number,
  ) => void;
  decrementCharacterStat: (
    id: string,
    stat: "wounds" | "might" | "will" | "faith",
    amount?: number,
  ) => void;
  reorderCharacters: (oldIndex: number, newIndex: number) => void;
}

const CharacterContext = createContext<CharacterContextType | undefined>(
  undefined,
);

export const CharacterProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { activeFaction, isLoading: armyLoading } = useArmy();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load characters when faction changes or on mount
  useEffect(() => {
    const loadCharacters = async () => {
      try {
        const chars = await storage.loadCharacters(activeFaction);
        setCharacters(chars);
      } catch (error) {
        console.error("Error loading characters:", error);
        setCharacters([]);
      } finally {
        setIsLoading(false);
      }
    };

    if (!armyLoading) {
      loadCharacters();
    }
  }, [activeFaction, armyLoading]);

  // Save characters to storage whenever they change
  useEffect(() => {
    if (!isLoading && !armyLoading) {
      storage.saveCharacters(activeFaction, characters);
    }
  }, [characters, isLoading, armyLoading, activeFaction]);

  const addCharacter = useCallback(
    (
      name: string,
      wounds?: number,
      might?: number,
      will?: number,
      faith?: number,
    ) => {
      const newCharacter: Character = {
        id: uuidv4(),
        name,
        wounds: wounds ?? 0,
        might: might ?? 0,
        will: will ?? 0,
        faith: faith ?? 0,
      };
      setCharacters((prev) => [...prev, newCharacter]);
    },
    [],
  );

  const deleteCharacter = useCallback((id: string) => {
    setCharacters((prev) => prev.filter((char) => char.id !== id));
  }, []);

  const updateCharacterStat = useCallback(
    (
      id: string,
      stat: "wounds" | "might" | "will" | "faith",
      value: number,
    ) => {
      setCharacters((prev) =>
        prev.map((char) =>
          char.id === id ? { ...char, [stat]: Math.max(0, value) } : char,
        ),
      );
    },
    [],
  );

  const incrementCharacterStat = useCallback(
    (id: string, stat: "wounds" | "might" | "will" | "faith", amount = 1) => {
      setCharacters((prev) =>
        prev.map((char) =>
          char.id === id ? { ...char, [stat]: char[stat] + amount } : char,
        ),
      );
    },
    [],
  );

  const decrementCharacterStat = useCallback(
    (id: string, stat: "wounds" | "might" | "will" | "faith", amount = 1) => {
      setCharacters((prev) =>
        prev.map((char) =>
          char.id === id
            ? { ...char, [stat]: Math.max(0, char[stat] - amount) }
            : char,
        ),
      );
    },
    [],
  );

  const reorderCharacters = useCallback(
    (oldIndex: number, newIndex: number) => {
      setCharacters((prev) => {
        const newList = [...prev];
        const [movedItem] = newList.splice(oldIndex, 1);
        newList.splice(newIndex, 0, movedItem);
        return newList;
      });
    },
    [],
  );

  const value: CharacterContextType = {
    characters,
    isLoading,
    addCharacter,
    deleteCharacter,
    updateCharacterStat,
    incrementCharacterStat,
    decrementCharacterStat,
    reorderCharacters,
  };

  return (
    <CharacterContext.Provider value={value}>
      {children}
    </CharacterContext.Provider>
  );
};

export const useCharacters = () => {
  const context = useContext(CharacterContext);
  if (!context) {
    throw new Error("useCharacters must be used within a CharacterProvider");
  }
  return context;
};
