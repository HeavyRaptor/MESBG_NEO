/**
 * Live profile-page scoring tests (no static page maps in the algorithm).
 */
import fs from 'fs';
import path from 'path';
import {bestPageInBook, scoreProfilePage} from '../utils/characterBookLookup';

const fixture = (name: string) =>
  fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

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
