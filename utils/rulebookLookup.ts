/**
 * Live lookup of common rules-manual entries (special rules, magical powers,
 * heroic actions, wargear). Two-pass: locate section headings in *this* book,
 * then score the entry inside that window. Confirmation JSON is never read here.
 */
import {
  clearBookPageTextCache,
  formatFromPath,
  pageCountOf,
  pagesForBook,
  pageTextAt,
  type BookPages,
} from './characterBookLookup';

export const RULEBOOK_ID = 'rulebook';

export type RulebookEntryKind =
  | 'special-rule'
  | 'magical-power'
  | 'heroic-action'
  | 'wargear';

export type RulebookSectionId =
  | 'heroic-actions'
  | 'universal-heroic-actions'
  | 'specialised-heroic-actions'
  | 'weapons'
  | 'missile-weapons'
  | 'wargear'
  | 'using-magical-powers'
  | 'magical-powers-list'
  | 'special-rules'
  | 'active-passive-special-rules'
  | 'list-of-special-rules';

export type RulebookLocation = {
  bookId: string;
  page: number;
  format: 'epub' | 'pdf';
  score: number;
  confidence: 'high' | 'soft';
  sectionId?: RulebookSectionId;
};

export const MIN_RULE_SCORE = 70;

/** Stable section headings to find in the user's edition (order = document order). */
export const SECTION_HEADINGS: {
  id: RulebookSectionId;
  patterns: RegExp[];
}[] = [
  {
    id: 'heroic-actions',
    patterns: [/\bHeroic\s+Actions\b/i],
  },
  {
    id: 'universal-heroic-actions',
    patterns: [/\bUniversal\s+Heroic\s+Actions\b/i],
  },
  {
    id: 'specialised-heroic-actions',
    patterns: [/\bSpeciali[sz]ed\s+Heroic\s+Actions\b/i],
  },
  {
    id: 'weapons',
    patterns: [/\bWeapons\s+and\s+Wargear\b/i, /^\s*Weapons\s*$/im],
  },
  {
    id: 'missile-weapons',
    patterns: [/\bMissile\s+Weapons\b/i],
  },
  {
    id: 'wargear',
    patterns: [/^\s*Wargear\s*$/im, /\bWargear\b/i],
  },
  {
    id: 'using-magical-powers',
    patterns: [/\bUsing\s+Magical\s+Powers\b/i],
  },
  {
    id: 'magical-powers-list',
    patterns: [/\bMagical\s+Powers\s+List\b/i],
  },
  {
    id: 'special-rules',
    patterns: [/^\s*Special\s+Rules\s*$/im],
  },
  {
    id: 'active-passive-special-rules',
    patterns: [/\bActive\s*&\s*Passive\s+Special\s+Rules\b/i],
  },
  {
    id: 'list-of-special-rules',
    patterns: [/\bList\s+of\s+Special\s+Rules\b/i],
  },
];

const KIND_SECTION: Record<RulebookEntryKind, RulebookSectionId> = {
  'special-rule': 'list-of-special-rules',
  'magical-power': 'magical-powers-list',
  'heroic-action': 'heroic-actions',
  wargear: 'weapons',
};

