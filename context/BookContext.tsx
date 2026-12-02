import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform} from 'react-native';
import bookCatalogJson from '../assets/books/bookCatalog.json';
import {EpubOpenRequest} from '../components/Books/EpubReaderScreen';
import {
  BookCatalogEntry,
  CharacterBookCache,
  CharacterBookCacheEntry,
  CharacterBookRef,
  ImportedBooks,
  RejectedBookPage,
} from '../types/books';
import {bookDocuments} from '../utils/bookDocuments';
import {
  ARMY_GUIDE_IDS,
  clearBookPageTextCache,
  lookupCharacterInArmyGuides,
  lookupInStaticIndex,
} from '../utils/characterBookLookup';
import {indexEpub, pathForPage} from '../utils/epubIndex';

const OFFICIAL_CATALOG = bookCatalogJson as BookCatalogEntry[];
const OFFICIAL_IDS = new Set(OFFICIAL_CATALOG.map(b => b.id));

const OTHER_BOOKS_KEY = '@mesbg/otherBooks/v1';
// Bump when lookup sources/scorer/cache shape change so stale hits clear.
/** Bump when lookup strategy changes or stale misses must clear. */
const CHAR_BOOK_CACHE_KEY = '@mesbg/characterBookCache/v14';

/** Native PDF viewer emits this after a confirmed reject. */
export const BOOK_MATCH_REJECTED_EVENT = 'mesbgBookMatchRejected';

export type OtherBookMeta = {
  id: string;
  title: string;
};

interface BookContextType {
  officialCatalog: BookCatalogEntry[];
  otherBooks: BookCatalogEntry[];
  imported: ImportedBooks;
  isLoading: boolean;
  refreshImported: () => Promise<void>;
  importBook: (bookId: string) => Promise<void>;
  addOtherBook: () => Promise<void>;
  removeBook: (bookId: string) => Promise<void>;
  /** True only when a cached profile location exists and its book is imported. */
  canOpenCharacter: (name: string) => boolean;
  getCachedRef: (name: string) => CharacterBookRef | null | undefined;
  /** Background lookup; caches hit or miss. Safe to fire-and-forget. */
  ensureCharacterBookLookup: (name: string) => Promise<CharacterBookRef | null>;
  /**
   * Reject the current match page, re-lookup excluding it, update card i.
   * Returns the replacement hit (or null).
   */
  rejectCharacterBookMatch: (
    name: string,
    bookId: string,
    page: number,
  ) => Promise<CharacterBookRef | null>;
  openCharacterBook: (name: string) => Promise<void>;
  isBookImported: (bookId: string) => boolean;
  /** True while any character→book profile lookup is in flight. */
  isMatchingProfiles: boolean;
  epubViewer: EpubOpenRequest | null;
  closeEpubViewer: () => void;
}

const BookContext = createContext<BookContextType | undefined>(undefined);

function titleFromDisplayName(name?: string): string {
  if (!name) {
    return 'Untitled book';
  }
  return name.replace(/\.(pdf|epub)$/i, '').trim() || 'Untitled book';
}

function armyGuidesFingerprint(imported: ImportedBooks): string {
  return ARMY_GUIDE_IDS.map(id => `${id}=${imported[id] ?? ''}`).join('|');
}

function emptyEntry(
  rejectedPages: RejectedBookPage[] = [],
): CharacterBookCacheEntry {
  return {hit: null, rejectedPages};
}

function entryHit(entry: CharacterBookCacheEntry | undefined): CharacterBookRef | null | undefined {
  if (entry === undefined) {
    return undefined;
  }
  return entry.hit;
}

