import {bookDocuments} from './bookDocuments';
import {getTrackableMesbgProfiles} from './mesbgProfiles';

/**
 * Official army guides — preferred sources for character profiles.
 * Each slot may be imported as PDF *or* EPUB; format is detected from the file.
 */
export const ARMY_GUIDE_IDS = [
  'armies-lotr',
  'armies-hobbit',
  'armies-middle-earth',
] as const;

/**
 * Serialize book lookups / PDF extracts so only one heavy job runs at a time
 * (avoids stacking PdfBox loads for ME-sized scans).
 */
let lookupQueue: Promise<unknown> = Promise.resolve();

function enqueueLookup<T>(job: () => Promise<T>): Promise<T> {
  const run = lookupQueue.then(job, job);
  lookupQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function formatFromPath(path: string): 'epub' | 'pdf' | null {
  const lower = path.toLowerCase();
  if (lower.endsWith('.epub')) {
    return 'epub';
  }
  if (lower.endsWith('.pdf')) {
    return 'pdf';
  }
  return null;
}

export type ArmyGuideId = (typeof ARMY_GUIDE_IDS)[number];

export type CharacterBookLocation = {
  bookId: string;
  /** 1-based page / spine index */
  page: number;
  format: 'epub' | 'pdf';
  score: number;
  /** high = score >= MIN_PROFILE_SCORE; soft = best guess with 0 < score < 90. */
  confidence: 'high' | 'soft';
};

/** Minimum score to treat a page as the character's profile (not a mention). */
export const MIN_PROFILE_SCORE = 90;

/**
 * Both query and a higher-scoring roommate at/above this look like real profile
 * cards on the same page (shared sheet) — roommate does not steal ownership.
 */
export const SHARED_SHEET_MIN = 100;

type PageHit = {
  page: number;
  score: number;
  text: string;
  confidence: 'high' | 'soft';
};

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/&nbsp;/g, ' ');
}

/** Parenthetical aliases that are too generic to score alone (Race/type words). */
const GENERIC_PAREN_ALIASES = new Set([
  'man',
  'men',
  'elf',
  'elves',
  'dwarf',
  'dwarves',
  'hobbit',
  'orc',
  'orcs',
  'uruk',
  'goblin',
  'troll',
  'bear',
  'spider',
  'warg',
  'horse',
  'pony',
  'spirit',
  'monster',
  'hero',
  'warrior',
  'infantry',
  'cavalry',
]);

/**
 * Name variants longest-first. Avoid bare single-token matches as the only
 * evidence — those are handled only with a strong POINTS header.
 */
export function nameVariants(displayName: string): string[] {
  const full = normalize(displayName);
  const out: string[] = [];
  const add = (v: string) => {
    if (v && !out.includes(v)) {
      out.push(v);
    }
  };
  add(full);
  // Drop parenthetical: "Aragorn (Strider)" → "Aragorn"
  add(normalize(displayName.replace(/\([^)]*\)/g, ' ')));
  // Drop comma suffix: "Gimli, Son of Gloin" → "Gimli"
  const beforeComma = displayName.split(',')[0];
  add(normalize(beforeComma.replace(/\([^)]*\)/g, ' ')));
  // Catalog option letters: "The Witch-King of Angmar A" → book title
  // without the trailing A/B/C (not printed on the profile sheet).
  if (/\s+[ABC]$/i.test(displayName.trim())) {
    add(normalize(displayName.replace(/\s+[ABC]$/i, '')));
  }
  // Parenthetical alias alone: "Strider" — skip generic race/type words
  // ("Man" matched every Man-race profile for "Grimbeorn (Man)").
  // King of Men (Realm) keeps only the base title — realm is not on the sheet.
  const paren = /\(([^)]+)\)/.exec(displayName);
  if (paren && !/^king of men\s*\(/i.test(displayName.trim())) {
    const alias = normalize(paren[1]);
    if (alias && !GENERIC_PAREN_ALIASES.has(alias)) {
      add(alias);
    }
  }
  // Army-list "Leader" role is not printed on the profile title
  // ("Uruk-hai Captain Leader" → "Uruk-hai Captain").
  if (/\bleader$/i.test(displayName.trim())) {
    add(normalize(displayName.replace(/\s+leader$/i, '')));
  }
  // Siege engines print "… Siege Crew" (and "one is a Siege Veteran"), or
  // occasionally drop "Siege" (e.g. catalog "Iron Hills Dwarf Crew").
  if (/\bsiege veteran$/i.test(displayName.trim())) {
    add(normalize(displayName.replace(/\bsiege veteran$/i, 'Siege Crew')));
    add(normalize(displayName.replace(/\bsiege veteran$/i, 'Crew')));
  }
  return out.sort((a, b) => b.length - a.length);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True when variant appears as its own title line (OCR often drops "N POINTS"). */
function hasTitleLine(raw: string, variant: string): boolean {
  const esc = escapeRe(variant).replace(/ /g, '[\\s.\\u2026·]+');
  // Line containing essentially just the name (optional trailing dots / junk).
  const re = new RegExp(
    `(?:^|[\\n\\r])\\s*${esc}\\s*[.\\u2026·]*\\s*(?=[\\n\\r]|$)`,
    'im',
  );
  return re.test(raw);
}

/** Distinctive ", Epithet" form — e.g. Master Burglar / Ageing Hobbit. */
function commaEpithet(displayName: string): string | null {
  const idx = displayName.indexOf(',');
  if (idx < 0) {
    return null;
  }
  const epithet = normalize(displayName.slice(idx + 1));
  return epithet || null;
}

function beforeCommaBase(displayName: string): string {
  return normalize(displayName.split(',')[0].replace(/\([^)]*\)/g, ' '));
}

