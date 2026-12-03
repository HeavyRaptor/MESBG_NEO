/**
 * Live profile-page scoring tests (no static page maps in the algorithm).
 */
import fs from 'fs';
import path from 'path';
import {
  bestPageInBook,
  nameVariants,
  scoreProfilePage,
} from '../utils/characterBookLookup';

const fixture = (name: string) =>
  fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

describe('nameVariants — Leader / Siege Veteran', () => {
  it('strips trailing Leader for army-role catalog names', () => {
    expect(nameVariants('Uruk-hai Captain Leader')).toContain(
      'uruk hai captain',
    );
    expect(nameVariants('Dragon Leader')).toContain('dragon');
  });

  it('maps Siege Veteran to Siege Crew / Crew title forms', () => {
    const v = nameVariants('Minas Tirith Siege Veteran');
    expect(v).toContain('minas tirith siege crew');
    expect(nameVariants('Iron Hills Siege Veteran')).toContain(
      'iron hills siege crew',
    );
  });

  it('scores a Siege Crew title page for a Siege Veteran catalog name', () => {
    const page = `
MINAS TIRITH SIEGE CREW
WARGEAR
Hand weapon.
GONDOR BATTLECRY TREBUCHET (SIEGE ENGINE)
`;
    expect(
      scoreProfilePage(page, 'Minas Tirith Siege Veteran'),
    ).toBeGreaterThanOrEqual(90);
  });
});

describe('army-list penalty vs option-heavy profile sheets', () => {
  it('does not crush a strong NAME…POINTS header with many option dots', () => {
    const page = `
WAR MUMAK OF HARAD ...........................................................250 POINTS
A War Mumak comprises a commander, beast, and Howdah.
WARGEAR
Tusks (hand weapons).
Mv Fv
OPTIONS
Gnarled Hide...........................................................25 points
Rocks .......................................................................20 points
Sigils of Defiance ...................................................20 points
Tusk Weapons ........................................................20 points
Foul Temperament .................................................15 points
Rappelling Lines ....................................................10 points
Mahud Beastmaster Chieftain............................25 points
Banner.....................................................................25 points
`;
    expect(scoreProfilePage(page, 'War Mumak of Harad')).toBeGreaterThanOrEqual(
      90,
    );
  });

  it('still penalizes army-composition list pages without a profile header', () => {
    const page = `
ARMY COMPOSITION
HEROES OF LEGEND
WARRIORS
Frodo Baggins ..........................................................80 points
Samwise Gamgee....................................................45 points
Captain of Minas Tirith ..................................60 points
Ranger of Gondor ....................................................8 points
`;
    expect(scoreProfilePage(page, 'Frodo Baggins')).toBeLessThan(90);
  });
});

describe('King of Men realm variants', () => {
  it('scores the shared King of Men title without requiring the realm paren', () => {
    const page = `
KING OF MEN
WARGEAR
Armour, hand weapon.
Mv Fv S D A W C
Might Will Fate
SPECIAL RULES
`;
    for (const name of [
      'King of Men (Arnor)',
      'King of Men (Dale)',
      'King of Men (Gondor)',
      'King of Men (Numenor)',
      'King of Men (Rohan)',
    ]) {
      expect(scoreProfilePage(page, name)).toBeGreaterThanOrEqual(90);
    }
  });
});

describe('softFallback bestPageInBook', () => {
  it('returns a soft hit when best score is in (0, MIN)', () => {
    // Name mention without profile chrome — positive but below MIN_PROFILE_SCORE.
    const pages = [
      'Some unrelated fluff about a ranger.',
      'Later the chronicle names the King of Men among other lords.',
      'Empty page',
    ];
    const soft = bestPageInBook(pages, 'King of Men', {
      softFallback: true,
      competitors: ['King of Men', 'Aragorn'],
    });
    expect(soft).not.toBeNull();
    expect(soft!.confidence).toBe('soft');
    expect(soft!.score).toBeGreaterThan(0);
    expect(soft!.score).toBeLessThan(90);
    expect(soft!.page).toBe(2);
  });

  it('returns null when every page scores 0 even with softFallback', () => {
    const pages = ['zzz nothing here', 'still empty'];
    expect(
      bestPageInBook(pages, 'Completely Unknown Hero Xyz', {
        softFallback: true,
        competitors: [],
      }),
    ).toBeNull();
  });

  it('prefers a high owned hit over softFallback', () => {
    const profile = `
SARUMAN
WARGEAR
Staff of power.
Mv Fv S D A W C
Might Will Fate
`;
    const pages = ['mention of Saruman in lore', profile];
    const hit = bestPageInBook(pages, 'Saruman', {
      softFallback: true,
      competitors: ['Saruman', 'Gríma Wormtongue'],
    });
    expect(hit).not.toBeNull();
    expect(hit!.confidence).toBe('high');
    expect(hit!.page).toBe(2);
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
