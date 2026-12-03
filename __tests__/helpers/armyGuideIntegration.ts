/**
 * Shared setup for army-guide profile-page integration tests.
 * Confirmation JSON is expectations only — never fed into lookup.
 */
import fs from 'fs';
import path from 'path';
import hobbitEpubProfilePages from '../../assets/books/hobbitEpubProfilePages.json';
import lotrPdfProfilePages from '../../assets/books/lotrPdfProfilePages.json';
import mePdfProfilePages from '../../assets/books/mePdfProfilePages.json';
import {clearBookPageTextCache} from '../../utils/characterBookLookup';
import {seedBookFiles} from './nodeBookDocuments';

export type ConfirmationMap = {
  meta: {bookId: string; format: string};
  entries: Record<string, number>;
};

export const CONFIRMATION_MAPS: ConfirmationMap[] = [
  lotrPdfProfilePages as ConfirmationMap,
  hobbitEpubProfilePages as ConfirmationMap,
  mePdfProfilePages as ConfirmationMap,
];

/** First hit in LoTR → Hobbit → ME order (test expectations only). */
export function expectedFromLists(
  name: string,
): {bookId: string; format: string; page: number} | undefined {
  for (const map of CONFIRMATION_MAPS) {
    const page = map.entries[name];
    if (typeof page === 'number') {
      return {bookId: map.meta.bookId, format: map.meta.format, page};
    }
  }
  return undefined;
}

const ROOT = path.resolve(__dirname, '../..');

export const ARMY_GUIDE_IMPORTED = {
  'armies-lotr': path.join(ROOT, 'assets/pdf/Armies of LotR.pdf'),
  'armies-hobbit': path.join(ROOT, 'assets/epub/armies-hobbit.epub'),
  'armies-middle-earth': path.join(
    ROOT,
    'assets/pdf/Armies of Middle-Earth.pdf',
  ),
};

export function setupArmyGuideBooks() {
  for (const p of Object.values(ARMY_GUIDE_IMPORTED)) {
    if (!fs.existsSync(p)) {
      throw new Error(`Missing army-guide book for integration test: ${p}`);
    }
  }
  seedBookFiles(ARMY_GUIDE_IMPORTED);
  clearBookPageTextCache();
}