/** Explicit force-org / army-list chrome (not mere upgrade option rows). */
function isExplicitArmyListPage(nt: string): boolean {
  if (/\barmy composition\b/i.test(nt)) {
    return true;
  }
  if (
    /\bheroes of (legend|valour|fortitude)\b/i.test(nt) &&
    /\bwarriors?\b/i.test(nt)
  ) {
    return true;
  }
  return false;
}

/** Dotted "Name …… N points" rows — army lists and option-heavy profiles both use these. */
function dottedPointsRowCount(raw: string): number {
  return (raw.match(/\.{3,}\s*\d+\s*points/gi) ?? []).length;
}

/**
 * Score how likely `text` is the profile sheet for `displayName`.
 * Mentions without profile chrome stay well below MIN_PROFILE_SCORE.
 */
export function scoreProfilePage(text: string, displayName: string): number {
  const raw = text;
  const nt = ` ${normalize(raw)} `;
  const variants = nameVariants(displayName);
  const baseName = normalize(displayName.replace(/\([^)]*\)/g, ' '));
  const epithet = commaEpithet(displayName);
  const baseOnly = epithet ? beforeCommaBase(displayName) : '';
  // Epithet forms must appear on the page — otherwise "Bilbo Baggins, Master
  // Burglar" matches the Ageing Hobbit sheet via the shared "Bilbo Baggins" header.
  const pageHasEpithet =
    !epithet ||
    nt.includes(` ${epithet} `) ||
    nt.includes(` ${normalize(displayName)} `);
  // Same for distinctive parentheticals: "Nazgul of Dol Guldur (Witch King)"
  // vs "(Dark Headsman)" share one intro header — require the form on-page.
  // Exception: "King of Men (Gondor|…)" — one shared sheet titled only
  // "King of Men"; realm is catalog-only (keep special-rules data per realm).
  const isKingOfMenRealm = /^king of men\s*\(/i.test(displayName.trim());
  const parenRaw = /\(([^)]+)\)/.exec(displayName)?.[1];
  const distinctiveParen = parenRaw ? normalize(parenRaw) : '';
  const pageHasParenForm =
    isKingOfMenRealm ||
    !distinctiveParen ||
    GENERIC_PAREN_ALIASES.has(distinctiveParen) ||
    nt.includes(` ${distinctiveParen} `) ||
    // Dol Guldur Witch King form is titled "The Witch-king of Angmar" + Angmar Arise
    (distinctiveParen === 'witch king' &&
      (/\bangmar arise\b/i.test(nt) ||
        (/\bthe witch king of angmar\b/i.test(nt) &&
          /\bdol guldur\b/i.test(nt))));
  let best = 0;

  for (const variant of variants) {
    if (!variant) {
      continue;
    }
    const padded = ` ${variant} `;
    if (!nt.includes(padded)) {
      continue;
    }

    const tokenCount = variant.split(' ').filter(Boolean).length;
    let score = tokenCount >= 2 ? 15 : 5; // short aliases need stronger chrome
    let strongHeader = false;
    const isBaseOnlyVariant = Boolean(epithet && variant === baseOnly);
    const parenAliasRaw = /\(([^)]+)\)/.exec(displayName)?.[1];
    const parenAlias = parenAliasRaw ? normalize(parenAliasRaw) : '';
    // "(Witch King)" alone matching inside "Witch-king of Angmar …… points…"
    // must not claim a strong header — only a real title line for that alias.
    const isParenAliasOnly = Boolean(
      parenAlias &&
        variant === parenAlias &&
        !GENERIC_PAREN_ALIASES.has(parenAlias),
    );

    // "NAME …… N POINTS" header — strongest signal.
    // Only whitespace / leader dots between the name and the cost — NOT
    // arbitrary prose. EPUB flavor like "filth of Saruman. Beechbone … 150
    // points" used to false-hit via [\s\S]{0,80}.
    // Base-only variants of ", Epithet" names must not claim strong header:
    // "Bilbo Baggins …… 45 POINTS" on the Ageing sheet is the wrong form.
    // Witch-King style sheets print "points cost varies" instead of a number.
    const leaders = '[\\s.\\u2026·]*';
    const headerRe = new RegExp(
      `${escapeRe(variant).replace(/ /g, '\\s+')}${leaders}\\d+\\s*points`,
      'i',
    );
    const variesHeaderRe = new RegExp(
      `${escapeRe(variant).replace(/ /g, '\\s+')}${leaders}points\\s+cost\\s+varies`,
      'i',
    );
    if (!isBaseOnlyVariant && !isParenAliasOnly && headerRe.test(nt)) {
      score += 130;
      strongHeader = true;
    } else if (
      !isBaseOnlyVariant &&
      !isParenAliasOnly &&
      variesHeaderRe.test(nt)
    ) {
      score += 130;
      strongHeader = true;
    } else if (!isBaseOnlyVariant && hasTitleLine(raw, variant)) {
      // Fixed-layout / OCR pages often title the sheet without a readable POINTS.
      score += 120;
      strongHeader = true;
    }

    // Profile cost "N POINTS" (digit-prefixed); "Fate Points" prose won't match.
    if (/(^|[^A-Za-z])\d+\s*points\b/i.test(raw)) {
      score += 25;
    }
    if (/\bwargear\b/i.test(nt)) {
      score += 30;
    }
    // Clean EPUB text has "Mv … Fv"; OCR scans often yield "Mmv" / broken columns.
    if (
      /\bmv\b[\s\S]{0,60}\bfv\b/i.test(nt) ||
      /\bm+v\b[\s\S]{0,80}\bfv\b/i.test(nt) ||
      /\bm\s*v\b[\s\S]{0,80}\bf\s*v\b/i.test(nt)
    ) {
      score += 35;
    }
    if (/\bunit type\b/i.test(nt)) {
      score += 15;
    }
    if (/\bheroic actions?\b/i.test(nt) || /\bspecial rules?\b/i.test(nt)) {
      score += 15;
    }
    if (/\brace\b/i.test(nt) && /\bfaction\b/i.test(nt)) {
      score += 15;
    }

    // Penalize TOC / army-list style pages (many dotted leaders, many POINTS).
    // Explicit "Army Composition" / Heroes-of-* lists always pay the penalty —
    // even if a list row looks like NAME……POINTS (that is not a profile sheet).
    // Option-heavy profile sheets also have many dotted rows; skip that heuristic
    // once we already have a strong header for this variant.
    const pointsCount = (raw.match(/\bPOINTS\b/gi) ?? []).length;
    if (isExplicitArmyListPage(nt)) {
      score -= 160;
      if (pointsCount >= 8) {
        score -= 80;
      }
    } else if (!strongHeader) {
      if (pointsCount >= 8) {
        score -= 80;
      }
      if (dottedPointsRowCount(raw) >= 3) {
        score -= 160;
      }
    }

    // Sibling form collision: "Grimbeorn (Man)" must not win on the Bear sheet.
    if (
      baseName &&
      variant === baseName &&
      /\([^)]+\)/.test(displayName) &&
      hasTitleLine(raw, `${baseName} the bear`)
    ) {
      score -= 150;
    }
    // And "Grimbeorn the Bear" should not prefer a page titled only "Grimbeorn".
    if (
      / the bear$/.test(normalize(displayName)) &&
      variant === normalize(displayName) &&
      hasTitleLine(raw, baseName) &&
      !hasTitleLine(raw, variant)
    ) {
      // Looking up the Bear form on a page that only titles the Man form.
      score -= 80;
    }

    // Sibling comma forms: looking up Master Burglar must not win on
    // "Bilbo Baggins, Ageing Hobbit …… N POINTS".
    if (epithet && baseOnly) {
      const siblingHeader = new RegExp(
        `${escapeRe(baseOnly).replace(/ /g, '\\s+')}\\s*,\\s*(?!${escapeRe(
          epithet,
        ).replace(/ /g, '\\s+')})[\\s\\S]{0,60}?\\d+\\s*points`,
        'i',
      );
      if (siblingHeader.test(nt)) {
        score -= 160;
      }
    }

    // Parenthetical alias alone ("Witch King" from "Nazgul … (Witch King)") must
    // not claim another character's sheet that merely mentions that alias.
    if (isParenAliasOnly && !strongHeader) {
      score = Math.min(score, MIN_PROFILE_SCORE - 1);
    }

    // Short alias alone on a page without a real title/POINTS header → reject-ish
    if (tokenCount < 2 && !strongHeader) {
      score = Math.min(score, 40);
    } else if (tokenCount < 2 && score < MIN_PROFILE_SCORE) {
      score = Math.min(score, 40);
    }

    // Base-only match for an epithet name without the epithet on the page.
    if (isBaseOnlyVariant || !pageHasEpithet) {
      score = Math.min(score, MIN_PROFILE_SCORE - 1);
    }
    if (!pageHasParenForm) {
      score = Math.min(score, MIN_PROFILE_SCORE - 1);
    }

    best = Math.max(best, score);
  }

  return best;
}