function normalize(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      // Catalog mixes US/UK spellings; rulebook uses UK forms.
      .replace(/\bchannelling\b/g, 'channeling')
      .replace(/\bdefence\b/g, 'defense')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Strip catalog parentheses / quotes for matching rulebook headings.
 * "Dominant (3)" → "Dominant"; "Fury (Orc)" → "Fury".
 */
export function normalizeRulebookQuery(name: string): string {
  let s = name.trim();
  // Drop surrounding quotes (named war cries are not common-rule entries)
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith('\u201c') && s.endsWith('\u201d'))
  ) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  s = s.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  return s;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function scoreRuleEntryPage(
  text: string,
  queryName: string,
  kind: RulebookEntryKind,
): number {
  const q = normalizeRulebookQuery(queryName);
  const nq = normalize(q);
  if (!nq || nq.length < 2) {
    return 0;
  }
  const nt = normalize(text);
  if (!nt.includes(nq)) {
    return 0;
  }

  const indexes: number[] = [];
  for (let from = 0; ; ) {
    const idx = nt.indexOf(nq, from);
    if (idx < 0) {
      break;
    }
    const next = nt[idx + nq.length];
    // Word boundary: reject "throwing weapon" inside "throwing weapons"
    if (next && /[a-z0-9]/.test(next)) {
      from = idx + 1;
      continue;
    }
    indexes.push(idx);
    from = idx + 1;
  }
  if (indexes.length === 0) {
    return 0;
  }

  let bestScore = 0;
  for (const idx of indexes) {
    let score = 55;
    const around = nt.slice(
      Math.max(0, idx - 48),
      Math.min(nt.length, idx + nq.length + 72),
    );
    const after = nt.slice(idx, idx + nq.length + 72);

    if (kind === 'special-rule') {
      if (/^(?: x)? (active|passive)\b/.test(after.slice(nq.length))) {
        score += 40;
      } else {
        continue;
      }
    } else if (kind === 'magical-power') {
      if (/duration/.test(after)) {
        score += 40;
      } else {
        continue;
      }
    } else if (kind === 'heroic-action') {
      if (!/\b(move|shoot|fight)\s+phase\b/.test(after)) {
        continue;
      }
      score += 45;
    } else if (kind === 'wargear') {
      const chartish =
        /\brange\b/.test(nt) &&
        /\bstrength\b/.test(nt) &&
        /\bmissile\b/.test(nt);
      const rowStats = /\d+\s*"/.test(nt.slice(idx, idx + nq.length + 48));
      if (chartish && rowStats) {
        score += 50;
      } else if (chartish && /\d+\s*"/.test(nt)) {
        score += 35;
      } else if (
        /\belven cloak\b/.test(nt) &&
        nq.includes('elven cloak')
      ) {
        score += 40;
      } else if (
        (nq === 'armour' ||
          nq === 'heavy armour' ||
          nq.includes('dwarf armour') ||
          nq.includes('mithril')) &&
        /defense/.test(nt) &&
        /add\w* \d to their defense|adds? \d/.test(nt)
      ) {
        score += 40;
      } else if (
        (nq === 'shield' || nq === 'shields') &&
        /carrying a shield|shielding/.test(nt)
      ) {
        score += 40;
      } else if (
        (nq === 'spear' || nq === 'lance') &&
        (/\binfantry model armed with/.test(nt) ||
          /\bcavalry model using a lance/.test(nt) ||
          /\bspear\b/.test(around))
      ) {
        score += 35;
      } else if (chartish) {
        score += 30;
      } else {
        continue;
      }
    }

    if (idx < nt.length * 0.55) {
      score += 5;
    }
    bestScore = Math.max(bestScore, Math.min(100, score));
  }

  return bestScore;
}

export type SectionMap = Partial<Record<RulebookSectionId, number>>;

/**
 * Pass 1: find first strong heading hit for each known section (1-based pages).
 */
/** Ignore TOC / early mentions before these 1-based pages. */
const SECTION_MIN_PAGE: Partial<Record<RulebookSectionId, number>> = {
  'heroic-actions': 74,
  'universal-heroic-actions': 78,
  'specialised-heroic-actions': 80,
  weapons: 100,
  'missile-weapons': 104,
  wargear: 105,
  'using-magical-powers': 110,
  'magical-powers-list': 114,
  'special-rules': 118,
  'active-passive-special-rules': 120,
  'list-of-special-rules': 120,
};

export async function locateRulebookSections(
  source: BookPages,
): Promise<SectionMap> {
  const count = pageCountOf(source);
  const found: SectionMap = {};
  const remaining = new Set(SECTION_HEADINGS.map(s => s.id));

  for (let i = 0; i < count && remaining.size > 0; i++) {
    const page = i + 1;
    const text = await pageTextAt(source, i);
    const head = text.slice(0, 400);
    for (const sec of SECTION_HEADINGS) {
      if (!remaining.has(sec.id)) {
        continue;
      }
      const min = SECTION_MIN_PAGE[sec.id] ?? 1;
      if (page < min) {
        continue;
      }
      const hit = sec.patterns.some(re => re.test(text));
      if (!hit) {
        continue;
      }
      // Chapter opens: heading should appear near the top of the page.
      if (!sec.patterns.some(re => re.test(head))) {
        continue;
      }
      found[sec.id] = page;
      remaining.delete(sec.id);
    }
  }
  return found;
}

