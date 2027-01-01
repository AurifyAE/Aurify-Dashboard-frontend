import type { ScreenLayout } from '@/lib/api/marketplace';
import { getDefaultColumns } from '@/lib/layoutUtils';

/** localStorage key for the builder's unsaved working copy. */
export const LOCAL_DRAFT_KEY = 'aurify-builder-draft';

export type DraftState = {
  layoutId: string;
  name: string;
  screenSlug: string;
  selectedLayout: string;
  themeId: string;
  widgets: string[];
  sectionOrder: string[];
  assignedDevices: string;
  colorOverride: Record<string, string>;
  showLogo: boolean;
  showName: boolean;
  logoUrl?: string;
  backgroundUrl?: string;
  newsHeading?: string;
  selectedClocks: string[];
  leftColumnOrder: string[];
  rightColumnOrder: string[];
};

export const defaultDraft: DraftState = {
  layoutId: '',
  name: 'Main Showroom Screen',
  screenSlug: 'main',
  selectedLayout: 'theme1',
  themeId: '',
  widgets: ['Spot Rates', 'Commodity Table', 'News', 'Clock', 'Date', 'Footer'],
  sectionOrder: ['header', 'spotRates', 'commodities', 'news'],
  assignedDevices: '',
  leftColumnOrder: ['logo', 'commodityTable'],
  rightColumnOrder: ['systemClock', 'worldClock', 'spotRates', 'footer'],
  colorOverride: {
    primary: '#d4a017',
    secondary: '#111827',
    accent: '#38bdf8',
    backgroundColor: '#140b10',
    tableHeaderBg: '#280f05',
    tableRowBg: '#140802',
    tableText: '#ffffff',
    buyBg: '#280f05',
    buyText: '#20c997',
    sellBg: '#280f05',
    sellText: '#ff4d4d',
    clockText: '#ffffff',
    newsBg: '#111827',
    newsText: '#ffffff',
    poweredByText: '#ffffff',
    useBlackLogo: 'false',
  },
  showLogo: true,
  showName: true,
  logoUrl: '',
  backgroundUrl: '',
  selectedClocks: ['india', 'uae', 'london'],
};

export const THEME_DEFAULTS: Record<string, Record<string, string>> = {
  theme1: {
    primary: '#d4a017',
    secondary: '#111827',
    accent: '#38bdf8',
    backgroundColor: '#140b10',
    tableHeaderBg: '#280f05',
    tableRowBg: '#140802',
    tableText: '#ffffff',
    buyBg: '#280f05',
    buyText: '#20c997',
    sellBg: '#280f05',
    sellText: '#ff4d4d',
    clockText: '#000000',
    poweredByText: '#000',
    newsBg: '#111827',
    newsText: '#ffffff',
  },
  theme2: {
    primary: '#d4a017',
    secondary: '#111827',
    accent: '#38bdf8',
    backgroundColor: '#000000',
    tableHeaderBg: '#1c170f',
    tableRowBg: '#0f0c08',
    tableText: '#ffffff',
    buyBg: '#000000',
    buyText: '#ffffff',
    sellBg: '#000000',
    sellText: '#ffffff',
    clockText: '#ffffff',
    newsBg: '#112251',
    newsText: '#ffffff',
  },
  theme3: {
    primary: '#d4a017',
    secondary: '#111827',
    accent: '#38bdf8',
    backgroundColor: '#000000',
    tableHeaderBg: '#280f05',
    tableRowBg: '#1a0903',
    tableText: '#ffffff',
    buyBg: '#000000',
    buyText: '#ffffff',
    sellBg: '#000000',
    sellText: '#ffffff',
    clockText: '#ffc983',
    newsBg: '#000000',
    newsText: '#d4a017',
  },
};

export type ColorOption = {
  key: string;
  label: string;
  type?: 'checkbox';
  /** Themes whose live-screen components read this key. Omitted = every theme. */
  themes?: string[];
};

export type ColorCategory = {
  title: string;
  /** Widget that must be enabled for this category; omitted = always shown. */
  requiredWidget?: string;
  colors: ColorOption[];
};

export const GLOBAL_COLORS_TITLE = 'Global Colors';