type MemoryBookPages = {
  kind: 'memory';
  format: 'epub' | 'pdf';
  pages: string[];
};

/** Large PDFs: page text stays on disk; score one page at a time. */
type DiskBookPages = {
  kind: 'disk';
  format: 'pdf';
  bookId: string;
  pageCount: number;
};

export type BookPages = MemoryBookPages | DiskBookPages;

/** In-memory / disk-handle cache keyed by bookId+path. */
const PAGE_TEXT_CACHE: Record<string, BookPages> = {};

export function clearBookPageTextCache(bookId?: string) {
  if (!bookId) {
    for (const k of Object.keys(PAGE_TEXT_CACHE)) {
      delete PAGE_TEXT_CACHE[k];
    }
    return;
  }
  for (const k of Object.keys(PAGE_TEXT_CACHE)) {
    if (k.startsWith(`${bookId}::`)) {
      delete PAGE_TEXT_CACHE[k];
    }
  }
}

export async function pageTextAt(
  source: BookPages,
  index0: number,
): Promise<string> {
  if (source.kind === 'memory') {
    return source.pages[index0] ?? '';
  }
  return bookDocuments.readPdfCachedPage(source.bookId, index0 + 1);
}

export function pageCountOf(source: BookPages): number {
  return source.kind === 'memory' ? source.pages.length : source.pageCount;
}

