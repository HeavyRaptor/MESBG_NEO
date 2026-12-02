/**
 * Profile-page lookup vs curated known-good pages.
 * Armies of LoTR PDF only for now — Hobbit / Middle-earth suites are skipped.
 *
 * These tests exercise lookupInStaticIndex + lotrPdfProfilePages.json only.
 * They do not cover AsyncStorage cache or on-device EPUB/ME imports — a stale
 * cache (e.g. Aragorn → ME Halbarad p49) can still win on device until the
 * BookContext character-book cache key is bumped.
 */
import lotrPdfProfilePages from '../assets/books/lotrPdfProfilePages.json';
import {lookupInStaticIndex} from '../utils/characterBookLookup';

type LotrGolden = {
  meta: {bookId: string; format: string};
  entries: Record<string, number>;
};

const golden = lotrPdfProfilePages as LotrGolden;
const LOTR_PDF_PATH = '/imported/Armies of LotR.pdf';
const LOTR_EPUB_PATH = '/imported/armies-lotr.epub';

const lotrEntries = Object.entries(golden.entries).map(([name, page]) => ({
  name,
  page,
}));

describe('Armies of LoTR PDF (curated pages)', () => {
  const imported = {'armies-lotr': LOTR_PDF_PATH};

  it('has curated entries', () => {
    expect(lotrEntries.length).toBeGreaterThan(100);
    expect(golden.meta.bookId).toBe('armies-lotr');
    expect(golden.meta.format).toBe('pdf');
  });

  it.each(lotrEntries)('$name → page $page', ({name, page}) => {
    const hit = lookupInStaticIndex(name, imported);
    expect(hit).not.toBeNull();
    expect(hit!.bookId).toBe('armies-lotr');
    expect(hit!.format).toBe('pdf');
    expect(hit!.page).toBe(page);
  });

  it('does not apply the PDF map when LoTR is imported as EPUB', () => {
    const hit = lookupInStaticIndex('Frodo Baggins', {
      'armies-lotr': LOTR_EPUB_PATH,
    });
    expect(hit).toBeNull();
  });

  it('returns null when LoTR is not imported', () => {
    expect(lookupInStaticIndex('Frodo Baggins', {})).toBeNull();
  });
});

describe.skip('Armies of the Hobbit profile pages', () => {
  it('placeholder — no curated map yet', () => {});
});

describe.skip('Armies of Middle-earth profile pages', () => {
  it('placeholder — no curated map yet', () => {});
});