/*
 * Which theme reads which key (components/live-screen/**):
 * - primary: MerchantLogo company-name text, theme1 only.
 * - backgroundColor: Theme1Layout page background only.
 * - buyBg / buyText / sellBg / sellText: theme1 LiveSpotRate and theme2 SpotRate
 *   (theme3 SpotRate uses fixed colours).
 * - secondary / accent: not read by any theme, so no picker is shown.
 */
export const COLOR_CATEGORIES: ColorCategory[] = [
  {
    title: GLOBAL_COLORS_TITLE,
    colors: [
      { key: 'primary', label: 'Company Name', themes: ['theme1'] },
      { key: 'backgroundColor', label: 'Background', themes: ['theme1'] },
    ],
  },
  {
    title: 'Table Settings',
    requiredWidget: 'Commodity Table',
    colors: [
      { key: 'tableHeaderBg', label: 'Header Bg' },
      { key: 'tableRowBg', label: 'Row Bg' },
      { key: 'tableText', label: 'Text' },
    ],
  },
  {
    title: 'Spot Rate Settings',
    requiredWidget: 'Spot Rates',
    colors: [
      { key: 'panelBg', label: 'Panel Bg' },
      { key: 'panelText', label: 'Text Color' },
      { key: 'buyBg', label: 'Buy Box Bg', themes: ['theme1', 'theme2'] },
      { key: 'buyText', label: 'Buy Text', themes: ['theme1', 'theme2'] },
      { key: 'sellBg', label: 'Sell Box Bg', themes: ['theme1', 'theme2'] },
      { key: 'sellText', label: 'Sell Text', themes: ['theme1', 'theme2'] },
    ],
  },
  {
    title: 'System Clock Settings',
    requiredWidget: 'Date',
    colors: [{ key: 'dateText', label: 'Clock Text' }],
  },
  {
    title: 'World Clocks Settings',
    requiredWidget: 'Clock',
    colors: [{ key: 'clockText', label: 'Clock Text' }],
  },
  {
    title: 'Footer Settings',
    requiredWidget: 'Footer',
    colors: [
      { key: 'poweredByText', label: 'Powered By Text' },
      { key: 'useBlackLogo', label: 'Black Logo', type: 'checkbox' },
    ],
  },
  {
    title: 'News Settings',
    requiredWidget: 'News',
    colors: [
      { key: 'newsBg', label: 'Background' },
      { key: 'newsText', label: 'Text' },
      { key: 'newsTitleText', label: 'Title Text' },
      { key: 'newsTitleBg', label: 'Title Bg' },
    ],
  },
];

/** Colour categories for a theme, with pickers the theme does not read removed. */
export function colorCategoriesForTheme(themeId: string): ColorCategory[] {
  return COLOR_CATEGORIES.map((category) => ({
    ...category,
    colors: category.colors.filter((c) => !c.themes || c.themes.includes(themeId)),
  })).filter((category) => category.colors.length > 0);
}

/** "TV 1, TV 2" -> ["TV 1", "TV 2"] */
export function parseAssignedDevices(value: string | undefined | null): string[] {
  return (value || '')
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);
}

function devicesToText(value: unknown): string {
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return typeof value === 'string' ? value : '';
}

/**
 * Devices assigned to a saved layout. The builder stores them in `body.assignedDevices`;
 * older data may have a top-level array. Publishing must send this list, or the screen's
 * device assignment is wiped.
 */
export function layoutAssignedDevices(layout: ScreenLayout): string[] {
  const body = (layout.body || {}) as { assignedDevices?: unknown };
  const legacy = (layout as { assignedDevices?: unknown }).assignedDevices;
  return parseAssignedDevices(devicesToText(body.assignedDevices ?? legacy));
}

type SavedHeader = { layout?: string; newsHeading?: string };
type SavedBody = { sectionOrder?: string[]; assignedDevices?: unknown };
type SavedStyles = {
  colorOverride?: Record<string, string>;
  showLogo?: boolean;
  showName?: boolean;
  logoUrl?: string;
  backgroundUrl?: string;
  selectedClocks?: string[];
  leftColumnOrder?: string[];
  rightColumnOrder?: string[];
};