/** Load/cache stripped page text for an imported book (shared by profile + rulebook lookup). */
export async function pagesForBook(
  bookId: string,
  path: string,
): Promise<BookPages | null> {
  const format = formatFromPath(path);
  if (!format) {
    return null;
  }
  const cacheKey = `${bookId}::${path}`;
  if (PAGE_TEXT_CACHE[cacheKey]) {
    return PAGE_TEXT_CACHE[cacheKey];
  }
  let loaded: BookPages | null = null;
  if (format === 'epub') {
    const {spine} = await bookDocuments.unpackEpub(bookId);
    const pages: string[] = [];
    for (const file of spine) {
      try {
        pages.push(stripHtml(await bookDocuments.readUtf8(file)));
      } catch {
        pages.push('');
      }
    }
    loaded = {kind: 'memory', format, pages};
  } else {
    // Always disk-backed for PDFs — avoids shipping full OCR text over the bridge.
    const pageCount = await bookDocuments.preparePdfTextCache(bookId);
    loaded = {
      kind: 'disk',
      format: 'pdf',
      bookId,
      pageCount: pageCount ?? 0,
    };
  }
  if (loaded) {
    PAGE_TEXT_CACHE[cacheKey] = loaded;
  }
  return loaded;
}

export type ExcludedBookPage = {bookId: string; page: number};

let competitorNamesCache: string[] | null = null;

