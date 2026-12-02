import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {Army, ArmyFaction} from '../types/army';
import {defaultAppData} from '../utils/defaultData';
import {createDemoSeed} from '../utils/devSeed';
import {storage} from '../utils/storage';

interface ArmyContextType {
  activeFaction: ArmyFaction;
  armies: {
    good: Army;
    evil: Army;
  };
  isLoading: boolean;

  switchFaction: (faction: ArmyFaction) => void;
  updateArmySize: (faction: ArmyFaction, size: number) => void;
  recordUnitLoss: (faction: ArmyFaction, count: number) => void;
  /** __DEV__ only — loads demo army sizes for both factions. */
  seedDemoArmies: () => void;

  // Utility functions
  getBreakingPoint: (faction: ArmyFaction) => number; // 50%
  getDefeatedPoint: (faction: ArmyFaction) => number; // 25%
  getArmyStatus: (faction: ArmyFaction) => 'normal' | 'broken' | 'defeated';
}

const ArmyContext = createContext<ArmyContextType | undefined>(undefined);

export const ArmyProvider: React.FC<{
  children: React.ReactNode;
  seedDemo?: boolean;
}> = ({children, seedDemo = false}) => {
  const [activeFaction, setActiveFaction] = useState<ArmyFaction>('good');
  const [armies, setArmies] = useState<{good: Army; evil: Army}>(
    defaultAppData.armies,
  );
  const [isLoading, setIsLoading] = useState(true);

  // Load data from storage on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        if (__DEV__ && seedDemo) {
          const demo = createDemoSeed();
          setArmies(demo.armies);
          await storage.saveData(demo);
          return;
        }
        const data = await storage.loadData();
        if (data) {
          setArmies(data.armies);
        } else {
          await storage.saveData(defaultAppData);
        }
      } catch (error) {
        console.error('Error initializing armies:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [seedDemo]);

  // Persist army fields only — character lists are owned by CharacterContext.
  useEffect(() => {
    if (isLoading) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const data = await storage.loadData();
        if (cancelled) {
          return;
        }
        await storage.saveData({
          ...data,
          armies,
        });
      } catch (error) {
        console.error("Error saving armies:", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [armies, isLoading]);

  const switchFaction = useCallback((faction: ArmyFaction) => {
    setActiveFaction(faction);
  }, []);

  const updateArmySize = useCallback((faction: ArmyFaction, size: number) => {
    setArmies((prev) => ({
      ...prev,
      [faction]: {
        ...prev[faction],
        totalSize: Math.max(0, size),
        unitsLost: Math.min(prev[faction].unitsLost, Math.max(0, size)),
      },
    }));
  }, []);

  const recordUnitLoss = useCallback((faction: ArmyFaction, count: number) => {
    setArmies((prev) => {
      const army = prev[faction];
      const maxLosses = army.totalSize;
      const newLosses = Math.max(
        0,
        Math.min(maxLosses, army.unitsLost + count),
      );

      return {
        ...prev,
        [faction]: {
          ...army,
          unitsLost: newLosses,
        },
      };
    });
  }, []);

  const getBreakingPoint = useCallback(
    (faction: ArmyFaction) => {
      return Math.floor(armies[faction].totalSize * 0.5);
    },
    [armies],
  );

  const getDefeatedPoint = useCallback(
    (faction: ArmyFaction) => {
      return Math.floor(armies[faction].totalSize * 0.25);
    },
    [armies],
  );

  const getArmyStatus = useCallback(
    (faction: ArmyFaction) => {
      const army = armies[faction];
      const defeatedPoint = getDefeatedPoint(faction);
      const breakingPoint = getBreakingPoint(faction);

      if (army.totalSize - army.unitsLost <= defeatedPoint) {
        return 'defeated';
      }
      if (army.totalSize - army.unitsLost <= breakingPoint) {
        return 'broken';
      }
      return 'normal';
    },
    [armies, getBreakingPoint, getDefeatedPoint],
  );

  const seedDemoArmies = useCallback(() => {
    if (!__DEV__) {
      return;
    }
    setArmies(createDemoSeed().armies);
  }, []);

  const value: ArmyContextType = {
    activeFaction,
    armies,
    isLoading,
    switchFaction,
    updateArmySize,
    recordUnitLoss,
    seedDemoArmies,
    getBreakingPoint,
    getDefeatedPoint,
    getArmyStatus,
  };

  return <ArmyContext.Provider value={value}>{children}</ArmyContext.Provider>;
};

export const useArmy = () => {
  const context = useContext(ArmyContext);
  if (!context) {
    throw new Error("useArmy must be used within an ArmyProvider");
  }
  return context;
};
