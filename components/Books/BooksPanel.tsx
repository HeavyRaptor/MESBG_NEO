import React, {useState} from 'react';
import {Linking, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useBooks} from '../../context/BookContext';
import {BookCatalogEntry} from '../../types/books';

/**
 * Manage user-imported rulebooks. Official slots + freeform Other.
 */
export const BooksPanel: React.FC<{onClose: () => void}> = ({onClose}) => {
  const theme = useTheme();
  const {
    officialCatalog,
    otherBooks,
    imported,
    importBook,
    addOtherBook,
    removeBook,
    isBookImported,
  } = useBooks();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openOfficialStore = async (url: string) => {
    setError(null);
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        setError('Could not open store link');
        return;
      }
      await Linking.openURL(url);
    } catch (e: any) {
      setError(e?.message ?? 'Could not open store link');
    }
  };

  const armyGuides = officialCatalog.filter(b => b.section === 'army-guides');
  const rulebooks = officialCatalog.filter(b => b.section === 'rulebook');

  const onImport = async (bookId: string) => {
    setError(null);
    setBusyId(bookId);
    try {
      await importBook(bookId);
    } catch (e: any) {
      if (e?.code !== 'E_PICK_CANCELLED') {
        setError(e?.message ?? 'Import failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  const onAddOther = async () => {
    setError(null);
    setBusyId('__add_other__');
    try {
      await addOtherBook();
    } catch (e: any) {
      if (e?.code !== 'E_PICK_CANCELLED') {
        setError(e?.message ?? 'Import failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  const onRemove = async (bookId: string) => {
    setError(null);
    setBusyId(bookId);
    try {
      await removeBook(bookId);
    } catch (e: any) {
      setError(e?.message ?? 'Remove failed');
    } finally {
      setBusyId(null);
    }
  };

  const formatOf = (bookId: string) => {
    const path = imported[bookId];
    if (!path) {
      return null;
    }
    return path.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf';
  };

  const BookRow = ({
    book,
    showExpected,
  }: {
    book: BookCatalogEntry;
    showExpected?: boolean;
  }) => {
    const isImported = isBookImported(book.id);
    const format = formatOf(book.id);
    const busy = busyId === book.id;
    return (
      <View
        style={[styles.row, {borderColor: theme.colors.outlineVariant}]}>
        <View style={styles.rowText}>
          <Text
            style={[styles.bookTitle, {color: theme.colors.onSurface}]}
            numberOfLines={2}>
            {book.title}
          </Text>
          <Text
            style={[styles.meta, {color: theme.colors.onSurfaceVariant}]}>
            {isImported ? `Imported · ${format}` : 'Not imported'}
          </Text>
          {showExpected && book.expectedFilenames?.[0] ? (
            <Text
              style={[
                styles.filenames,
                {color: theme.colors.onSurfaceVariant},
              ]}
              numberOfLines={2}>
              e.g. {book.expectedFilenames[0]}
            </Text>
          ) : null}
        </View>
        <View style={styles.rowActions}>
          {book.officialStoreUrl ? (
            <Pressable
              disabled={busy}
              onPress={() => openOfficialStore(book.officialStoreUrl!)}
              style={({pressed}) => [
                styles.action,
                {
                  borderColor: theme.colors.outline,
                  opacity: busy ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}>
              <Text
                style={[
                  styles.actionLabel,
                  {color: theme.colors.onSurface},
                ]}>
                BUY OFFICIAL
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            disabled={busy}
            onPress={() => onImport(book.id)}
            style={({pressed}) => [
              styles.action,
              {
                borderColor: NOTHING_RED,
                opacity: busy ? 0.4 : pressed ? 0.7 : 1,
              },
            ]}>
            <Text style={[styles.actionLabel, {color: NOTHING_RED}]}>
              {isImported ? 'REPLACE' : 'IMPORT'}
            </Text>
          </Pressable>
          {isImported ? (
            <Pressable
              disabled={busy}
              onPress={() => onRemove(book.id)}
              style={({pressed}) => [
                styles.action,
                {
                  borderColor: theme.colors.outline,
                  opacity: busy ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}>
              <Text
                style={[
                  styles.actionLabel,
                  {color: theme.colors.onSurface},
                ]}>
                REMOVE
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  const Section = ({
    label,
    children,
  }: {
    label: string;
    children: React.ReactNode;
  }) => (
    <View style={styles.section}>
      <Text style={[styles.sectionLabel, {color: theme.colors.onSurfaceVariant}]}>
        {label}
      </Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );

  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outline,
        },
      ]}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.header}>
          <Text style={[styles.title, {color: theme.colors.onSurface}]}>
            BOOKS
          </Text>
          <Pressable
            onPress={onClose}
            style={({pressed}) => [
              styles.closeBtn,
              {borderColor: theme.colors.outline, opacity: pressed ? 0.7 : 1},
            ]}>
            <Text style={{color: theme.colors.onSurface, fontWeight: '700'}}>
              CLOSE
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.hint, {color: theme.colors.onSurfaceVariant}]}>
          Books are not bundled. You should own a copy of any book you use. BUY
          OFFICIAL opens the Games Workshop hardback listing — that purchase
          does not unlock the app or provide a file; IMPORT the EPUB or PDF you
          already have. EPUB is recommended; PDFs need selectable text — a bad
          scan may cause profile lookup issues. Other is for supplements, campagins,
          homebrew, etc (for future updates).
        </Text>

        {error ? (
          <Text style={[styles.error, {color: NOTHING_RED}]}>{error}</Text>
        ) : null}

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}>
          <Section label="ARMY GUIDES">
            {armyGuides.map(book => (
              <BookRow key={book.id} book={book} showExpected />
            ))}
          </Section>

          <Section label="RULEBOOK">
            {rulebooks.map(book => (
              <BookRow key={book.id} book={book} showExpected />
            ))}
          </Section>

          <Section label="OTHER">
            {otherBooks.length === 0 ? (
              <Text
                style={[
                  styles.emptyOther,
                  {color: theme.colors.onSurfaceVariant},
                ]}>
                No extra books yet — supplements, scans, homebrew, etc.
              </Text>
            ) : (
              otherBooks.map(book => <BookRow key={book.id} book={book} />)
            )}
            <Pressable
              disabled={busyId === '__add_other__'}
              onPress={onAddOther}
              style={({pressed}) => [
                styles.addOther,
                {
                  borderColor: NOTHING_RED,
                  opacity:
                    busyId === '__add_other__' ? 0.4 : pressed ? 0.7 : 1,
                },
              ]}>
              <Text style={[styles.actionLabel, {color: NOTHING_RED}]}>
                {busyId === '__add_other__' ? 'IMPORTING…' : 'ADD BOOK'}
              </Text>
            </Pressable>
          </Section>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    borderTopWidth: 1,
  },
  safe: {
    flex: 1,
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
  },
  closeBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hint: {
    marginHorizontal: 16,
    marginBottom: 10,
    fontSize: 12,
    lineHeight: 16,
  },
  error: {
    marginHorizontal: 16,
    marginBottom: 8,
    fontSize: 12,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 18,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  sectionBody: {
    gap: 10,
  },
  row: {
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  rowText: {
    gap: 2,
  },
  bookTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  meta: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  filenames: {
    fontSize: 11,
  },
  emptyOther: {
    fontSize: 12,
    lineHeight: 16,
  },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  action: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  addOther: {
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
