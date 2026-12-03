import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {NOTHING_RED} from '../../constants/nothingTheme';
import {useBooks} from '../../context/BookContext';
import {bookDocuments} from '../../utils/bookDocuments';

export interface EpubOpenRequest {
  /** Absolute file paths for each spine page (1-based via page). */
  spine: string[];
  page: number;
  title: string;
  /** When opened from a character profile match — enables reject/reset. */
  characterName?: string;
  bookId?: string;
  /** Soft (`?`) open — show Set until the visible page is confirmed. */
  softMatch?: boolean;
}

/**
 * Fit fixed-layout GW pages to WIDTH only.
 * Source meta is "width=567,height=780" — height must be stripped or the
 * engine fit-all letterboxes on tall phones.
 */
function fitWidthScript(viewerWidthPx: number): string {
  return `
(function() {
  try {
    var viewerWidth = ${Math.max(1, Math.round(viewerWidthPx))};
    var meta = document.querySelector('meta[name="viewport"]');
    var contentWidth = 0;
    if (meta) {
      var mw = /width\\s*=\\s*(\\d+)/i.exec(meta.getAttribute('content') || '');
      if (mw) contentWidth = parseInt(mw[1], 10);
    }
    var body = document.body;
    if (!contentWidth) {
      contentWidth = (body && parseInt(body.style.width, 10)) || 567;
    }
    var scale = viewerWidth / contentWidth;
    if (!isFinite(scale) || scale <= 0) return true;

    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'viewport');
      document.head.appendChild(meta);
    }
    meta.setAttribute(
      'content',
      'width=' + contentWidth +
      ', initial-scale=' + scale +
      ', minimum-scale=' + scale +
      ', maximum-scale=5, user-scalable=yes'
    );

    if (document.documentElement) {
      document.documentElement.style.margin = '0';
      document.documentElement.style.background = '#fff';
    }
    if (body) {
      body.style.margin = '0';
      body.style.zoom = '';
    }
  } catch (e) {}
  true;
})();
`;
}

/**
 * Fixed-layout EPUB page viewer: one spine XHTML per WebView page.
 */
