import {NativeModules, Platform} from 'react-native';

export type PickAndStoreResult = {
  bookId: string;
  path: string;
  format?: string;
  displayName?: string;
};

type BookDocumentsNative = {
  pickAndStore: (bookId: string) => Promise<PickAndStoreResult>;
  listStored: () => Promise<Record<string, string>>;
  removeStored: (bookId: string) => Promise<boolean>;
  openStored: (
    bookId: string,
    page: number,
    opts?: {characterName?: string; bookId?: string},
  ) => Promise<boolean>;
  unpackEpub: (
    bookId: string,
  ) => Promise<{baseDir: string; opfDir: string; spine: string[]}>;
  readUtf8: (path: string) => Promise<string>;
  extractPdfPageTexts: (bookId: string) => Promise<string[]>;
  setPhoneRotationAllowed: (allowed: boolean) => Promise<boolean>;
  applyEpubWebViewSettings: () => Promise<boolean>;
};

const Native = NativeModules.BookDocuments as BookDocumentsNative | undefined;

function requireNative(): BookDocumentsNative {
  if (!Native || Platform.OS !== 'android') {
    throw new Error('BookDocuments is only available on Android');
  }
  return Native;
}

export const bookDocuments = {
  pickAndStore(bookId: string) {
    return requireNative().pickAndStore(bookId);
  },
  listStored() {
    if (!Native || Platform.OS !== 'android') {
      return Promise.resolve({} as Record<string, string>);
    }
    return Native.listStored();
  },
  removeStored(bookId: string) {
    return requireNative().removeStored(bookId);
  },
  openStored(
    bookId: string,
    page = 1,
    opts?: {characterName?: string; bookId?: string},
  ) {
    return requireNative().openStored(bookId, page, opts ?? null);
  },
  unpackEpub(bookId: string) {
    return requireNative().unpackEpub(bookId);
  },
  readUtf8(path: string) {
    return requireNative().readUtf8(path);
  },
  extractPdfPageTexts(bookId: string) {
    return requireNative().extractPdfPageTexts(bookId);
  },
  setPhoneRotationAllowed(allowed: boolean) {
    if (!Native || Platform.OS !== 'android') {
      return Promise.resolve(false);
    }
    return Native.setPhoneRotationAllowed(allowed);
  },
  applyEpubWebViewSettings() {
    if (!Native || Platform.OS !== 'android') {
      return Promise.resolve(false);
    }
    return Native.applyEpubWebViewSettings();
  },
};
