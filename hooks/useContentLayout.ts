import {useWindowDimensions} from 'react-native';

/** Shortest side below this stays single-column (phones + tiny tablets). */
const TABLET_MIN_DP = 600;
/** Landscape tablet width for a third character column. */
const THREE_COL_MIN_DP = 1000;

export function useContentLayout() {
  const {width, height} = useWindowDimensions();
  const shortest = Math.min(width, height);
  const isTablet = shortest >= TABLET_MIN_DP;
  const isLandscape = width > height;

  let columns = 1;
  if (isTablet) {
    columns = isLandscape && width >= THREE_COL_MIN_DP ? 3 : 2;
  }

  return {
    width,
    height,
    isTablet,
    isLandscape,
    columns,
    dialogMaxWidth: isTablet ? 480 : undefined as number | undefined,
  };
}
