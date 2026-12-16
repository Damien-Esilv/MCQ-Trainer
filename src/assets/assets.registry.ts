import logoUrl from './images/logo.svg';
import emptyLibraryUrl from './images/empty-library.svg';
import emptyHistoryUrl from './images/empty-history.svg';
import emptyFolderUrl from './images/empty-folder.svg';

export interface SvgIconSpec {
  readonly viewBox: string;
  readonly paths: readonly string[];
}

export const ASSETS = {
  brand: {
    logo: logoUrl,
  },
  illustrations: {
    emptyLibrary: emptyLibraryUrl,
    emptyHistory: emptyHistoryUrl,
    emptyFolder: emptyFolderUrl,
  },
  icons: {
    plus: {
      viewBox: '0 0 24 24',
      paths: ['M12 5v14', 'M5 12h14'],
    },
    upload: {
      viewBox: '0 0 24 24',
      paths: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'],
    },
    download: {
      viewBox: '0 0 24 24',
      paths: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
    },
    copy: {
      viewBox: '0 0 24 24',
      paths: [
        'M9 9h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z',
        'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
      ],
    },
    check: {
      viewBox: '0 0 24 24',
      paths: ['M20 6L9 17l-5-5'],
    },
    close: {
      viewBox: '0 0 24 24',
      paths: ['M18 6L6 18', 'M6 6l12 12'],
    },
    folder: {
      viewBox: '0 0 24 24',
      paths: ['M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z'],
    },
    play: {
      viewBox: '0 0 24 24',
      paths: ['M6 4l14 8-14 8V4z'],
    },
    pause: {
      viewBox: '0 0 24 24',
      paths: ['M6 4h4v16H6z', 'M14 4h4v16h-4z'],
    },
    eye: {
      viewBox: '0 0 24 24',
      paths: [
        'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z',
        'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
      ],
    },
    trash: {
      viewBox: '0 0 24 24',
      paths: ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
    },
    edit: {
      viewBox: '0 0 24 24',
      paths: ['M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'],
    },
    flag: {
      viewBox: '0 0 24 24',
      paths: ['M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z', 'M4 22v-7'],
    },
    clock: {
      viewBox: '0 0 24 24',
      paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M12 6v6l4 2'],
    },
    sun: {
      viewBox: '0 0 24 24',
      paths: [
        'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
        'M12 1v2',
        'M12 21v2',
        'M4.22 4.22l1.42 1.42',
        'M18.36 18.36l1.42 1.42',
        'M1 12h2',
        'M21 12h2',
        'M4.22 19.78l1.42-1.42',
        'M18.36 5.64l1.42-1.42',
      ],
    },
    moon: {
      viewBox: '0 0 24 24',
      paths: ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'],
    },
    search: {
      viewBox: '0 0 24 24',
      paths: ['M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'M21 21l-4.35-4.35'],
    },
    arrowLeft: {
      viewBox: '0 0 24 24',
      paths: ['M19 12H5', 'M12 19l-7-7 7-7'],
    },
    arrowRight: {
      viewBox: '0 0 24 24',
      paths: ['M5 12h14', 'M12 5l7 7-7 7'],
    },
    arrowUp: {
      viewBox: '0 0 24 24',
      paths: ['M12 19V5', 'M5 12l7-7 7 7'],
    },
    arrowDown: {
      viewBox: '0 0 24 24',
      paths: ['M12 5v14', 'M19 12l-7 7-7-7'],
    },
    chevronRight: {
      viewBox: '0 0 24 24',
      paths: ['M9 18l6-6-6-6'],
    },
    chevronDown: {
      viewBox: '0 0 24 24',
      paths: ['M6 9l6 6 6-6'],
    },
    history: {
      viewBox: '0 0 24 24',
      paths: ['M3 3v5h5', 'M3.05 13A9 9 0 1 0 6 5.3L3 8', 'M12 7v5l4 2'],
    },
    rotateCcw: {
      viewBox: '0 0 24 24',
      paths: ['M1 4v6h6', 'M3.51 15a9 9 0 1 0 2.13-9.36L1 10'],
    },
    duplicate: {
      viewBox: '0 0 24 24',
      paths: ['M8 8h12v12H8z', 'M4 16H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v1'],
    },
    sparkles: {
      viewBox: '0 0 24 24',
      paths: ['M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z', 'M5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9L5 17z'],
    },
    keyboard: {
      viewBox: '0 0 24 24',
      paths: ['M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6z', 'M6 10h.01', 'M10 10h.01', 'M14 10h.01', 'M18 10h.01', 'M8 14h8'],
    },
    settings: {
      viewBox: '0 0 24 24',
      paths: [
        'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
        'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
      ],
    },
    barChart: {
      viewBox: '0 0 24 24',
      paths: ['M18 20V10', 'M12 20V4', 'M6 20v-6'],
    },
    layers: {
      viewBox: '0 0 24 24',
      paths: ['M12 2L2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
    },
    info: {
      viewBox: '0 0 24 24',
      paths: ['M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M12 16v-4', 'M12 8h.01'],
    },
    monitor: {
      viewBox: '0 0 24 24',
      paths: ['M2 3h20v14H2z', 'M8 21h8', 'M12 17v4'],
    },
    moreHorizontal: {
      viewBox: '0 0 24 24',
      paths: [
        'M12 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
        'M19 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
        'M5 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
      ],
    },
    inbox: {
      viewBox: '0 0 24 24',
      paths: [
        'M22 12h-6l-2 3h-4l-2-3H2',
        'M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
      ],
    },
    star: {
      viewBox: '0 0 24 24',
      paths: [
        'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
      ],
    },
  },
} as const satisfies {
  brand: Record<string, string>;
  illustrations: Record<string, string>;
  icons: Record<string, SvgIconSpec>;
};

export type AppIconName = keyof typeof ASSETS.icons;
