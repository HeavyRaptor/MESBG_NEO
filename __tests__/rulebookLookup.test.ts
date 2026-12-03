/**
 * Live rulebook section + entry lookup vs confirmation lists (JSON not fed into lookup).
 */
jest.mock('../utils/bookDocuments', () =>
  require('./helpers/nodeBookDocuments'),
);

import {pagesForBook} from '../utils/characterBookLookup';
import {
  locateRulebookSections,
  lookupRulebookEntry,
  lookupRulebookSection,
  MIN_RULE_SCORE,
  RULEBOOK_ID,
} from '../utils/rulebookLookup';
import {
  RULEBOOK_HEROIC,
  RULEBOOK_IMPORTED,
  RULEBOOK_MAGIC,
  RULEBOOK_SECTIONS,
  RULEBOOK_SPECIAL,
  RULEBOOK_WARGEAR,
  setupRulebook,
} from './helpers/rulebookIntegration';

jest.setTimeout(5 * 60 * 1000);

beforeAll(() => {
  setupRulebook();
});

describe('Rulebook section locate (live EPUB)', () => {
  it('finds confirmation section starts within ±2 pages', async () => {
    const source = await pagesForBook(RULEBOOK_ID, RULEBOOK_IMPORTED.rulebook);
    expect(source).not.toBeNull();
    const found = await locateRulebookSections(source!);
    for (const [id, expected] of Object.entries(RULEBOOK_SECTIONS.entries)) {
      const page = found[id as keyof typeof found];
      expect(page).toBeDefined();
      expect(Math.abs((page as number) - expected)).toBeLessThanOrEqual(2);
    }
  });

  it('lookupRulebookSection opens Universal Heroic Actions at p.80', async () => {
    const hit = await lookupRulebookSection(
      'universal-heroic-actions',
      RULEBOOK_IMPORTED,
    );
    expect(hit).not.toBeNull();
    expect(hit!.page).toBe(RULEBOOK_SECTIONS.entries['universal-heroic-actions']);
  });
});

describe('Rulebook special rules (live)', () => {
  it.each(Object.entries(RULEBOOK_SPECIAL.entries))(
    '%s → page %s',
    async (name, expectedPage) => {
      const hit = await lookupRulebookEntry(name, RULEBOOK_IMPORTED, {
        kind: 'special-rule',
        allowSoft: false,
      });
      expect(hit).not.toBeNull();
      expect(hit!.confidence).toBe('high');
      expect(hit!.score).toBeGreaterThanOrEqual(MIN_RULE_SCORE);
      expect(hit!.page).toBe(expectedPage);
    },
  );
});

describe('Rulebook magical powers (live)', () => {
  it.each(Object.entries(RULEBOOK_MAGIC.entries))(
    '%s → page %s',
    async (name, expectedPage) => {
      const hit = await lookupRulebookEntry(name, RULEBOOK_IMPORTED, {
        kind: 'magical-power',
        allowSoft: false,
      });
      expect(hit).not.toBeNull();
      expect(hit!.confidence).toBe('high');
      expect(hit!.page).toBe(expectedPage);
    },
  );
});

describe('Rulebook heroic actions (live)', () => {
  it.each(Object.entries(RULEBOOK_HEROIC.entries))(
    '%s → page %s',
    async (name, expectedPage) => {
      const hit = await lookupRulebookEntry(name, RULEBOOK_IMPORTED, {
        kind: 'heroic-action',
        allowSoft: false,
      });
      expect(hit).not.toBeNull();
      expect(hit!.confidence).toBe('high');
      expect(hit!.page).toBe(expectedPage);
    },
  );
});

describe('Rulebook wargear (live)', () => {
  it.each(Object.entries(RULEBOOK_WARGEAR.entries))(
    '%s → page %s',
    async (name, expectedPage) => {
      const hit = await lookupRulebookEntry(name, RULEBOOK_IMPORTED, {
        kind: 'wargear',
        allowSoft: false,
      });
      expect(hit).not.toBeNull();
      expect(hit!.confidence).toBe('high');
      expect(hit!.page).toBe(expectedPage);
    },
  );
});

describe('Character-unique special rules', () => {
  it('does not high-match a unique profile rule', async () => {
    const hit = await lookupRulebookEntry(
      'A Chance for Faramir, Captain of Gondor to show his Quality',
      RULEBOOK_IMPORTED,
      {kind: 'special-rule', allowSoft: false},
    );
    expect(hit).toBeNull();
  });

  it('normalizes Dominant (3) to Dominant', async () => {
    const hit = await lookupRulebookEntry('Dominant (3)', RULEBOOK_IMPORTED, {
      kind: 'special-rule',
      allowSoft: false,
    });
    expect(hit).not.toBeNull();
    expect(hit!.page).toBe(RULEBOOK_SPECIAL.entries.Dominant);
  });

  it('matches US spelling Heroic Channeling to Channelling', async () => {
    const hit = await lookupRulebookEntry('Heroic Channeling', RULEBOOK_IMPORTED, {
      kind: 'heroic-action',
      allowSoft: false,
    });
    expect(hit).not.toBeNull();
    expect(hit!.page).toBe(RULEBOOK_HEROIC.entries['Heroic Channelling']);
  });

  it('matches US spelling Heroic Defense to Defence', async () => {
    const hit = await lookupRulebookEntry('Heroic Defense', RULEBOOK_IMPORTED, {
      kind: 'heroic-action',
      allowSoft: false,
    });
    expect(hit).not.toBeNull();
    expect(hit!.page).toBe(RULEBOOK_HEROIC.entries['Heroic Defence']);
  });
});