export const BookProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [imported, setImported] = useState<ImportedBooks>({});
  const [otherMeta, setOtherMeta] = useState<OtherBookMeta[]>([]);
  const [charCache, setCharCache] = useState<CharacterBookCache>({});
  const [cacheFp, setCacheFp] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [epubViewer, setEpubViewer] = useState<EpubOpenRequest | null>(null);
  const [matchingCount, setMatchingCount] = useState(0);
  const inflight = useRef<Record<string, Promise<CharacterBookRef | null>>>({});
  const charCacheRef = useRef(charCache);
  charCacheRef.current = charCache;

  const beginMatching = useCallback(() => {
    setMatchingCount(n => n + 1);
  }, []);
  const endMatching = useCallback(() => {
    setMatchingCount(n => Math.max(0, n - 1));
  }, []);

  const persistOtherMeta = useCallback(async (next: OtherBookMeta[]) => {
    setOtherMeta(next);
    await AsyncStorage.setItem(OTHER_BOOKS_KEY, JSON.stringify(next));
  }, []);

  const persistCharCache = useCallback(
    async (next: CharacterBookCache, fp: string) => {
      setCharCache(next);
      setCacheFp(fp);
      await AsyncStorage.setItem(
        CHAR_BOOK_CACHE_KEY,
        JSON.stringify({fingerprint: fp, entries: next}),
      );
    },
    [],
  );

  const refreshImported = useCallback(async () => {
    try {
      const next = await bookDocuments.listStored();
      setImported(next ?? {});
    } catch (e) {
      console.error('Failed to list imported books', e);
      setImported({});
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const rawOther = await AsyncStorage.getItem(OTHER_BOOKS_KEY);
        if (rawOther) {
          const parsed = JSON.parse(rawOther) as OtherBookMeta[];
          if (Array.isArray(parsed)) {
            setOtherMeta(parsed);
          }
        }
      } catch (e) {
        console.warn('Failed to load other books meta', e);
      }
      try {
        const rawCache = await AsyncStorage.getItem(CHAR_BOOK_CACHE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as {
            fingerprint?: string;
            entries?: CharacterBookCache;
          };
          if (parsed?.entries && typeof parsed.entries === 'object') {
            setCharCache(parsed.entries);
            setCacheFp(parsed.fingerprint ?? '');
          }
        }
      } catch (e) {
        console.warn('Failed to load character book cache', e);
      }
      await refreshImported();
    })();
  }, [refreshImported]);

  // When army-guide files change, drop stale character→page cache.
  useEffect(() => {
    if (isLoading) {
      return;
    }
    const fp = armyGuidesFingerprint(imported);
    if (cacheFp && cacheFp !== fp) {
      clearBookPageTextCache();
      persistCharCache({}, fp).catch(() => undefined);
    } else if (!cacheFp) {
      setCacheFp(fp);
    }
  }, [imported, isLoading, cacheFp, persistCharCache]);

  // Drop Other meta for missing files; adopt unknown imported ids under Other.
  useEffect(() => {
    if (isLoading) {
      return;
    }
    const importedIds = Object.keys(imported);
    const present = otherMeta.filter(m => Boolean(imported[m.id]));
    const known = new Set(present.map(m => m.id));
    const orphans: OtherBookMeta[] = [];
    for (const id of importedIds) {
      if (OFFICIAL_IDS.has(id) || known.has(id)) {
        continue;
      }
      const path = imported[id];
      const leaf = path.split('/').pop() ?? id;
      orphans.push({id, title: titleFromDisplayName(leaf)});
    }
    const next = [...present, ...orphans];
    const same =
      next.length === otherMeta.length &&
      next.every(
        (m, i) => m.id === otherMeta[i]?.id && m.title === otherMeta[i]?.title,
      );
    if (!same) {
      persistOtherMeta(next).catch(() => undefined);
    }
  }, [imported, isLoading, otherMeta, persistOtherMeta]);

  const otherBooks: BookCatalogEntry[] = useMemo(
    () =>
      otherMeta.map(m => ({
        id: m.id,
        title: m.title,
        section: 'other' as const,
        formats: ['epub', 'pdf'],
        custom: true,
      })),
    [otherMeta],
  );

  const importBook = useCallback(
    async (bookId: string) => {
      clearBookPageTextCache(bookId);
      await bookDocuments.pickAndStore(bookId);
      await refreshImported();
    },
    [refreshImported],
  );

  const addOtherBook = useCallback(async () => {
    const id = `other-${Date.now()}`;
    const result = await bookDocuments.pickAndStore(id);
    const title = titleFromDisplayName(result.displayName);
    await persistOtherMeta([...otherMeta, {id, title}]);
    await refreshImported();
  }, [otherMeta, persistOtherMeta, refreshImported]);

  const removeBook = useCallback(
    async (bookId: string) => {
      clearBookPageTextCache(bookId);
      await bookDocuments.removeStored(bookId);
      if (!OFFICIAL_IDS.has(bookId)) {
        await persistOtherMeta(otherMeta.filter(m => m.id !== bookId));
      }
      await refreshImported();
    },
    [otherMeta, persistOtherMeta, refreshImported],
  );

  const isBookImported = useCallback(
    (bookId: string) => Boolean(imported[bookId]),
    [imported],
  );

  const getCachedRef = useCallback(
    (name: string) => entryHit(charCache[name]),
    [charCache],
  );

  const canOpenCharacter = useCallback(
    (name: string) => {
      const hit = charCache[name]?.hit;
      return Boolean(hit && imported[hit.bookId]);
    },
    [charCache, imported],
  );

  const ensureCharacterBookLookup = useCallback(
    async (name: string): Promise<CharacterBookRef | null> => {
      const trimmed = name.trim();
      if (!trimmed) {
        return null;
      }
      const existing = charCache[trimmed];
      if (existing) {
        const cached = existing.hit;
        if (cached && !imported[cached.bookId]) {
          // fall through — book removed
        } else {
          const indexed = lookupInStaticIndex(trimmed, imported, otherMeta);
          const rejected = existing.rejectedPages ?? [];
          const indexedOk =
            indexed &&
            !rejected.some(
              r => r.bookId === indexed.bookId && r.page === indexed.page,
            );
          if (indexedOk && indexed) {
            if (
              !cached ||
              cached.page !== indexed.page ||
              cached.bookId !== indexed.bookId
            ) {
              const ref: CharacterBookRef = {
                bookId: indexed.bookId,
                page: indexed.page,
                format: indexed.format,
                score: indexed.score,
              };
              const fp = armyGuidesFingerprint(imported);
              const next = {
                ...charCache,
                [trimmed]: {hit: ref, rejectedPages: rejected},
              };
              await persistCharCache(next, fp);
              return ref;
            }
            return cached;
          }
          if (cached) {
            return cached;
          }
          // Miss already cached (with possible rejects) — don't thrash.
          return null;
        }
      }
      if (inflight.current[trimmed]) {
        return inflight.current[trimmed];
      }

      const hasAnyGuide =
        ARMY_GUIDE_IDS.some(id => imported[id]) ||
        otherMeta.some(m => Boolean(imported[m.id]));
      if (!hasAnyGuide) {
        const fp = armyGuidesFingerprint(imported);
        const next = {
          ...charCache,
          [trimmed]: emptyEntry(existing?.rejectedPages),
        };
        await persistCharCache(next, fp);
        return null;
      }

      const rejectedPages = existing?.rejectedPages ?? [];
      beginMatching();
      const job = (async () => {
        try {
          const hit = await lookupCharacterInArmyGuides(
            trimmed,
            imported,
            otherMeta,
            rejectedPages,
          );
          const ref: CharacterBookRef | null = hit
            ? {
                bookId: hit.bookId,
                page: hit.page,
                format: hit.format,
                score: hit.score,
              }
            : null;
          const fp = armyGuidesFingerprint(imported);
          const next = {
            ...charCacheRef.current,
            [trimmed]: {hit: ref, rejectedPages},
          };
          await persistCharCache(next, fp);
          return ref;
        } catch (e) {
          console.warn('Character book lookup failed', trimmed, e);
          return null;
        } finally {
          delete inflight.current[trimmed];
          endMatching();
        }
      })();

      inflight.current[trimmed] = job;
      return job;
    },
    [
      beginMatching,
      charCache,
      endMatching,
      imported,
      otherMeta,
      persistCharCache,
    ],
  );

  const rejectCharacterBookMatch = useCallback(
    async (
      name: string,
      bookId: string,
      page: number,
    ): Promise<CharacterBookRef | null> => {
      const trimmed = name.trim();
      if (!trimmed) {
        return null;
      }
      const prev = charCacheRef.current[trimmed];
      const rejectedPages: RejectedBookPage[] = [
        ...(prev?.rejectedPages ?? []),
      ];
      if (!rejectedPages.some(r => r.bookId === bookId && r.page === page)) {
        rejectedPages.push({bookId, page});
      }

      beginMatching();
      try {
        const hit = await lookupCharacterInArmyGuides(
          trimmed,
          imported,
          otherMeta,
          rejectedPages,
        );
        const ref: CharacterBookRef | null = hit
          ? {
              bookId: hit.bookId,
              page: hit.page,
              format: hit.format,
              score: hit.score,
            }
          : null;
        const fp = armyGuidesFingerprint(imported);
        const next = {
          ...charCacheRef.current,
          [trimmed]: {hit: ref, rejectedPages},
        };
        await persistCharCache(next, fp);
        return ref;
      } finally {
        endMatching();
      }
    },
    [
      beginMatching,
      endMatching,
      imported,
      otherMeta,
      persistCharCache,
    ],
  );

  // Native PDF viewer → JS reject confirmation
  useEffect(() => {
    const handler = (payload: {
      characterName?: string;
      bookId?: string;
      page?: number;
    }) => {
      const n = payload?.characterName?.trim();
      const b = payload?.bookId;
      const p = payload?.page;
      if (!n || !b || typeof p !== 'number') {
        return;
      }
      rejectCharacterBookMatch(n, b, p).catch(err =>
        console.warn('Reject match from PDF failed', err),
      );
    };
    const sub = DeviceEventEmitter.addListener(
      BOOK_MATCH_REJECTED_EVENT,
      handler,
    );
    // Also listen via native module emitter when available
    let nativeSub: {remove: () => void} | undefined;
    try {
      if (Platform.OS === 'android' && NativeModules.BookDocuments) {
        const emitter = new NativeEventEmitter(NativeModules.BookDocuments);
        nativeSub = emitter.addListener(BOOK_MATCH_REJECTED_EVENT, handler);
      }
    } catch {
      /* DeviceEventEmitter is enough when native emits via RCTDeviceEventEmitter */
    }
    return () => {
      sub.remove();
      nativeSub?.remove();
    };
  }, [rejectCharacterBookMatch]);

  const closeEpubViewer = useCallback(() => setEpubViewer(null), []);

  const openCharacterBook = useCallback(
    async (name: string) => {
      let ref = charCache[name]?.hit;
      if (ref === undefined) {
        ref = await ensureCharacterBookLookup(name);
      }
      if (!ref) {
        throw new Error('No book profile for this character');
      }
      if (!imported[ref.bookId]) {
        throw new Error('Book not imported');
      }
      const path = imported[ref.bookId];
      const entry =
        OFFICIAL_CATALOG.find(b => b.id === ref!.bookId) ??
        otherBooks.find(b => b.id === ref!.bookId);
      const title = entry?.title ?? ref.bookId;

      if (path.toLowerCase().endsWith('.epub')) {
        const index = await indexEpub(ref.bookId, [name]);
        if (!index) {
          throw new Error('Could not open EPUB');
        }
        const page = ref.page;
        if (!pathForPage(index, page)) {
          throw new Error('EPUB page not found');
        }
        setEpubViewer({
          spine: index.spine,
          page,
          title,
          characterName: name,
          bookId: ref.bookId,
        });
        return;
      }
      if (path.toLowerCase().endsWith('.pdf')) {
        await bookDocuments.openStored(ref.bookId, ref.page, {
          characterName: name,
          bookId: ref.bookId,
        });
        return;
      }
      throw new Error('Unsupported book format');
    },
    [charCache, ensureCharacterBookLookup, imported, otherBooks],
  );

  const isMatchingProfiles = matchingCount > 0;

  const value = useMemo(
    () => ({
      officialCatalog: OFFICIAL_CATALOG,
      otherBooks,
      imported,
      isLoading,
      refreshImported,
      importBook,
      addOtherBook,
      removeBook,
      canOpenCharacter,
      getCachedRef,
      ensureCharacterBookLookup,
      rejectCharacterBookMatch,
      openCharacterBook,
      isBookImported,
      isMatchingProfiles,
      epubViewer,
      closeEpubViewer,
    }),
    [
      otherBooks,
      imported,
      isLoading,
      refreshImported,
      importBook,
      addOtherBook,
      removeBook,
      canOpenCharacter,
      getCachedRef,
      ensureCharacterBookLookup,
      rejectCharacterBookMatch,
      openCharacterBook,
      isBookImported,
      isMatchingProfiles,
      epubViewer,
      closeEpubViewer,
    ],
  );

  return <BookContext.Provider value={value}>{children}</BookContext.Provider>;
};

export const useBooks = () => {
  const ctx = useContext(BookContext);
  if (!ctx) {
    throw new Error('useBooks must be used within a BookProvider');
  }
  return ctx;
};
