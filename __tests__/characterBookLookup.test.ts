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
    expect(nameVariants('Iron Hills Dwarf Siege Veteran')).toContain(
      'iron hills dwarf crew',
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
