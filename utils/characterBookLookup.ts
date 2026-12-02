import profilePageIndexJson from '../assets/books/profilePageIndex.json';
import {bookDocuments} from './bookDocuments';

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
 * Huge OCR PDFs — never run on-device PdfBox text extract (OOM ~200MB heap).
 * Profile pages come only from assets/books/profilePageIndex.json.
 */
export const PDF_STATIC_INDEX_ONLY_IDS = new Set<string>([
  'armies-middle-earth',
]);

/** Offline name→page map for OCR-heavy PDFs (generated via pdftotext). */
type ProfilePageIndex = {
  entries: Record<
    string,
    {bookId: string; page: number; score: number; format?: 'pdf' | 'epub'}
  >;
};

const PROFILE_PAGE_INDEX = profilePageIndexJson as ProfilePageIndex;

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
};

/** Minimum score to treat a page as the character's profile (not a mention). */
export const MIN_PROFILE_SCORE = 100;

type PageHit = {
  page: number;
  score: number;
  text: string;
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
  // Parenthetical alias alone: "Strider" — skip generic race/type words
  // ("Man" matched every Man-race profile for "Grimbeorn (Man)").
  const paren = /\(([^)]+)\)/.exec(displayName);
  if (paren) {
    const alias = normalize(paren[1]);
    if (alias && !GENERIC_PAREN_ALIASES.has(alias)) {
      add(alias);
    }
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

    // "NAME …… N POINTS" header — strongest signal.
    // Use [\s\S] so OCR line-breaks / leader dots still match.
    // Base-only variants of ", Epithet" names must not claim strong header:
    // "Bilbo Baggins …… 45 POINTS" on the Ageing sheet is the wrong form.
    const headerRe = new RegExp(
      `${escapeRe(variant).replace(/ /g, '\\s+')}[\\s\\S]{0,80}?\\d+\\s*points`,
      'i',
    );
    if (!isBaseOnlyVariant && headerRe.test(nt)) {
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

    // Penalize TOC / army-list style pages (many dotted leaders, many POINTS)
    const pointsCount = (raw.match(/\bPOINTS\b/gi) ?? []).length;
    if (pointsCount >= 8) {
      score -= 80;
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

    best = Math.max(best, score);
  }

  return best;
}

/** In-memory page text cache keyed by bookId+path (cleared when path changes). */
const PAGE_TEXT_CACHE: Record<
  string,
  {format: 'epub' | 'pdf'; pages: string[]}
> = {};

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

async function pagesForBook(
  bookId: string,
  path: string,
): Promise<{format: 'epub' | 'pdf'; pages: string[]} | null> {
  const format = formatFromPath(path);
  if (!format) {
    return null;
  }
  const cacheKey = `${bookId}::${path}`;
  if (PAGE_TEXT_CACHE[cacheKey]) {
    return PAGE_TEXT_CACHE[cacheKey];
  }
  let loaded: {format: 'epub' | 'pdf'; pages: string[]} | null = null;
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
    loaded = {format, pages};
  } else {
    const leaf = (path.split('/').pop() ?? '').toLowerCase();
    const looksLikeMeScan =
      PDF_STATIC_INDEX_ONLY_IDS.has(bookId) ||
      leaf.includes('middle-earth') ||
      leaf.includes('middle_earth') ||
      leaf.includes('middleearth');
    if (looksLikeMeScan) {
      // Guard: never load the ~230MB OCR PDF into PdfBox.
      loaded = {format, pages: []};
    } else {
      const pages = await bookDocuments.extractPdfPageTexts(bookId);
      loaded = {format, pages: pages ?? []};
    }
  }
  if (loaded) {
    PAGE_TEXT_CACHE[cacheKey] = loaded;
  }
  return loaded;
}

function bestPageInBook(
  pages: string[],
  displayName: string,
): PageHit | null {
  let best: PageHit | null = null;
  for (let i = 0; i < pages.length; i++) {
    const score = scoreProfilePage(pages[i] ?? '', displayName);
    if (score < MIN_PROFILE_SCORE) {
      continue;
    }
    if (!best || score > best.score) {
      best = {page: i + 1, score, text: pages[i]};
    }
  }
  return best;
}