/** Trackable catalog names used for contested ownership checks. */
export function catalogCompetitorNames(): string[] {
  if (!competitorNamesCache) {
    competitorNamesCache = getTrackableMesbgProfiles().map(p => p.name);
  }
  return competitorNamesCache;
}

/**
 * True when `displayName` scores as a profile on this page.
 *
 * A higher-scoring catalog roommate blocks ownership unless both scores look
 * like profile cards on the same sheet (shared-sheet co-tenancy): each at or
 * above SHARED_SHEET_MIN. That covers dual-profile PDF pages without a curated
 * peer list.
 */
export function pageOwnedByCharacter(
  pageText: string,
  displayName: string,
  competitors: string[] = catalogCompetitorNames(),
): {owned: boolean; score: number} {
  const score = scoreProfilePage(pageText, displayName);
  if (score < MIN_PROFILE_SCORE) {
    return {owned: false, score};
  }
  const self = normalize(displayName);
  for (const other of competitors) {
    if (!other || normalize(other) === self) {
      continue;
    }
    const otherScore = scoreProfilePage(pageText, other);
    if (otherScore <= score) {
      continue;
    }
    // Shared sheet: both read as profile cards → allow co-tenancy.
    if (score >= SHARED_SHEET_MIN && otherScore >= SHARED_SHEET_MIN) {
      continue;
    }
    return {owned: false, score};
  }
  return {owned: true, score};
}

/**
 * Best uncontested profile page for `displayName`.
 * Tries high scores first; skips pages another catalog name owns.
 * With softFallback, returns the best page with score in (0, MIN) when no high hit.
 */
export function bestPageInBook(
  pages: string[],
  displayName: string,
  opts?: {
    /** 1-based pages to skip (manual rejects). */
    excludedPages?: number[];
    competitors?: string[];
    /** When no high hit, return best page with score in (0, MIN). */
    softFallback?: boolean;
  },
): PageHit | null {
  // Sync path used by unit tests (in-memory page arrays).
  const excluded = new Set(opts?.excludedPages ?? []);
  const competitors = opts?.competitors ?? catalogCompetitorNames();
  const candidates: PageHit[] = [];
  let softBest: PageHit | null = null;
  for (let i = 0; i < pages.length; i++) {
    const page = i + 1;
    if (excluded.has(page)) {
      continue;
    }
    const text = pages[i] ?? '';
    let score = scoreProfilePage(text, displayName);
    let ownershipText = text;
    if (score < MIN_PROFILE_SCORE && score >= MIN_PROFILE_SCORE - 40) {
      const withNext =
        i + 1 < pages.length ? `${text}\n${pages[i + 1] ?? ''}` : text;
      if (withNext !== text) {
        const combined = scoreProfilePage(withNext, displayName);
        if (combined >= MIN_PROFILE_SCORE) {
          score = combined;
          ownershipText = withNext;
        }
      }
    }
    if (
      score > 0 &&
      score < MIN_PROFILE_SCORE &&
      (!softBest || score > softBest.score)
    ) {
      softBest = {
        page,
        score,
        text: ownershipText,
        confidence: 'soft',
      };
    }
    if (score < MIN_PROFILE_SCORE) {
      continue;
    }
    candidates.push({
      page,
      score,
      text: ownershipText,
      confidence: 'high',
    });
  }
  candidates.sort((a, b) => b.score - a.score || a.page - b.page);

  for (const hit of candidates) {
    const {owned} = pageOwnedByCharacter(hit.text, displayName, competitors);
    if (owned) {
      return hit;
    }
  }
  if (opts?.softFallback && softBest) {
    return softBest;
  }
  return null;
}

/**
 * Like [bestPageInBook] but can stream page text from disk (large PDFs).
 * Does not keep the whole book in JS heap.
 */
