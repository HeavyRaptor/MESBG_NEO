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

/** Resolved (and usually cached) character → profile location. */
export interface CharacterBookRef {
  bookId: string;
  /** 1-based page index (PDF page / fixed-layout EPUB spine index). */
  page: number;
  format?: BookFormat;
  score?: number;
}

/** bookId → absolute filesystem path of imported book copy */
export type ImportedBooks = Record<string, string>;

/**
 * Persisted lookup results. `null` means "searched, not found in army guides".
 */
export type CharacterBookCache = Record<string, CharacterBookRef | null>;