export const EpubReaderScreen: React.FC<{
  request: EpubOpenRequest;
  onClose: () => void;
}> = ({request, onClose}) => {
  const theme = useTheme();
  const {
    openCharacterBook,
    rejectCharacterBookMatch,
    confirmCharacterBookMatch,
    resetCharacterBookMatch,
  } = useBooks();
  const webRef = useRef<WebView>(null);
  const [viewerWidth, setViewerWidth] = useState(0);
  const [page, setPage] = useState(
    Math.min(Math.max(request.page, 1), request.spine.length || 1),
  );
  const [menuOpen, setMenuOpen] = useState(Boolean(request.softMatch));
  const [rejectArmed, setRejectArmed] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = request.spine.length;
  const uri = request.spine[page - 1]
    ? `file://${request.spine[page - 1]}`
    : undefined;
  const canMatchActions = Boolean(request.characterName && request.bookId);

  useEffect(() => {
    bookDocuments.setPhoneRotationAllowed(true).catch(() => undefined);
    return () => {
      bookDocuments.setPhoneRotationAllowed(false).catch(() => undefined);
      if (armTimer.current) {
        clearTimeout(armTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    // Soft (`?`) opens start with ⋮ expanded so SET is immediate.
    setMenuOpen(Boolean(request.softMatch));
    setRejectArmed(false);
    setResetArmed(false);
  }, [request.softMatch, request.characterName, request.bookId, request.page]);

  const applyFit = useCallback(async () => {
    if (viewerWidth <= 0) {
      return;
    }
    try {
      await bookDocuments.applyEpubWebViewSettings();
    } catch {
      /* ignore — common mid-rotation */
    }
    try {
      webRef.current?.injectJavaScript(fitWidthScript(viewerWidth));
    } catch {
      /* ignore */
    }
  }, [viewerWidth]);

  useEffect(() => {
    const t = setTimeout(() => {
      applyFit().catch(() => undefined);
    }, 16);
    return () => clearTimeout(t);
  }, [applyFit, page, uri]);

  const go = useCallback(
    (delta: number) => {
      setPage(p => Math.min(Math.max(p + delta, 1), total));
    },
    [total],
  );

  const handleClose = useCallback(() => {
    bookDocuments.setPhoneRotationAllowed(false).catch(() => undefined);
    onClose();
  }, [onClose]);

  const clearArm = useCallback(() => {
    if (armTimer.current) {
      clearTimeout(armTimer.current);
    }
    armTimer.current = setTimeout(() => {
      setRejectArmed(false);
      setResetArmed(false);
    }, 3000);
  }, []);

  const onSetPress = useCallback(async () => {
    if (!request.characterName || !request.bookId) {
      return;
    }
    try {
      // Visible page — not the original soft algo guess.
      await confirmCharacterBookMatch(
        request.characterName,
        request.bookId,
        page,
      );
      setMenuOpen(false);
      setRejectArmed(false);
      setResetArmed(false);
    } catch (e) {
      console.warn('Confirm EPUB match failed', e);
    }
  }, [confirmCharacterBookMatch, page, request.bookId, request.characterName]);

  const onRejectPress = useCallback(async () => {
    if (!canMatchActions || !request.characterName || !request.bookId) {
      return;
    }
    if (!rejectArmed) {
      setRejectArmed(true);
      setResetArmed(false);
      clearArm();
      return;
    }
    if (armTimer.current) {
      clearTimeout(armTimer.current);
    }
    setRejectArmed(false);
    setMenuOpen(false);
    const characterName = request.characterName;
    try {
      const next = await rejectCharacterBookMatch(
        characterName,
        request.bookId,
        page,
      );
      handleClose();
      if (next) {
        await openCharacterBook(characterName, next);
      }
    } catch (e) {
      console.warn('Reject EPUB match failed', e);
      handleClose();
    }
  }, [
    canMatchActions,
    clearArm,
    handleClose,
    openCharacterBook,
    page,
    rejectArmed,
    rejectCharacterBookMatch,
    request.bookId,
    request.characterName,
  ]);

  const onResetPress = useCallback(async () => {
    if (!canMatchActions || !request.characterName) {
      return;
    }
    if (!resetArmed) {
      setResetArmed(true);
      setRejectArmed(false);
      clearArm();
      return;
    }
    if (armTimer.current) {
      clearTimeout(armTimer.current);
    }
    setResetArmed(false);
    setMenuOpen(false);
    const characterName = request.characterName;
    try {
      const next = await resetCharacterBookMatch(characterName);
      handleClose();
      if (next) {
        await openCharacterBook(characterName, next);
      }
    } catch (e) {
      console.warn('Reset EPUB match failed', e);
      handleClose();
    }
  }, [
    canMatchActions,
    clearArm,
    handleClose,
    openCharacterBook,
    request.characterName,
    resetArmed,
    resetCharacterBookMatch,
  ]);

  const chromeBg = theme.colors.background;
  const chromeFg = theme.colors.onSurface;
  const chromeBorder = theme.colors.outlineVariant;
  const neutralBorder = theme.colors.outline;

  return (
    <View style={[styles.wrap, {backgroundColor: chromeBg}]}>
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safe, {backgroundColor: chromeBg}]}>
        <View
          style={[
            styles.bar,
            {borderColor: chromeBorder, backgroundColor: chromeBg},
          ]}>
          <Text style={[styles.title, {color: chromeFg}]} numberOfLines={1}>
            {request.title} · {page}/{total}
          </Text>
          {canMatchActions && menuOpen ? (
            <>
              <Pressable
                onPress={onSetPress}
                accessibilityLabel="Set visible page as profile"
                style={({pressed}) => [
                  styles.chromeBtn,
                  styles.setBtn,
                  {
                    borderColor: NOTHING_RED,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                <Text style={[styles.chromeBtnLabel, {color: NOTHING_RED}]}>
                  SET
                </Text>
              </Pressable>
              <Pressable
                onPress={onRejectPress}
                style={({pressed}) => [
                  styles.chromeBtn,
                  styles.rejectBtn,
                  {
                    borderColor: NOTHING_RED,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                <Text style={[styles.chromeBtnLabel, {color: NOTHING_RED}]}>
                  {rejectArmed ? 'Sure?' : 'Reject'}
                </Text>
              </Pressable>
              <Pressable
                onPress={onResetPress}
                style={({pressed}) => [
                  styles.chromeBtn,
                  styles.resetBtn,
                  {
                    borderColor: NOTHING_RED,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                <Text style={[styles.chromeBtnLabel, {color: NOTHING_RED}]}>
                  {resetArmed ? 'Sure?' : 'Reset'}
                </Text>
              </Pressable>
            </>
          ) : null}
          {canMatchActions ? (
            <Pressable
              onPress={() => {
                setMenuOpen(o => !o);
                setRejectArmed(false);
                setResetArmed(false);
              }}
              accessibilityLabel="Match actions"
              style={({pressed}) => [
                styles.chromeBtn,
                styles.overflowBtn,
                {
                  borderColor: NOTHING_RED,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <View style={styles.dotsCol}>
                <View style={[styles.dot, {backgroundColor: NOTHING_RED}]} />
                <View style={[styles.dot, {backgroundColor: NOTHING_RED}]} />
                <View style={[styles.dot, {backgroundColor: NOTHING_RED}]} />
              </View>
            </Pressable>
          ) : null}
          <Pressable
            onPress={handleClose}
            style={({pressed}) => [
              styles.chromeBtn,
              styles.closeBtn,
              {borderColor: neutralBorder, opacity: pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.chromeBtnLabel, {color: chromeFg}]}>
              CLOSE
            </Text>
          </Pressable>
        </View>

        <View
          style={styles.reader}
          onLayout={e => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.round(w) !== Math.round(viewerWidth)) {
              setViewerWidth(w);
            }
          }}>
          {uri ? (
            <WebView
              ref={webRef}
              key={uri}
              source={{uri}}
              style={styles.webview}
              originWhitelist={['*']}
              allowFileAccess
              allowFileAccessFromFileURLs
              allowUniversalAccessFromFileURLs
              mixedContentMode="always"
              setSupportMultipleWindows={false}
              setBuiltInZoomControls
              displayZoomControls={false}
              javaScriptEnabled
              scalesPageToFit={false}
              injectedJavaScriptBeforeContentLoaded={
                viewerWidth > 0 ? fitWidthScript(viewerWidth) : undefined
              }
              onLoadEnd={() => {
                applyFit().catch(() => undefined);
                setTimeout(() => applyFit().catch(() => undefined), 100);
              }}
            />
          ) : (
            <Text style={{padding: 16, color: chromeFg}}>Missing page</Text>
          )}
        </View>

        <View
          style={[
            styles.nav,
            {borderColor: chromeBorder, backgroundColor: chromeBg},
          ]}>
          <Pressable
            onPress={() => go(-1)}
            disabled={page <= 1}
            style={({pressed}) => [
              styles.navBtn,
              {opacity: page <= 1 ? 0.35 : pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.navLabel, {color: chromeFg}]}>PREV</Text>
          </Pressable>
          <Pressable
            onPress={() => go(1)}
            disabled={page >= total}
            style={({pressed}) => [
              styles.navBtn,
              {opacity: page >= total ? 0.35 : pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.navLabel, {color: chromeFg}]}>NEXT</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
  },
  safe: {flex: 1},
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    marginRight: 4,
  },
  chromeBtn: {
    borderWidth: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  setBtn: {
    minWidth: 52,
    paddingHorizontal: 10,
  },
  /** Fixed width so Reject → Sure? does not resize the bar. */
  rejectBtn: {
    width: 72,
    paddingHorizontal: 0,
  },
  resetBtn: {
    width: 72,
    paddingHorizontal: 0,
  },
  overflowBtn: {
    width: 32,
    paddingHorizontal: 0,
  },
  dotsCol: {
    height: 14,
    width: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dot: {
    width: 3,
    height: 3,
  },
  closeBtn: {
    minWidth: 72,
  },
  chromeBtnLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  reader: {flex: 1, backgroundColor: '#FFFFFF'},
  webview: {flex: 1, backgroundColor: '#FFFFFF'},
  nav: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  navBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
