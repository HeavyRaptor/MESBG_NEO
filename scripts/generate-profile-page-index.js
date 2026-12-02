#!/usr/bin/env node
/**
 * Build assets/books/profilePageIndex.json by scoring catalog names against
 * local PDF page text (pdftotext). Used so OCR-heavy PDFs (e.g. Armies of
 * Middle-earth) resolve without on-device PdfBox over a 200MB+ file.
 *
 * Requires: pdftotext (poppler)
 *
 *   node scripts/generate-profile-page-index.js
 */
const {execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const CATALOG = path.join(ROOT, 'assets', 'mesbg_profiles.json');
const OUT = path.join(ROOT, 'assets', 'books', 'profilePageIndex.json');
const MIN_PROFILE_SCORE = 100;

const SOURCES = [
  {
    bookId: 'armies-middle-earth',
    pdf: path.join(ROOT, 'assets', 'pdf', 'Armies of Middle-Earth.pdf'),
    format: 'pdf',
  },
];

function normalize(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const GENERIC_PAREN_ALIASES = new Set([
  'man',
  'men',
  'elf',
  'elves',
  'dwarf',
  'dwarves',
  'hobbit',
  'orc',
  'orcs',
  'uruk',
  'goblin',
  'troll',
  'bear',
  'spider',
  'warg',
  'horse',
  'pony',
  'spirit',
  'monster',
  'hero',
  'warrior',
  'infantry',
  'cavalry',
]);

function nameVariants(displayName) {
  const out = [];
  const add = v => {
    if (v && !out.includes(v)) {
      out.push(v);
    }
  };
  add(normalize(displayName));
  add(normalize(displayName.replace(/\([^)]*\)/g, ' ')));
  add(normalize(displayName.split(',')[0].replace(/\([^)]*\)/g, ' ')));
  const paren = /\(([^)]+)\)/.exec(displayName);
  if (paren) {
    const alias = normalize(paren[1]);
    if (alias && !GENERIC_PAREN_ALIASES.has(alias)) {
      add(alias);
    }
  }
  return out.sort((a, b) => b.length - a.length);
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasTitleLine(raw, variant) {
  const esc = escapeRe(variant).replace(/ /g, '[\\s.\\u2026·]+');
  const re = new RegExp(
    `(?:^|[\\n\\r])\\s*${esc}\\s*[.\\u2026·]*\\s*(?=[\\n\\r]|$)`,
    'im',
  );
  return re.test(raw);
}

function scoreProfilePage(text, displayName) {
  const raw = text;
  const nt = ` ${normalize(raw)} `;
  const baseName = normalize(displayName.replace(/\([^)]*\)/g, ' '));
  let best = 0;

  for (const variant of nameVariants(displayName)) {
    if (!variant || !nt.includes(` ${variant} `)) {
      continue;
    }
    const tokenCount = variant.split(' ').filter(Boolean).length;
    let score = tokenCount >= 2 ? 15 : 5;
    let strongHeader = false;

    const headerRe = new RegExp(
      `${escapeRe(variant).replace(/ /g, '\\s+')}[\\s\\S]{0,80}?\\d+\\s*points`,
      'i',
    );
    if (headerRe.test(nt)) {
      score += 130;
      strongHeader = true;
    } else if (hasTitleLine(raw, variant)) {
      score += 120;
      strongHeader = true;
    }
    if (/(^|[^A-Za-z])\d+\s*points\b/i.test(raw)) {
      score += 25;
    }
    if (/\bwargear\b/i.test(nt)) {
      score += 30;
    }
    if (
      /\bm+v\b[\s\S]{0,80}\bfv\b/i.test(nt) ||
      /\bm\s*v\b[\s\S]{0,80}\bf\s*v\b/i.test(nt)
    ) {
      score += 35;
    }
    if (/\bunit type\b/i.test(nt)) {
      score += 15;
    }
    if (/\bheroic actions?\b/i.test(nt) || /\bspecial rules?\b/i.test(nt)) {
      score += 15;
    }
    if (/\brace\b/i.test(nt) && /\bfaction\b/i.test(nt)) {
      score += 15;
    }
    const pointsCount = (raw.match(/\bPOINTS\b/gi) ?? []).length;
    if (pointsCount >= 8) {
      score -= 80;
    }
    if (
      baseName &&
      variant === baseName &&
      /\([^)]+\)/.test(displayName) &&
      hasTitleLine(raw, `${baseName} the bear`)
    ) {
      score -= 150;
    }
    if (
      / the bear$/.test(normalize(displayName)) &&
      variant === normalize(displayName) &&
      hasTitleLine(raw, baseName) &&
      !hasTitleLine(raw, variant)
    ) {
      score -= 80;
    }
    if (tokenCount < 2 && !strongHeader) {
      score = Math.min(score, 40);
    } else if (tokenCount < 2 && score < MIN_PROFILE_SCORE) {
      score = Math.min(score, 40);
    }
    best = Math.max(best, score);
  }
  return best;
}