/** Converts a saved layout from the API into the builder's editable draft. */
export function layoutToDraft(target: ScreenLayout, fallbackThemeId: string): DraftState {
  const header = (target.header || {}) as SavedHeader;
  const body = (target.body || {}) as SavedBody;
  const styles = (target.styles || {}) as SavedStyles;
  const selectedLayout = header.layout || 'theme1';
  const columns = getDefaultColumns(selectedLayout);
  const legacyDevices = (target as { assignedDevices?: unknown }).assignedDevices;

  return {
    layoutId: target.layoutId,
    name: target.name,
    screenSlug: target.screenSlug,
    selectedLayout,
    newsHeading: header.newsHeading || '',
    themeId: target.themeId || fallbackThemeId,
    widgets: target.widgets?.length ? target.widgets : defaultDraft.widgets,
    sectionOrder: body.sectionOrder || defaultDraft.sectionOrder,
    assignedDevices: devicesToText(body.assignedDevices ?? legacyDevices),
    colorOverride: styles.colorOverride || defaultDraft.colorOverride,
    showLogo: styles.showLogo ?? true,
    showName: styles.showName ?? true,
    logoUrl: styles.logoUrl || '',
    backgroundUrl: styles.backgroundUrl || '',
    selectedClocks: styles.selectedClocks?.length
      ? styles.selectedClocks
      : defaultDraft.selectedClocks,
    leftColumnOrder: styles.leftColumnOrder || columns.left,
    rightColumnOrder: styles.rightColumnOrder || columns.right,
  };
}

/** Merges a stored draft over the defaults so old/partial drafts still load. */
export function normalizeDraft(partial: Partial<DraftState>): DraftState {
  return {
    ...defaultDraft,
    ...partial,
    assignedDevices: devicesToText(partial.assignedDevices),
    selectedClocks: partial.selectedClocks?.length
      ? partial.selectedClocks
      : defaultDraft.selectedClocks,
  };
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])])
    );
  }
  return value;
}

/**
 * Stable string used to compare a draft against the last saved/loaded copy. Key order and
 * undefined fields do not matter.
 */
export function serializeDraft(draft: DraftState): string {
  return JSON.stringify(sortKeys(draft));
}

// ── Local (unsaved) draft storage ─────────────────────────────────────────────

export type LocalDraft = {
  draft: DraftState;
  /** Epoch ms when the local copy was written; undefined for the old storage format. */
  savedAt?: number;
};

export function readLocalDraft(): LocalDraft | null {
  try {
    const stored = localStorage.getItem(LOCAL_DRAFT_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object') return null;
    // New format: { savedAt, draft }. Old format: the bare draft object.
    if (parsed.draft && typeof parsed.draft === 'object') {
      return {
        draft: parsed.draft as DraftState,
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : undefined,
      };
    }
    return { draft: parsed as DraftState };
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: DraftState, now: number = Date.now()): void {
  try {
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ savedAt: now, draft }));
  } catch (e) {
    console.warn('Draft state could not be cached to localStorage (quota limit):', e);
  }
}

export function clearLocalDraft(): void {
  try {
    localStorage.removeItem(LOCAL_DRAFT_KEY);
  } catch {
    // ignore
  }
}

/**
 * Whether a local copy should be offered when opening a saved layout: it must belong to
 * that layout, be newer than the server copy, and actually differ from it.
 */
export function shouldOfferLocalDraft(
  local: LocalDraft | null,
  layout: ScreenLayout,
  serverDraft: DraftState
): boolean {
  if (!local || local.draft?.layoutId !== layout.layoutId) return false;
  if (typeof local.savedAt !== 'number') return false;
  const updatedAt = Date.parse(String((layout as { updatedAt?: unknown }).updatedAt ?? ''));
  if (!Number.isNaN(updatedAt) && local.savedAt <= updatedAt) return false;
  return (
    serializeDraft(normalizeDraft({ ...local.draft, layoutId: layout.layoutId })) !==
    serializeDraft(serverDraft)
  );
}

// ── Theme switching ───────────────────────────────────────────────────────────

function sameColors(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const key of keys) {
    // An unticked checkbox ('false') is the same as the key being absent.
    const norm = (v: string | undefined) => {
      const lower = (v || '').toLowerCase();
      return lower === 'false' ? '' : lower;
    };
    const va = norm(a?.[key]);
    const vb = norm(b?.[key]);
    if (va !== vb) return false;
  }
  return true;
}

