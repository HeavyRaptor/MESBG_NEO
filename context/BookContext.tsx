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
import {AppState, DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform} from 'react-native';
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
  MIN_PROFILE_SCORE,
} from '../utils/characterBookLookup';
import {indexEpub, pathForPage} from '../utils/epubIndex';
import {
  lookupRulebookEntry,
  lookupRulebookSection,
  RULEBOOK_ID,
  type RulebookEntryKind,
  type RulebookSectionId,
} from '../utils/rulebookLookup';

const OFFICIAL_CATALOG = bookCatalogJson as BookCatalogEntry[];
const OFFICIAL_IDS = new Set(OFFICIAL_CATALOG.map(b => b.id));

const OTHER_BOOKS_KEY = '@mesbg/otherBooks/v1';
// Bump when lookup sources/scorer/cache shape change so stale hits clear.
/** Bump when lookup strategy changes or stale misses must clear. */
const CHAR_BOOK_CACHE_KEY = '@mesbg/characterBookCache/v21';

/** Native PDF viewer emits this after a confirmed reject. */
export const BOOK_MATCH_REJECTED_EVENT = 'mesbgBookMatchRejected';
/** Native PDF viewer: user confirmed soft match as the real page. */
export const BOOK_MATCH_CONFIRMED_EVENT = 'mesbgBookMatchConfirmed';
/** Native PDF viewer: wipe cached page + rejects for this character. */
export const BOOK_MATCH_RESET_EVENT = 'mesbgBookMatchReset';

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
  /**
   * Lookup ran (or a book hint failed) and left no openable hit while guides
   * are still imported — card shows a red ! to retry the book picker.
   */
  hasBookLookupMiss: (name: string) => boolean;
  getCachedRef: (name: string) => CharacterBookRef | null | undefined;
  /** Background lookup; caches hit or miss. Safe to fire-and-forget. */
  ensureCharacterBookLookup: (name: string) => Promise<CharacterBookRef | null>;
  /**
   * Reject the current match page, re-lookup excluding it, update card i/?.
   * Returns the replacement hit (or null).
   */
  rejectCharacterBookMatch: (
    name: string,
    bookId: string,
    page: number,
  ) => Promise<CharacterBookRef | null>;
  /**
   * Pin the currently visible page as the confirmed match (confidence high).
   * Turns card `?` into `i` — no book-choice menu on later opens.
   */
  confirmCharacterBookMatch: (
    name: string,
    bookId: string,
    page: number,
  ) => Promise<CharacterBookRef>;
  /**
   * Clear confirmed/soft page and all rejects for this character, then re-lookup.
   */
  resetCharacterBookMatch: (name: string) => Promise<CharacterBookRef | null>;
  /**
   * Open cached (or looked-up) profile. Pass `overrideRef` to open a specific
   * hit without waiting on cache state (e.g. after reject).
   */
  openCharacterBook: (
    name: string,
    overrideRef?: CharacterBookRef | null,
  ) => Promise<void>;
  /**
   * Soft-match book pick: re-lookup in one army guide (or all if bookId null),
   * persist, and open the resulting page.
   */
  openCharacterBookWithBookHint: (
    name: string,
    bookId: string | null,
  ) => Promise<void>;
  /**
   * Live-locate a common rules-manual entry and open the imported rulebook
   * at that page (special rule / magical power / heroic action / wargear).
   */
  openRulebookEntry: (
    name: string,
    kind: RulebookEntryKind,
  ) => Promise<void>;
  /** Open the rules manual at a known section heading (e.g. universal heroics). */
  openRulebookSection: (sectionId: RulebookSectionId) => Promise<void>;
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