function extractPages(pdfPath, destDir) {
  fs.mkdirSync(destDir, {recursive: true});
  const info = execFileSync('pdfinfo', [pdfPath], {encoding: 'utf8'});
  const m = /Pages:\s+(\d+)/.exec(info);
  const pageCount = m ? Number(m[1]) : 0;
  for (let i = 1; i <= pageCount; i++) {
    const out = path.join(destDir, `${String(i).padStart(4, '0')}.txt`);
    execFileSync(
      'pdftotext',
      ['-f', String(i), '-l', String(i), pdfPath, out],
      {stdio: 'ignore'},
    );
  }
  return pageCount;
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
  const profiles = catalog.profiles || [];
  /** @type {Record<string, {bookId: string, page: number, score: number, format: string}>} */
  const entries = {};

  for (const src of SOURCES) {
    if (!fs.existsSync(src.pdf)) {
      console.warn(`Skip ${src.bookId}: missing ${src.pdf}`);
      continue;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `mesbg-${src.bookId}-`));
    console.log(`Extracting ${src.pdf} …`);
    const pageCount = extractPages(src.pdf, tmp);
    const pages = [];
    for (let i = 1; i <= pageCount; i++) {
      const f = path.join(tmp, `${String(i).padStart(4, '0')}.txt`);
      pages.push(fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
    }
    fs.rmSync(tmp, {recursive: true, force: true});

    let hits = 0;
    for (const profile of profiles) {
      const name = profile.name;
      let bestScore = 0;
      let bestPage = 0;
      const variants = nameVariants(name);
      for (let i = 0; i < pages.length; i++) {
        const text = pages[i];
        if (!text || text.length < 20) {
          continue;
        }
        const nt = normalize(text);
        if (!variants.some(v => v && nt.includes(v))) {
          continue;
        }
        const score = scoreProfilePage(text, name);
        if (score > bestScore) {
          bestScore = score;
          bestPage = i + 1;
        }
      }
      if (bestScore >= MIN_PROFILE_SCORE && bestPage) {
        const prev = entries[name];
        if (!prev || bestScore > prev.score) {
          entries[name] = {
            bookId: src.bookId,
            page: bestPage,
            score: bestScore,
            format: src.format,
          };
          hits += 1;
        }
      }
    }
    console.log(`  ${src.bookId}: ${hits} profile hits / ${pageCount} pages`);
  }

  const out = {
    meta: {
      generatedAt: new Date().toISOString(),
      entryCount: Object.keys(entries).length,
      sources: SOURCES.map(s => s.bookId),
    },
    entries,
  };
  fs.mkdirSync(path.dirname(OUT), {recursive: true});
  fs.writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Wrote ${OUT} (${out.meta.entryCount} entries)`);
}

main();
