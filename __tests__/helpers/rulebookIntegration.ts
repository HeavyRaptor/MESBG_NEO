/**
 * Shared setup for rules-manual integration tests.
 * Confirmation JSON is expectations only — never fed into lookup.
 */
import fs from 'fs';
import path from 'path';
import rulebookEpubHeroicActionsPages from '../../assets/books/rulebookEpubHeroicActionsPages.json';
import rulebookEpubMagicalPowersPages from '../../assets/books/rulebookEpubMagicalPowersPages.json';
import rulebookEpubSections from '../../assets/books/rulebookEpubSections.json';
import rulebookEpubSpecialRulesPages from '../../assets/books/rulebookEpubSpecialRulesPages.json';
import rulebookEpubWargearPages from '../../assets/books/rulebookEpubWargearPages.json';
import {clearBookPageTextCache} from '../../utils/characterBookLookup';
import {seedBookFiles} from './nodeBookDocuments';

export type ConfirmationMap = {
  meta: {bookId: string; format: string; sectionId?: string};
  entries: Record<string, number>;
};

export const RULEBOOK_SECTIONS = rulebookEpubSections as ConfirmationMap;
export const RULEBOOK_SPECIAL = rulebookEpubSpecialRulesPages as ConfirmationMap;
export const RULEBOOK_MAGIC = rulebookEpubMagicalPowersPages as ConfirmationMap;
export const RULEBOOK_HEROIC = rulebookEpubHeroicActionsPages as ConfirmationMap;
export const RULEBOOK_WARGEAR = rulebookEpubWargearPages as ConfirmationMap;

const ROOT = path.resolve(__dirname, '../..');

export const RULEBOOK_IMPORTED = {
  rulebook: path.join(ROOT, 'assets/epub/rulebook.epub'),
};

export function setupRulebook() {
  const p = RULEBOOK_IMPORTED.rulebook;
  if (!fs.existsSync(p)) {
    throw new Error(`Missing rulebook EPUB for integration test: ${p}`);
  }
  seedBookFiles(RULEBOOK_IMPORTED);
  clearBookPageTextCache();
}