/**
 * True when switching theme would throw away something the user set up: custom colours,
 * a non-default widget order, or undo history.
 */
export function hasThemeCustomizations(draft: DraftState, undoHistoryLength = 0): boolean {
  if (undoHistoryLength > 0) return true;
  const colors = draft.colorOverride || {};
  const themeDefaults = THEME_DEFAULTS[draft.selectedLayout] || THEME_DEFAULTS.theme1;
  const colorsCustomized =
    !sameColors(colors, themeDefaults) && !sameColors(colors, defaultDraft.colorOverride);
  if (colorsCustomized) return true;
  const columns = getDefaultColumns(draft.selectedLayout);
  const leftChanged =
    !!draft.leftColumnOrder &&
    JSON.stringify(draft.leftColumnOrder) !== JSON.stringify(columns.left);
  const rightChanged =
    !!draft.rightColumnOrder &&
    JSON.stringify(draft.rightColumnOrder) !== JSON.stringify(columns.right);
  return leftChanged || rightChanged;
}

/** The draft after switching to another theme: theme colours and widget order reset. */
export function applyThemeSwitch(draft: DraftState, themeId: string): DraftState {
  const columns = getDefaultColumns(themeId);
  return {
    ...draft,
    selectedLayout: themeId,
    colorOverride: { ...(THEME_DEFAULTS[themeId] || THEME_DEFAULTS.theme1) },
    leftColumnOrder: columns.left,
    rightColumnOrder: columns.right,
  };
}

// ── Step progress ─────────────────────────────────────────────────────────────

export type StepStatus = 'current' | 'complete' | 'incomplete';

export function getStepStatuses(args: {
  current: number;
  step1Valid: boolean;
  visited: ReadonlySet<number>;
  isSavedLayout: boolean;
  isLive: boolean;
}): Record<number, StepStatus> {
  const { current, step1Valid, visited, isSavedLayout, isLive } = args;
  const done: Record<number, boolean> = {
    1: step1Valid,
    2: step1Valid && (isSavedLayout || visited.has(2)),
    3: step1Valid && (isSavedLayout || visited.has(3)),
    4: step1Valid && isLive,
  };
  const result: Record<number, StepStatus> = {};
  for (const id of [1, 2, 3, 4]) {
    result[id] = id === current ? 'current' : done[id] ? 'complete' : 'incomplete';
  }
  return result;
}

// ── TV preview ────────────────────────────────────────────────────────────────

/**
 * Shapes builder data the way the live TV receives it, so the preview matches the TV.
 * The live TV reads the company name from the merchant profile, never the news heading.
 */
export type PreviewInput = {
  merchant?: ({ companyName?: string; logo?: string } & Record<string, unknown>) | null;
  theme?: { customizations?: Record<string, unknown> } & Record<string, unknown>;
  layout?: Partial<DraftState> & { styles?: SavedStyles & Record<string, unknown> };
  [key: string]: unknown;
};

export function buildPreviewData(data: PreviewInput) {
  const layout = data?.layout || {};
  return {
    ...data,
    layout: {
      ...layout,
      styles: {
        ...(layout.styles || {}),
        colorOverride: layout.colorOverride || layout.styles?.colorOverride,
        showLogo: layout.showLogo,
        showName: layout.showName,
        logoUrl: layout.logoUrl || layout.styles?.logoUrl,
        backgroundUrl: layout.backgroundUrl || layout.styles?.backgroundUrl,
        selectedClocks: layout.selectedClocks || layout.styles?.selectedClocks,
        leftColumnOrder: layout.leftColumnOrder || layout.styles?.leftColumnOrder,
        rightColumnOrder: layout.rightColumnOrder || layout.styles?.rightColumnOrder,
      },
    },
    merchant: {
      ...data?.merchant,
      logo: layout.logoUrl || data?.merchant?.logo,
    },
    theme: {
      ...data?.theme,
      customizations: {
        ...data?.theme?.customizations,
        backgroundUrl: layout.backgroundUrl || data?.theme?.customizations?.backgroundUrl,
      },
    },
  };
}
