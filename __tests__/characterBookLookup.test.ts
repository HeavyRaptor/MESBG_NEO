/**
 * Profile-page lookup vs curated known-good pages.
 * Armies of LoTR PDF only for now — Hobbit / Middle-earth suites are skipped
 * (ME uses live PdfBox extract on device, not a static index).
 */
import fs from 'fs';
import path from 'path';
import lotrPdfProfilePages from '../assets/books/lotrPdfProfilePages.json';
import {
  bestPageInBook,
  lookupInStaticIndex,
  scoreProfilePage,
} from '../utils/characterBookLookup';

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

const fixture = (name: string) =>
  fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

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

  it('maps Saruman to curated PDF page 160', () => {
    const hit = lookupInStaticIndex('Saruman', imported);
    expect(hit).toEqual(
      expect.objectContaining({
        bookId: 'armies-lotr',
        format: 'pdf',
        page: 160,
      }),
    );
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

describe('Saruman live scoring (LoTR EPUB spine)', () => {
  const beechbone = fixture('lotrEpubSpine25-beechbone.txt');
  const birchseed = fixture('lotrEpubSpine26-birchseed.txt');
  const saruman = fixture('lotrEpubSpine159-saruman.txt');
  const competitors = [
    'Saruman',
    'Saruman the White',
    'Beechbone',
    'Birchseed',
    'Gríma Wormtongue',
    'Treebeard',
  ];

  it('does not treat Beechbone / Birchseed flavor mentions as Saruman headers', () => {
    // Prose like "filth of Saruman … Beechbone 150 points" must stay weak.
    expect(scoreProfilePage(beechbone, 'Saruman')).toBeLessThan(100);
    expect(scoreProfilePage(birchseed, 'Saruman')).toBeLessThan(100);
    expect(scoreProfilePage(saruman, 'Saruman')).toBeGreaterThanOrEqual(100);
  });

  it('picks the Saruman spine page, not Beechbone or Birchseed', () => {
    const pages = Array.from({length: 159}, () => '');
    pages[24] = beechbone;
    pages[25] = birchseed;
    pages[158] = saruman;
    const hit = bestPageInBook(pages, 'Saruman', {competitors});
    expect(hit).not.toBeNull();
    expect(hit!.page).toBe(159);
  });
});

describe.skip('Armies of the Hobbit profile pages', () => {
  it('placeholder — no curated map yet', () => {});
});

describe.skip('Armies of Middle-earth profile pages', () => {
  it('placeholder — live PdfBox extract on device', () => {});
});