function windowForKind(
  kind: RulebookEntryKind,
  sections: SectionMap,
  pageCount: number,
): {start: number; end: number} | null {
  const sectionId = KIND_SECTION[kind];
  let start = sections[sectionId];
  if (kind === 'heroic-action') {
    start = sections['heroic-actions'] ?? sections['universal-heroic-actions'];
  }
  if (kind === 'wargear') {
    start =
      sections.weapons ?? sections['missile-weapons'] ?? sections.wargear;
  }
  if (start == null) {
    return null;
  }

  // End = next major section after this block
  let end = pageCount;
  if (kind === 'special-rule') {
    end = pageCount; // list runs to Advanced Rules; pad will clamp
    // Prefer stop before Advanced Rules if we ever add that section; use +12 pad
    end = Math.min(pageCount, start + 12);
  } else if (kind === 'magical-power') {
    end =
      sections['special-rules'] != null
        ? sections['special-rules']! - 1
        : Math.min(pageCount, start + 8);
  } else if (kind === 'heroic-action') {
    end =
      sections.weapons != null
        ? sections.weapons! - 1
        : Math.min(pageCount, start + 12);
  } else if (kind === 'wargear') {
    end =
      sections['using-magical-powers'] != null
        ? sections['using-magical-powers']! - 1
        : Math.min(pageCount, start + 12);
  }

  // Pad before section only for magic/heroics (split chapter titles); special-rule
  // list must not include the Active & Passive intro that name-drops rules.
  const pad = kind === 'special-rule' ? 0 : 1;
  const paddedStart = Math.max(1, start - pad);
  return {start: paddedStart, end: Math.max(paddedStart, end)};
}

async function bestInWindow(
  source: BookPages,
  query: string,
  kind: RulebookEntryKind,
  start: number,
  end: number,
): Promise<{page: number; score: number} | null> {
  let best: {page: number; score: number} | null = null;
  for (let page = start; page <= end; page++) {
    const text = await pageTextAt(source, page - 1);
    const score = scoreRuleEntryPage(text, query, kind);
    if (score <= 0) {
      continue;
    }
    if (!best || score > best.score || (score === best.score && page < best.page)) {
      best = {page, score};
    }
  }
  return best;
}

export type RulebookLookupOptions = {
  kind: RulebookEntryKind;
  allowSoft?: boolean;
  /** Precomputed section map (tests / cache). */
  sections?: SectionMap;
};

/**
 * Open a rulebook section heading page (e.g. Universal Heroic Actions → p.80).
 * Spans multiple printed pages for the reader; we land on the section start.
 */
export async function lookupRulebookSection(
  sectionId: RulebookSectionId,
  imported: Record<string, string>,
  options?: {sections?: SectionMap},
): Promise<RulebookLocation | null> {
  const path = imported[RULEBOOK_ID];
  if (!path) {
    return null;
  }
  const format = formatFromPath(path);
  if (!format) {
    return null;
  }

  const source = await pagesForBook(RULEBOOK_ID, path);
  if (!source) {
    return null;
  }

  const sections =
    options?.sections ?? (await locateRulebookSections(source));
  const page = sections[sectionId];
  if (page == null) {
    return null;
  }

  return {
    bookId: RULEBOOK_ID,
    page,
    format,
    score: 100,
    confidence: 'high',
    sectionId,
  };
}

/**
 * Look up a rulebook entry by name in an imported rules manual path.
 * `imported` should include `rulebook` → absolute/local path.
 */
export async function lookupRulebookEntry(
  name: string,
  imported: Record<string, string>,
  options: RulebookLookupOptions,
): Promise<RulebookLocation | null> {
  const path = imported[RULEBOOK_ID];
  if (!path) {
    return null;
  }
  const format = formatFromPath(path);
  if (!format) {
    return null;
  }

  const source = await pagesForBook(RULEBOOK_ID, path);
  if (!source) {
    return null;
  }

  const sections =
    options.sections ?? (await locateRulebookSections(source));
  const count = pageCountOf(source);
  const window = windowForKind(options.kind, sections, count);

  let best: {page: number; score: number} | null = null;
  let usedSection = KIND_SECTION[options.kind];

  if (window) {
    best = await bestInWindow(
      source,
      name,
      options.kind,
      window.start,
      window.end,
    );
  }

  const allowSoft = options.allowSoft !== false;

  // Whole-book fallback only when section window missing or soft guesses allowed.
  if ((!window || !best || best.score < MIN_RULE_SCORE) && allowSoft) {
    const whole = await bestInWindow(source, name, options.kind, 1, count);
    if (whole && (!best || whole.score > best.score)) {
      best = whole;
    }
  }

  if (!best || best.score <= 0) {
    return null;
  }

  if (best.score >= MIN_RULE_SCORE) {
    return {
      bookId: RULEBOOK_ID,
      page: best.page,
      format,
      score: best.score,
      confidence: 'high',
      sectionId: usedSection,
    };
  }
  if (allowSoft) {
    return {
      bookId: RULEBOOK_ID,
      page: best.page,
      format,
      score: best.score,
      confidence: 'soft',
      sectionId: usedSection,
    };
  }
  return null;
}

export {clearBookPageTextCache};