async function bestPageInBookSource(
  source: BookPages,
  displayName: string,
  opts?: {
    excludedPages?: number[];
    competitors?: string[];
    softFallback?: boolean;
  },
): Promise<PageHit | null> {
  if (source.kind === 'memory') {
    return bestPageInBook(source.pages, displayName, opts);
  }

  const excluded = new Set(opts?.excludedPages ?? []);
  const competitors = opts?.competitors ?? catalogCompetitorNames();
  const candidates: PageHit[] = [];
  let softBest: PageHit | null = null;
  const n = pageCountOf(source);

  for (let i = 0; i < n; i++) {
    const page = i + 1;
    if (excluded.has(page)) {
      continue;
    }
    const text = await pageTextAt(source, i);
    let score = scoreProfilePage(text, displayName);
    let ownershipText = text;
    // Near-miss: peek next page without retaining both long-term.
    if (score < MIN_PROFILE_SCORE && score >= MIN_PROFILE_SCORE - 40 && i + 1 < n) {
      const next = await pageTextAt(source, i + 1);
      const withNext = `${text}\n${next}`;
      const combined = scoreProfilePage(withNext, displayName);
      if (combined >= MIN_PROFILE_SCORE) {
        score = combined;
        ownershipText = withNext;
      }
    }
    if (
      score > 0 &&
      score < MIN_PROFILE_SCORE &&
      (!softBest || score > softBest.score)
    ) {
      softBest = {
        page,
        score,
        text: ownershipText,
        confidence: 'soft',
      };
    }
    if (score < MIN_PROFILE_SCORE) {
      continue;
    }
    candidates.push({
      page,
      score,
      text: ownershipText,
      confidence: 'high',
    });
  }
  candidates.sort((a, b) => b.score - a.score || a.page - b.page);

  for (const hit of candidates) {
    const {owned} = pageOwnedByCharacter(hit.text, displayName, competitors);
    if (owned) {
      return hit;
    }
  }
  if (opts?.softFallback && softBest) {
    return softBest;
  }
  return null;
}

export type ImportedBookHint = {
  id: string;
  title?: string;
};

export type LookupArmyGuidesOpts = {
  /** Limit search to these book ids (subset of army guides). */
  bookIds?: string[];
  /**
   * When no high (≥ MIN) hit exists, return the best page with score in (0, MIN).
   * Default true so the UI can show `?` for soft matches.
   */
  allowSoft?: boolean;
};

async function lookupCharacterInArmyGuidesUnqueued(
  displayName: string,
  imported: Record<string, string>,
  _hints: ImportedBookHint[] = [],
  excluded: ExcludedBookPage[] = [],
  opts: LookupArmyGuidesOpts = {},
): Promise<CharacterBookLocation | null> {
  const allowSoft = opts.allowSoft !== false;
  const idFilter = opts.bookIds?.length
    ? new Set(opts.bookIds)
    : null;

  let highWinner: CharacterBookLocation | null = null;
  let softWinner: CharacterBookLocation | null = null;

  const competitors = catalogCompetitorNames();

  for (const bookId of ARMY_GUIDE_IDS) {
    if (idFilter && !idFilter.has(bookId)) {
      continue;
    }
    const path = imported[bookId];
    if (!path) {
      continue;
    }
    let loaded: BookPages | null = null;
    try {
      loaded = await pagesForBook(bookId, path);
    } catch (e) {
      console.warn(`Book lookup failed for ${bookId}`, e);
      continue;
    }
    if (!loaded || pageCountOf(loaded) === 0) {
      continue;
    }
    const excludedPages = excluded
      .filter(e => e.bookId === bookId)
      .map(e => e.page);
    const hit = await bestPageInBookSource(loaded, displayName, {
      excludedPages,
      competitors,
      softFallback: allowSoft,
    });
    if (!hit) {
      continue;
    }
    const loc: CharacterBookLocation = {
      bookId,
      page: hit.page,
      format: loaded.format,
      score: hit.score,
      confidence: hit.confidence,
    };
    if (hit.confidence === 'high') {
      if (!highWinner || hit.score > highWinner.score) {
        highWinner = loc;
      }
    } else if (allowSoft) {
      if (!softWinner || hit.score > softWinner.score) {
        softWinner = loc;
      }
    }
  }

  return highWinner ?? softWinner;
}

/**
 * Look up a character across imported army guides.
 * Prefers higher profile scores; ties break by ARMY_GUIDE_IDS order.
 * Queued singleton — one lookup (and its PdfBox extract) at a time.
 */
export function lookupCharacterInArmyGuides(
  displayName: string,
  imported: Record<string, string>,
  hints: ImportedBookHint[] = [],
  excluded: ExcludedBookPage[] = [],
  opts?: LookupArmyGuidesOpts,
): Promise<CharacterBookLocation | null> {
  return enqueueLookup(() =>
    lookupCharacterInArmyGuidesUnqueued(
      displayName,
      imported,
      hints,
      excluded,
      opts,
    ),
  );
}
