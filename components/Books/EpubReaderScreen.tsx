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
  /** When opened from a character profile match — enables reject. */
  characterName?: string;
  bookId?: string;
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
  const {rejectCharacterBookMatch} = useBooks();
  const webRef = useRef<WebView>(null);
  const [viewerWidth, setViewerWidth] = useState(0);
  const [page, setPage] = useState(
    Math.min(Math.max(request.page, 1), request.spine.length || 1),
  );
  const [rejectArmed, setRejectArmed] = useState(false);
  const rejectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = request.spine.length;
  const uri = request.spine[page - 1]
    ? `file://${request.spine[page - 1]}`
    : undefined;
  const canReject = Boolean(request.characterName && request.bookId);

  useEffect(() => {
    bookDocuments.setPhoneRotationAllowed(true).catch(() => undefined);
    return () => {
      bookDocuments.setPhoneRotationAllowed(false).catch(() => undefined);
      if (rejectTimer.current) {
        clearTimeout(rejectTimer.current);
      }
    };
  }, []);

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

  const armRejectReset = useCallback(() => {
    if (rejectTimer.current) {
      clearTimeout(rejectTimer.current);
    }
    rejectTimer.current = setTimeout(() => setRejectArmed(false), 3000);
  }, []);

  const onRejectPress = useCallback(async () => {
    if (!canReject || !request.characterName || !request.bookId) {
      return;
    }
    if (!rejectArmed) {
      setRejectArmed(true);
      armRejectReset();
      return;
    }
    if (rejectTimer.current) {
      clearTimeout(rejectTimer.current);
    }
    setRejectArmed(false);
    try {
      await rejectCharacterBookMatch(
        request.characterName,
        request.bookId,
        page,
      );
    } catch (e) {
      console.warn('Reject EPUB match failed', e);
    }
    handleClose();
  }, [
    armRejectReset,
    canReject,
    handleClose,
    page,
    rejectArmed,
    rejectCharacterBookMatch,
    request.bookId,
    request.characterName,
  ]);

  return (
    <View style={styles.wrap}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={[styles.bar, {borderColor: theme.colors.outline}]}>
          <Text
            style={[styles.title, {color: theme.colors.onSurface}]}
            numberOfLines={1}>
            {request.title} · {page}/{total}
          </Text>
          {canReject ? (
            <Pressable
              onPress={onRejectPress}
              style={({pressed}) => [
                styles.rejectBtn,
                {
                  borderColor: theme.colors.outline,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <Text
                style={[styles.rejectLabel, {color: theme.colors.onSurface}]}>
                {rejectArmed ? 'Sure?' : 'Reject'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={handleClose}
            style={({pressed}) => [
              styles.closeBtn,
              {borderColor: NOTHING_RED, opacity: pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.closeLabel, {color: NOTHING_RED}]}>CLOSE</Text>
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
            <Text style={{padding: 16, color: theme.colors.onSurface}}>
              Missing page
            </Text>
          )}
        </View>

        <View style={[styles.nav, {borderColor: theme.colors.outline}]}>
          <Pressable
            onPress={() => go(-1)}
            disabled={page <= 1}
            style={({pressed}) => [
              styles.navBtn,
              {opacity: page <= 1 ? 0.35 : pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.navLabel, {color: theme.colors.onSurface}]}>
              PREV
            </Text>
          </Pressable>
          <Pressable
            onPress={() => go(1)}
            disabled={page >= total}
            style={({pressed}) => [
              styles.navBtn,
              {opacity: page >= total ? 0.35 : pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.navLabel, {color: theme.colors.onSurface}]}>
              NEXT
            </Text>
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
    backgroundColor: '#FFFFFF',
  },
  safe: {flex: 1},
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    marginRight: 4,
  },
  /** Fixed box sized for "Sure?" so border doesn't jump. */
  rejectBtn: {
    borderWidth: 1,
    width: 72,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  closeBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  reader: {flex: 1},
  webview: {flex: 1, backgroundColor: '#FFFFFF'},
  nav: {
    flexDirection: 'row',
    borderTopWidth: 1,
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