function findStaticIndexEntry(displayName: string) {
  const entries = PROFILE_PAGE_INDEX.entries ?? {};
  const direct = entries[displayName];
  if (direct) {
    return direct;
  }
  // Apostrophe / curly-quote / case drift between catalog and index keys
  const want = normalize(displayName);
  for (const [key, entry] of Object.entries(entries)) {
    if (normalize(key) === want) {
      return entry;
    }
  }
  return null;
}

export type ImportedBookHint = {
  id: string;
  title?: string;
};

/**
 * Resolve which imported file should serve a static-index bookId.
 * Prefer the official slot; fall back to an Other import titled like
 * Armies of Middle-earth (common mis-slot — files are stored as other-*.pdf).
 */
function resolveIndexedBook(
  bookId: string,
  imported: Record<string, string>,
  hints: ImportedBookHint[] = [],
): {bookId: string; path: string} | null {
  const official = imported[bookId];
  if (official) {
    return {bookId, path: official};
  }
  if (bookId !== 'armies-middle-earth') {
    return null;
  }
  for (const hint of hints) {
    const title = (hint.title ?? '').toLowerCase();
    const path = imported[hint.id];
    if (
      path &&
      (title.includes('middle-earth') ||
        title.includes('middle earth') ||
        title.includes('middleearth'))
    ) {
      return {bookId: hint.id, path};
    }
  }
  for (const [id, path] of Object.entries(imported)) {
    const leaf = (path.split('/').pop() ?? '').toLowerCase();
    if (
      leaf.includes('middle-earth') ||
      leaf.includes('middle_earth') ||
      leaf.includes('middleearth')
    ) {
      return {bookId: id, path};
    }
  }
  return null;
}

/** Sync hit from the offline OCR page map when that guide is imported. */
export function lookupInStaticIndex(
  displayName: string,
  imported: Record<string, string>,
  hints: ImportedBookHint[] = [],
): CharacterBookLocation | null {
  const entry = findStaticIndexEntry(displayName);
  if (!entry) {
    return null;
  }
  const resolved = resolveIndexedBook(entry.bookId, imported, hints);
  if (!resolved) {
    return null;
  }
  const format = formatFromPath(resolved.path) ?? entry.format ?? 'pdf';
  return {
    bookId: resolved.bookId,
    page: entry.page,
    format,
    score: entry.score,
  };
}

/**
 * Look up a character across imported army guides.
 * Prefers higher profile scores; ties break by ARMY_GUIDE_IDS order.
 * Static page index is consulted first (OCR PDFs that choke on-device extract).
 */
export async function lookupCharacterInArmyGuides(
  displayName: string,
  imported: Record<string, string>,
  hints: ImportedBookHint[] = [],
): Promise<CharacterBookLocation | null> {
  let winner = lookupInStaticIndex(displayName, imported, hints);

  for (const bookId of ARMY_GUIDE_IDS) {
    const path = imported[bookId];
    if (!path) {
      continue;
    }
    const format = formatFromPath(path);
    const leaf = (path.split('/').pop() ?? '').toLowerCase();
    // Never PdfBox-extract the Middle-earth OCR scan (OOM on import+lookup).
    if (
      format === 'pdf' &&
      (PDF_STATIC_INDEX_ONLY_IDS.has(bookId) ||
        leaf.includes('middle-earth') ||
        leaf.includes('middle_earth') ||
        leaf.includes('middleearth'))
    ) {
      continue;
    }
    let loaded: {format: 'epub' | 'pdf'; pages: string[]} | null = null;
    try {
      loaded = await pagesForBook(bookId, path);
    } catch (e) {
      console.warn(`Book lookup failed for ${bookId}`, e);
      continue;
    }
    if (!loaded?.pages.length) {
      continue;
    }
    const hit = bestPageInBook(loaded.pages, displayName);
    if (!hit) {
      continue;
    }
    if (!winner || hit.score > winner.score) {
      winner = {
        bookId,
        page: hit.page,
        format: loaded.format,
        score: hit.score,
      };
    }
  }

  return winner;
}
