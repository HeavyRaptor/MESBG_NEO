/**
 * Integration: trackable catalog profiles that belong on the three army guides.
 * Live lookup vs confirmation-list expectations (JSON not fed into lookup).
 */
jest.mock('../utils/bookDocuments', () =>
  require('./helpers/nodeBookDocuments'),
);

import {
  lookupCharacterInArmyGuides,
  MIN_PROFILE_SCORE,
} from '../utils/characterBookLookup';
import {getTrackableMesbgProfiles} from '../utils/mesbgProfiles';
import {
  ARMY_GUIDE_IMPORTED,
  expectedFromLists,
  setupArmyGuideBooks,
} from './helpers/armyGuideIntegration';

const cases = getTrackableMesbgProfiles()
  .map(p => ({name: p.name, expected: expectedFromLists(p.name)}))
  .filter(c => c.expected !== undefined);

jest.setTimeout(10 * 60 * 1000);

beforeAll(() => {
  setupArmyGuideBooks();
});

describe('Trackable catalog → army-guide confirmation pages (live books)', () => {
  it.each(cases)('$name', async ({name, expected}) => {
    const hit = await lookupCharacterInArmyGuides(name, ARMY_GUIDE_IMPORTED, [], [], {
      allowSoft: false,
    });
    expect(hit).not.toBeNull();
    expect(hit!.confidence).toBe('high');
    expect(hit!.score).toBeGreaterThanOrEqual(MIN_PROFILE_SCORE);
    expect(hit!.bookId).toBe(expected!.bookId);
    expect(hit!.format).toBe(expected!.format);
    expect(hit!.page).toBe(expected!.page);
  });
});
