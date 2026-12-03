/**
 * Supplemental: trackable catalog profiles with no page in the three army-guide
 * confirmation lists (external / supplement material). Not expected to resolve
 * against LoTR / Hobbit / ME.
 */
jest.mock('../utils/bookDocuments', () =>
  require('./helpers/nodeBookDocuments'),
);

import {lookupCharacterInArmyGuides} from '../utils/characterBookLookup';
import {getTrackableMesbgProfiles} from '../utils/mesbgProfiles';
import {
  ARMY_GUIDE_IMPORTED,
  expectedFromLists,
  setupArmyGuideBooks,
} from './helpers/armyGuideIntegration';

const cases = getTrackableMesbgProfiles()
  .map(p => ({name: p.name, expected: expectedFromLists(p.name)}))
  .filter(c => c.expected === undefined);

jest.setTimeout(10 * 60 * 1000);

beforeAll(() => {
  setupArmyGuideBooks();
});

describe('supplemental · trackable catalog (outside three army guides)', () => {
  it.each(cases)('$name', async ({name}) => {
    expect(expectedFromLists(name)).toBeUndefined();
    // Soft guesses are UI-only; confirmation still expects no high match.
    const hit = await lookupCharacterInArmyGuides(name, ARMY_GUIDE_IMPORTED, [], [], {
      allowSoft: false,
    });
    expect(hit).toBeNull();
  });
});
