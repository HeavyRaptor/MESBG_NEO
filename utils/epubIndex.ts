import {bookDocuments} from './bookDocuments';

/**
 * Fixed-layout EPUB character indexer.
 *
 * GW fixed-layout EPUBs ship one XHTML per page in spine order, so the spine
 * index == print page. Native unpack + JS fuzzy match over page text.
 */

const INDEX_CACHE: Record<string, Promise<EpubIndex | null>> = {};

export interface EpubHit {
  /** 1-based spine index */
  page: number;
  /** Absolute file path for WebView */
  path: string;
}

export interface EpubIndex {
  byName: Record<string, EpubHit>;
  spine: string[];
  pageCount: number;
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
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

export async function indexEpub(
  bookId: string,
  names: string[],
): Promise<EpubIndex | null> {
  const key = `${bookId}#${names.slice().sort().join('|')}`;
  if (!INDEX_CACHE[key]) {
    INDEX_CACHE[key] = buildIndex(bookId, names).catch(e => {
      console.warn('EPUB index failed', e);
      return null;
    });
  }
  return INDEX_CACHE[key];
}

async function buildIndex(
  bookId: string,
  names: string[],
): Promise<EpubIndex | null> {
  const {spine} = await bookDocuments.unpackEpub(bookId);
  if (!spine?.length) {
    return null;
  }

  const wanted = names.map(n => ({raw: n, norm: normalize(n)}));
  const byName: Record<string, EpubHit> = {};
  const locked = new Set<string>();

  for (let i = 0; i < spine.length; i++) {
    if (locked.size === wanted.length) {
      break;
    }
    const path = spine[i];
    let text: string;
    try {
      text = stripTags(await bookDocuments.readUtf8(path));
    } catch {
      continue;
    }
    const normText = ` ${normalize(text)} `;
    const looksProfile =
      /\bpoints\b/i.test(text) || /\bMv\b[\s\S]{0,80}\bFv\b/i.test(text);

    for (const w of wanted) {
      if (locked.has(w.raw) || !w.norm) {
        continue;
      }
      if (!normText.includes(` ${w.norm} `)) {
        continue;
      }
      if (looksProfile) {
        byName[w.raw] = {page: i + 1, path};
        locked.add(w.raw);
      } else if (!byName[w.raw]) {
        byName[w.raw] = {page: i + 1, path};
      }
    }
  }

  return {byName, spine, pageCount: spine.length};
}

export function pathForPage(
  index: EpubIndex,
  pageOneBased: number,
): string | undefined {
  return index.spine[pageOneBased - 1];
}