function locationToRef(hit: {
  bookId: string;
  page: number;
  format: CharacterBookRef['format'];
  score: number;
  confidence: NonNullable<CharacterBookRef['confidence']>;
}): CharacterBookRef {
  return {
    bookId: hit.bookId,
    page: hit.page,
    format: hit.format,
    score: hit.score,
    confidence: hit.confidence,
  };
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

  const hasBookLookupMiss = useCallback(
    (name: string) => {
      const entry = charCache[name];
      if (!entry || entry.hit) {
        return false;
      }
      const hasGuide =
        ARMY_GUIDE_IDS.some(id => imported[id]) ||
        otherMeta.some(m => Boolean(imported[m.id]));
      return hasGuide;
    },
    [charCache, imported, otherMeta],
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
        } else if (cached) {
          return cached;
        } else {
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
            {allowSoft: true},
          );
          // Don't clobber a user SET (high) that landed while we were scanning.
          const raced = charCacheRef.current[trimmed]?.hit;
          if (raced?.confidence === 'high') {
            return raced;
          }
          const ref: CharacterBookRef | null = hit
            ? locationToRef(hit)
            : null;
          const fp = armyGuidesFingerprint(imported);
          const next = {
            ...charCacheRef.current,
            [trimmed]: {
              hit: ref,
              rejectedPages:
                charCacheRef.current[trimmed]?.rejectedPages ?? rejectedPages,
            },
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
          {allowSoft: true},
        );
        const ref: CharacterBookRef | null = hit
          ? locationToRef(hit)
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

  const confirmCharacterBookMatch = useCallback(
    async (
      name: string,
      bookId: string,
      page: number,
    ): Promise<CharacterBookRef> => {
      const trimmed = name.trim();
      if (!trimmed) {
        throw new Error('No character name');
      }
      const prev = charCacheRef.current[trimmed];
      const path = imported[bookId];
      const format =
        path?.toLowerCase().endsWith('.epub')
          ? ('epub' as const)
          : path?.toLowerCase().endsWith('.pdf')
            ? ('pdf' as const)
            : prev?.hit?.format;
      // Visible page wins — not the original algo guess.
      // Raise score to MIN so confirmed soft matches behave like high hits.
      const ref: CharacterBookRef = {
        bookId,
        page,
        format,
        score: Math.max(prev?.hit?.score ?? 0, MIN_PROFILE_SCORE),
        confidence: 'high',
      };
      const fp = armyGuidesFingerprint(imported);
      const next = {
        ...charCacheRef.current,
        [trimmed]: {
          hit: ref,
          rejectedPages: prev?.rejectedPages ?? [],
        },
      };
      // Sync before await so concurrent lookups see the confirm immediately.
      charCacheRef.current = next;
      await persistCharCache(next, fp);
      return ref;
    },
    [imported, persistCharCache],
  );

  const resetCharacterBookMatch = useCallback(
    async (name: string): Promise<CharacterBookRef | null> => {
      const trimmed = name.trim();
      if (!trimmed) {
        return null;
      }
      const fp = armyGuidesFingerprint(imported);
      // Drop hit + rejects so ensure can re-run soft/high lookup.
      const next = {...charCacheRef.current};
      delete next[trimmed];
      await persistCharCache(next, fp);
      return ensureCharacterBookLookup(trimmed);
    },
    [ensureCharacterBookLookup, imported, persistCharCache],
  );

  const closeEpubViewer = useCallback(() => setEpubViewer(null), []);

  const openRulebookAtPage = useCallback(
    async (page: number, label: string, softMatch: boolean) => {
      const path = imported[RULEBOOK_ID];
      if (!path) {
        throw new Error('Rules manual not imported');
      }
      const entry = OFFICIAL_CATALOG.find(b => b.id === RULEBOOK_ID);
      const title = entry?.title ?? 'Rules Manual';
      if (path.toLowerCase().endsWith('.epub')) {
        const index = await indexEpub(RULEBOOK_ID, [label]);
        if (!index) {
          throw new Error('Could not open EPUB');
        }
        if (!pathForPage(index, page)) {
          throw new Error('EPUB page not found');
        }
        setEpubViewer({
          spine: index.spine,
          page,
          title,
          characterName: label,
          bookId: RULEBOOK_ID,
          softMatch,
        });
        return;
      }
      if (path.toLowerCase().endsWith('.pdf')) {
        await bookDocuments.openStored(RULEBOOK_ID, page, {
          characterName: label,
          bookId: RULEBOOK_ID,
          softMatch,
        });
        return;
      }
      throw new Error('Unsupported book format');
    },
    [imported],
  );

  const openRulebookEntry = useCallback(
    async (name: string, kind: RulebookEntryKind) => {
      const trimmed = name.trim();
      if (!trimmed) {
        throw new Error('No rule name');
      }
      if (!imported[RULEBOOK_ID]) {
        throw new Error('Rules manual not imported');
      }
      beginMatching();
      try {
        const hit = await lookupRulebookEntry(trimmed, imported, {
          kind,
          allowSoft: true,
        });
        if (!hit) {
          throw new Error('No rulebook page for this entry');
        }
        await openRulebookAtPage(
          hit.page,
          trimmed,
          hit.confidence === 'soft',
        );
      } finally {
        endMatching();
      }
    },
    [beginMatching, endMatching, imported, openRulebookAtPage],
  );

  const openRulebookSection = useCallback(
    async (sectionId: RulebookSectionId) => {
      if (!imported[RULEBOOK_ID]) {
        throw new Error('Rules manual not imported');
      }
      beginMatching();
      try {
        const hit = await lookupRulebookSection(sectionId, imported);
        if (!hit) {
          throw new Error('No rulebook page for this section');
        }
        await openRulebookAtPage(hit.page, sectionId, false);
      } finally {
        endMatching();
      }
    },
    [beginMatching, endMatching, imported, openRulebookAtPage],
  );

  const openCharacterBook = useCallback(
    async (name: string, overrideRef?: CharacterBookRef | null) => {
      let ref = overrideRef !== undefined ? overrideRef : charCache[name]?.hit;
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
      const softMatch = ref.confidence === 'soft';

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
          softMatch,
        });
        return;
      }
      if (path.toLowerCase().endsWith('.pdf')) {
        await bookDocuments.openStored(ref.bookId, ref.page, {
          characterName: name,
          bookId: ref.bookId,
          softMatch,
        });
        return;
      }
      throw new Error('Unsupported book format');
    },
    [charCache, ensureCharacterBookLookup, imported, otherBooks],
  );

  const openCharacterBookWithBookHint = useCallback(
    async (name: string, bookId: string | null) => {
      const trimmed = name.trim();
      if (!trimmed) {
        throw new Error('No character name');
      }
      const prev = charCacheRef.current[trimmed];
      const rejectedPages = prev?.rejectedPages ?? [];
      beginMatching();
      try {
        const hit = await lookupCharacterInArmyGuides(
          trimmed,
          imported,
          otherMeta,
          rejectedPages,
          {
            allowSoft: true,
            bookIds: bookId ? [bookId] : undefined,
          },
        );
        const ref: CharacterBookRef | null = hit
          ? locationToRef(hit)
          : null;
        const fp = armyGuidesFingerprint(imported);
        const next = {
          ...charCacheRef.current,
          [trimmed]: {hit: ref, rejectedPages},
        };
        await persistCharCache(next, fp);
        if (!ref) {
          throw new Error('No book profile for this character');
        }
        await openCharacterBook(trimmed, ref);
      } finally {
        endMatching();
      }
    },
    [
      beginMatching,
      endMatching,
      imported,
      openCharacterBook,
      otherMeta,
      persistCharCache,
    ],
  );


  // PDF viewer writes SET/Reject/Reset to a durable queue (events are flaky
  // while PdfViewerActivity is foreground). Drain on resume + mount.
  useEffect(() => {
    let busy = false;
    const drain = async () => {
      if (busy || Platform.OS !== 'android') {
        return;
      }
      busy = true;
      try {
        const actions = await bookDocuments.pollPendingMatchActions();
        for (const a of actions) {
          const n = a.characterName?.trim();
          if (!n) {
            continue;
          }
          if (a.action === 'confirm' && a.bookId && a.page > 0) {
            await confirmCharacterBookMatch(n, a.bookId, a.page);
          } else if (a.action === 'reject' && a.bookId && a.page > 0) {
            const next = await rejectCharacterBookMatch(n, a.bookId, a.page);
            if (next) {
              await openCharacterBook(n, next);
            }
          } else if (a.action === 'reset') {
            const next = await resetCharacterBookMatch(n);
            if (next) {
              await openCharacterBook(n, next);
            }
          }
        }
      } catch (err) {
        console.warn('Drain pending PDF match actions failed', err);
      } finally {
        busy = false;
      }
    };
    drain().catch(() => undefined);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        drain().catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, [
    confirmCharacterBookMatch,
    openCharacterBook,
    rejectCharacterBookMatch,
    resetCharacterBookMatch,
  ]);

  // Native PDF viewer → JS reject / confirm / reset.
  useEffect(() => {
    type MatchPayload = {
      characterName?: string;
      bookId?: string;
      page?: number;
    };

    const onReject = (payload: MatchPayload) => {
      const n = payload?.characterName?.trim();
      const b = payload?.bookId;
      const p = payload?.page;
      if (!n || !b || typeof p !== 'number') {
        return;
      }
      (async () => {
        try {
          const next = await rejectCharacterBookMatch(n, b, p);
          if (next) {
            await openCharacterBook(n, next);
          }
        } catch (err) {
          console.warn('Reject match from PDF failed', err);
        }
      })();
    };

    const onConfirm = (payload: MatchPayload) => {
      const n = payload?.characterName?.trim();
      const b = payload?.bookId;
      const p = Number(payload?.page);
      if (!n || !b || !Number.isFinite(p)) {
        console.warn('Confirm match from PDF: bad payload', payload);
        return;
      }
      confirmCharacterBookMatch(n, b, p).catch(err =>
        console.warn('Confirm match from PDF failed', err),
      );
    };

    const onReset = (payload: MatchPayload) => {
      const n = payload?.characterName?.trim();
      if (!n) {
        return;
      }
      (async () => {
        try {
          const next = await resetCharacterBookMatch(n);
          if (next) {
            await openCharacterBook(n, next);
          }
        } catch (err) {
          console.warn('Reset match from PDF failed', err);
        }
      })();
    };

    const subs = [
      DeviceEventEmitter.addListener(BOOK_MATCH_REJECTED_EVENT, onReject),
      DeviceEventEmitter.addListener(BOOK_MATCH_CONFIRMED_EVENT, onConfirm),
      DeviceEventEmitter.addListener(BOOK_MATCH_RESET_EVENT, onReset),
    ];
    const nativeSubs: {remove: () => void}[] = [];
    try {
      if (Platform.OS === 'android' && NativeModules.BookDocuments) {
        const emitter = new NativeEventEmitter(NativeModules.BookDocuments);
        nativeSubs.push(
          emitter.addListener(BOOK_MATCH_REJECTED_EVENT, onReject),
          emitter.addListener(BOOK_MATCH_CONFIRMED_EVENT, onConfirm),
          emitter.addListener(BOOK_MATCH_RESET_EVENT, onReset),
        );
      }
    } catch {
      /* DeviceEventEmitter is enough when native emits via RCTDeviceEventEmitter */
    }
    return () => {
      subs.forEach(s => s.remove());
      nativeSubs.forEach(s => s.remove());
    };
  }, [
    confirmCharacterBookMatch,
    openCharacterBook,
    rejectCharacterBookMatch,
    resetCharacterBookMatch,
  ]);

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
      hasBookLookupMiss,
      getCachedRef,
      ensureCharacterBookLookup,
      rejectCharacterBookMatch,
      confirmCharacterBookMatch,
      resetCharacterBookMatch,
      openCharacterBook,
      openCharacterBookWithBookHint,
      openRulebookEntry,
      openRulebookSection,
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
      hasBookLookupMiss,
      getCachedRef,
      ensureCharacterBookLookup,
      rejectCharacterBookMatch,
      confirmCharacterBookMatch,
      resetCharacterBookMatch,
      openCharacterBook,
      openCharacterBookWithBookHint,
      openRulebookEntry,
      openRulebookSection,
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
