export type BookFormat = 'pdf' | 'epub';

/** UI / catalog grouping */
export type BookSection = 'army-guides' | 'rulebook' | 'other';

export interface BookCatalogEntry {
  id: string;
  title: string;
  section: BookSection;
  /** Supported import formats. Defaults to pdf + epub. */
  formats?: BookFormat[];
  /** Hint filenames for official slots (display only). */
  expectedFilenames?: string[];
  /** Official Games Workshop product page (hardback listing; ePub SKUs 404). */
  officialStoreUrl?: string;
  /** User-added Other entry (not in the static catalog JSON). */
  custom?: boolean;
}

/** How sure the live scorer is about this page. */
export type BookMatchConfidence = 'high' | 'soft';

/** Resolved (and usually cached) character → profile location. */
export interface CharacterBookRef {
  bookId: string;
  /** 1-based page index (PDF page / fixed-layout EPUB spine index). */
  page: number;
  format?: BookFormat;
  score?: number;
  /** high = score >= MIN_PROFILE_SCORE; soft = best 0 < score < 90 guess. */
  confidence?: BookMatchConfidence;
}

/** User-rejected (bookId, page) pairs for a character. */
export type RejectedBookPage = {
  bookId: string;
  page: number;
};

/**
 * Persisted lookup state per character name.
 * `hit: null` means searched with no remaining uncontested match.
 */
export type CharacterBookCacheEntry = {
  hit: CharacterBookRef | null;
  rejectedPages: RejectedBookPage[];
};

/** bookId → absolute filesystem path of imported book copy */
export type ImportedBooks = Record<string, string>;

export type CharacterBookCache = Record<string, CharacterBookCacheEntry>;
