/**
 * Jest stand-in for Android BookDocuments: extract real army-guide PDF/EPUB
 * assets on disk so integration tests exercise the live lookup algorithm.
 */
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = path.resolve(__dirname, '../..');
const WORK = path.join(ROOT, '.tmp', 'integration-books');

/** bookId → absolute path to the imported .pdf / .epub */
const bookFiles: Record<string, string> = {};
/** bookId → 1-based page texts (PDF) */
const pdfPages: Record<string, string[]> = {};

export function seedBookFiles(imported: Record<string, string>) {
  for (const [id, p] of Object.entries(imported)) {
    bookFiles[id] = path.isAbsolute(p) ? p : path.join(ROOT, p);
  }
}

function ensurePdfPages(bookId: string): string[] {
  if (pdfPages[bookId]) {
    return pdfPages[bookId];
  }
  const pdf = bookFiles[bookId];
  if (!pdf || !fs.existsSync(pdf)) {
    throw new Error(`E_MISSING: PDF not registered for ${bookId}`);
  }
  const cacheDir = path.join(WORK, `${bookId}-pdf-text`);
  const marker = path.join(cacheDir, '.done');
  if (fs.existsSync(marker)) {
    const count = Number(fs.readFileSync(marker, 'utf8').trim());
    const pages: string[] = [];
    for (let i = 1; i <= count; i++) {
      const f = path.join(cacheDir, `${String(i).padStart(4, '0')}.txt`);
      pages.push(fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
    }
    pdfPages[bookId] = pages;
    return pages;
  }
  fs.mkdirSync(cacheDir, {recursive: true});
  const dump = path.join(os.tmpdir(), `mesbg-${bookId}-pdftotext.txt`);
  execFileSync('pdftotext', ['-layout', pdf, dump], {stdio: 'pipe'});
  let parts = fs.readFileSync(dump, 'utf8').split('\f');
  while (parts.length > 0 && parts[parts.length - 1].trim() === '') {
    parts = parts.slice(0, -1);
  }
  parts.forEach((text, i) => {
    fs.writeFileSync(
      path.join(cacheDir, `${String(i + 1).padStart(4, '0')}.txt`),
      text,
    );
  });
  fs.writeFileSync(marker, String(parts.length));
  try {
    fs.unlinkSync(dump);
  } catch {
    /* ignore */
  }
  pdfPages[bookId] = parts;
  return parts;
}

function unpackEpubLocked(bookId: string): {
  baseDir: string;
  opfDir: string;
  spine: string[];
} {
  const epub = bookFiles[bookId];
  if (!epub || !fs.existsSync(epub)) {
    throw new Error(`E_MISSING: EPUB not registered for ${bookId}`);
  }
  const dest = path.join(WORK, `${bookId}-unpacked`);
  const marker = path.join(dest, '.unpacked');
  if (!fs.existsSync(marker)) {
    fs.rmSync(dest, {recursive: true, force: true});
    fs.mkdirSync(dest, {recursive: true});
    execFileSync('unzip', ['-oq', epub, '-d', dest], {stdio: 'pipe'});
    fs.writeFileSync(marker, '1');
  }
  const container = fs.readFileSync(
    path.join(dest, 'META-INF/container.xml'),
    'utf8',
  );
  const opfRel = /full-path="([^"]+)"/.exec(container)?.[1];
  if (!opfRel) {
    throw new Error('E_OPF: No OPF in container.xml');
  }
  const opfFile = path.join(dest, opfRel);
  const opfDir = path.dirname(opfFile);
  const opf = fs.readFileSync(opfFile, 'utf8');
  const manifest = new Map<string, string>();
  for (const m of opf.matchAll(/<item\s+([^>]+)>/gi)) {
    const attrs = m[1];
    if (!/application\/xhtml\+xml/i.test(attrs)) {
      continue;
    }
    const id = /id="([^"]+)"/.exec(attrs)?.[1];
    const href = /href="([^"]+)"/.exec(attrs)?.[1];
    if (id && href) {
      manifest.set(id, href);
    }
  }
  const spine: string[] = [];
  for (const m of opf.matchAll(/<itemref\s+[^>]*idref="([^"]+)"/gi)) {
    const href = manifest.get(m[1]);
    if (!href) {
      continue;
    }
    spine.push(path.resolve(opfDir, href));
  }
  return {baseDir: dest, opfDir, spine};
}

export const bookDocuments = {
  pickAndStore() {
    return Promise.reject(new Error('not used in integration tests'));
  },
  listStored() {
    return Promise.resolve({} as Record<string, string>);
  },
  removeStored() {
    return Promise.resolve(false);
  },
  openStored() {
    return Promise.resolve(false);
  },
  unpackEpub(bookId: string) {
    return Promise.resolve(unpackEpubLocked(bookId));
  },
  readUtf8(filePath: string) {
    return Promise.resolve(fs.readFileSync(filePath, 'utf8'));
  },
  extractPdfPageTexts(bookId: string) {
    return Promise.resolve(ensurePdfPages(bookId));
  },
  preparePdfTextCache(bookId: string) {
    return Promise.resolve(ensurePdfPages(bookId).length);
  },
  readPdfCachedPage(bookId: string, page: number) {
    const pages = ensurePdfPages(bookId);
    return Promise.resolve(pages[page - 1] ?? '');
  },
  setPhoneRotationAllowed() {
    return Promise.resolve(false);
  },
  applyEpubWebViewSettings() {
    return Promise.resolve(false);
  },
};
