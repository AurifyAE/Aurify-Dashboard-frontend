import { describe, expect, it } from 'vitest';
import type { ScreenLayout } from '@/lib/api/marketplace';
import {
  applyThemeSwitch,
  buildPreviewData,
  colorCategoriesForTheme,
  defaultDraft,
  getStepStatuses,
  GLOBAL_COLORS_TITLE,
  hasThemeCustomizations,
  layoutAssignedDevices,
  layoutToDraft,
  LOCAL_DRAFT_KEY,
  normalizeDraft,
  parseAssignedDevices,
  readLocalDraft,
  serializeDraft,
  shouldOfferLocalDraft,
  THEME_DEFAULTS,
  writeLocalDraft,
} from '@/app/dashboard/screen-builder/builder/draft';
import { getDefaultColumns } from '@/lib/layoutUtils';

function makeLayout(overrides: Partial<ScreenLayout> & { updatedAt?: string } = {}): ScreenLayout {
  return {
    layoutId: 'layout-1',
    name: 'Showroom',
    screenSlug: 'showroom',
    themeId: 'theme-a',
    widgets: ['Spot Rates', 'Commodity Table', 'Footer'],
    styles: { colorOverride: { primary: '#123456' }, showLogo: false, showName: true },
    header: { layout: 'theme2', newsHeading: 'Headlines' },
    body: { sectionOrder: ['header'], assignedDevices: ['Lobby TV', 'Counter'] },
    status: 'draft',
    ...overrides,
  } as ScreenLayout;
}

const allKeys = (themeId: string) =>
  colorCategoriesForTheme(themeId).flatMap((c) => c.colors.map((color) => color.key));

describe('colorCategoriesForTheme', () => {
  it('shows primary, background and buy/sell pickers for theme1', () => {
    const keys = allKeys('theme1');
    for (const key of ['primary', 'backgroundColor', 'buyBg', 'buyText', 'sellBg', 'sellText']) {
      expect(keys).toContain(key);
    }
    expect(colorCategoriesForTheme('theme1').map((c) => c.title)).toContain(GLOBAL_COLORS_TITLE);
  });

  it('shows only buy/sell pickers for theme2 (it does not read primary or background)', () => {
    const keys = allKeys('theme2');
    expect(keys).toEqual(expect.arrayContaining(['buyBg', 'buyText', 'sellBg', 'sellText']));
    expect(keys).not.toContain('primary');
    expect(keys).not.toContain('backgroundColor');
    expect(colorCategoriesForTheme('theme2').map((c) => c.title)).not.toContain(
      GLOBAL_COLORS_TITLE
    );
  });

  it('shows none of the main colour pickers for theme3', () => {
    const keys = allKeys('theme3');
    for (const key of ['primary', 'backgroundColor', 'buyBg', 'buyText', 'sellBg', 'sellText']) {
      expect(keys).not.toContain(key);
    }
    // Widget categories are still there.
    expect(keys).toContain('tableText');
  });

  it('never shows secondary or accent (no theme reads them)', () => {
    for (const theme of ['theme1', 'theme2', 'theme3']) {
      expect(allKeys(theme)).not.toContain('secondary');
      expect(allKeys(theme)).not.toContain('accent');
    }
  });
});

describe('parseAssignedDevices', () => {
  it('splits, trims and drops empty entries', () => {
    expect(parseAssignedDevices(' TV 1, ,TV 2 ,')).toEqual(['TV 1', 'TV 2']);
    expect(parseAssignedDevices('')).toEqual([]);
    expect(parseAssignedDevices(undefined)).toEqual([]);
  });
});

describe('layoutAssignedDevices', () => {
  it('reads devices saved in body.assignedDevices', () => {
    expect(layoutAssignedDevices(makeLayout())).toEqual(['Lobby TV', 'Counter']);
  });

  it('falls back to an old top-level array, then to none', () => {
    expect(layoutAssignedDevices(makeLayout({ body: {}, assignedDevices: ['A', ' B '] }))).toEqual([
      'A',
      'B',
    ]);
    expect(layoutAssignedDevices(makeLayout({ body: undefined }))).toEqual([]);
  });
});

describe('defaultDraft', () => {
  it('has no placeholder devices', () => {
    expect(defaultDraft.assignedDevices).toBe('');
  });
});

describe('layoutToDraft', () => {
  it('maps a saved layout into the editable draft', () => {
    const draft = layoutToDraft(makeLayout(), 'fallback');
    expect(draft).toMatchObject({
      layoutId: 'layout-1',
      name: 'Showroom',
      selectedLayout: 'theme2',
      newsHeading: 'Headlines',
      themeId: 'theme-a',
      assignedDevices: 'Lobby TV, Counter',
      showLogo: false,
      showName: true,
      colorOverride: { primary: '#123456' },
    });
    expect(draft.leftColumnOrder).toEqual(getDefaultColumns('theme2').left);
  });

  it('loads old layouts: no devices, a legacy previewSize, top-level assignedDevices', () => {
    const old = layoutToDraft(
      makeLayout({
        body: { previewSize: '3840x2160', sectionOrder: ['news'] },
        themeId: undefined,
      }),
      'fallback'
    );
    expect(old.assignedDevices).toBe('');
    expect(old.themeId).toBe('fallback');
    expect(old.sectionOrder).toEqual(['news']);

    const legacy = layoutToDraft(makeLayout({ body: {}, assignedDevices: ['A', 'B'] }), '');
    expect(legacy.assignedDevices).toBe('A, B');
  });

  it('defaults showLogo/showName to true when missing', () => {
    const draft = layoutToDraft(makeLayout({ styles: {} }), '');
    expect(draft.showLogo).toBe(true);
    expect(draft.showName).toBe(true);
  });
});

describe('local draft storage', () => {
  it('writes the draft with a savedAt timestamp and reads it back', () => {
    writeLocalDraft({ ...defaultDraft, name: 'Local' }, 1234);
    const stored = JSON.parse(localStorage.getItem(LOCAL_DRAFT_KEY) || '{}');
    expect(stored.savedAt).toBe(1234);
    expect(readLocalDraft()).toEqual({ draft: { ...defaultDraft, name: 'Local' }, savedAt: 1234 });
  });

  it('reads the old format (bare draft) without a timestamp', () => {
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ ...defaultDraft, name: 'Old' }));
    const local = readLocalDraft();
    expect(local?.draft.name).toBe('Old');
    expect(local?.savedAt).toBeUndefined();
  });

  it('returns null for missing or corrupt data', () => {
    expect(readLocalDraft()).toBeNull();
    localStorage.setItem(LOCAL_DRAFT_KEY, '{not json');
    expect(readLocalDraft()).toBeNull();
  });
});

describe('shouldOfferLocalDraft', () => {
  const updatedAt = '2026-06-01T10:00:00.000Z';
  const layout = makeLayout({ updatedAt });
  const serverDraft = layoutToDraft(layout, '');
  const changed = { ...serverDraft, name: 'Edited locally' };
  const later = Date.parse(updatedAt) + 60_000;
  const earlier = Date.parse(updatedAt) - 60_000;

  it('offers a local copy that is newer than the layout and differs from it', () => {
    expect(shouldOfferLocalDraft({ draft: changed, savedAt: later }, layout, serverDraft)).toBe(
      true
    );
  });

  it('does not offer a local copy older than the layout', () => {
    expect(shouldOfferLocalDraft({ draft: changed, savedAt: earlier }, layout, serverDraft)).toBe(
      false
    );
  });

  it('does not offer an old-format copy with no timestamp', () => {
    expect(shouldOfferLocalDraft({ draft: changed }, layout, serverDraft)).toBe(false);
  });

  it('does not offer a copy of a different layout', () => {
    expect(
      shouldOfferLocalDraft(
        { draft: { ...changed, layoutId: 'other' }, savedAt: later },
        layout,
        serverDraft
      )
    ).toBe(false);
  });

  it('does not offer a copy identical to the server version', () => {
    expect(shouldOfferLocalDraft({ draft: serverDraft, savedAt: later }, layout, serverDraft)).toBe(
      false
    );
  });

  it('returns false with no local draft', () => {
    expect(shouldOfferLocalDraft(null, layout, serverDraft)).toBe(false);
  });
});

describe('hasThemeCustomizations / applyThemeSwitch', () => {
  it('is false for a fresh draft and for plain theme defaults', () => {
    expect(hasThemeCustomizations(defaultDraft)).toBe(false);
    expect(hasThemeCustomizations(applyThemeSwitch(defaultDraft, 'theme2'))).toBe(false);
  });

  it('is true when a colour was changed', () => {
    const draft = {
      ...defaultDraft,
      colorOverride: { ...defaultDraft.colorOverride, buyBg: '#ff0000' },
    };
    expect(hasThemeCustomizations(draft)).toBe(true);
  });

  it('is true when the widget order was changed', () => {
    const draft = {
      ...defaultDraft,
      leftColumnOrder: [...defaultDraft.leftColumnOrder].reverse(),
    };
    expect(hasThemeCustomizations(draft)).toBe(true);
  });

  it('treats an unticked Black Logo box the same as theme defaults', () => {
    const switched = applyThemeSwitch(defaultDraft, 'theme2');
    const untouched = {
      ...switched,
      colorOverride: { ...switched.colorOverride, useBlackLogo: 'false' },
    };
    expect(hasThemeCustomizations(untouched)).toBe(false);
    const ticked = {
      ...switched,
      colorOverride: { ...switched.colorOverride, useBlackLogo: 'true' },
    };
    expect(hasThemeCustomizations(ticked)).toBe(true);
  });

  it('is true when there is undo history', () => {
    expect(hasThemeCustomizations(defaultDraft, 1)).toBe(true);
  });

  it('applyThemeSwitch resets colours and columns to the new theme', () => {
    const next = applyThemeSwitch(
      { ...defaultDraft, name: 'Keep me', colorOverride: { buyBg: '#ff0000' } },
      'theme3'
    );
    expect(next.name).toBe('Keep me');
    expect(next.selectedLayout).toBe('theme3');
    expect(next.colorOverride).toEqual(THEME_DEFAULTS.theme3);
    expect(next.leftColumnOrder).toEqual(getDefaultColumns('theme3').left);
    expect(next.rightColumnOrder).toEqual(getDefaultColumns('theme3').right);
  });
});

describe('getStepStatuses', () => {
  const base = { current: 1, step1Valid: true, visited: new Set([1]), isSavedLayout: false };

  it('marks the current step and steps that are done', () => {
    expect(
      getStepStatuses({ ...base, current: 3, visited: new Set([1, 2, 3]), isLive: false })
    ).toEqual({ 1: 'complete', 2: 'complete', 3: 'current', 4: 'incomplete' });
  });

  it('does not complete anything past step 1 when step 1 is invalid', () => {
    expect(
      getStepStatuses({
        ...base,
        current: 2,
        step1Valid: false,
        visited: new Set([1, 2, 3]),
        isLive: true,
      })
    ).toEqual({ 1: 'incomplete', 2: 'current', 3: 'incomplete', 4: 'incomplete' });
  });

  it('treats steps 2-3 of a saved layout as done and step 4 as done when live', () => {
    expect(getStepStatuses({ ...base, isSavedLayout: true, isLive: true })).toEqual({
      1: 'current',
      2: 'complete',
      3: 'complete',
      4: 'complete',
    });
  });
});

describe('buildPreviewData', () => {
  it('keeps the merchant company name (the live TV never shows the news heading there)', () => {
    const data = buildPreviewData({
      merchant: { companyName: 'Acme Gold', logo: 'profile.png' },
      layout: { ...defaultDraft, newsHeading: 'Breaking News' },
    });
    expect(data.merchant.companyName).toBe('Acme Gold');
    expect(data.merchant.logo).toBe('profile.png');
    expect(data.layout.newsHeading).toBe('Breaking News');
  });

  it('puts draft styles where the theme components read them', () => {
    const data = buildPreviewData({
      merchant: { companyName: 'Acme' },
      theme: { customizations: { backgroundUrl: 'theme-bg.png' } },
      layout: {
        ...defaultDraft,
        showLogo: false,
        showName: true,
        logoUrl: 'custom.png',
        backgroundUrl: '',
      },
    });
    expect(data.layout.styles.showLogo).toBe(false);
    expect(data.layout.styles.showName).toBe(true);
    expect(data.layout.styles.colorOverride).toEqual(defaultDraft.colorOverride);
    expect(data.merchant.logo).toBe('custom.png');
    expect(data.theme.customizations.backgroundUrl).toBe('theme-bg.png');
  });
});

describe('normalizeDraft / serializeDraft', () => {
  it('fills missing fields from the defaults and converts device arrays', () => {
    const draft = normalizeDraft({
      name: 'X',
      selectedClocks: [],
      assignedDevices: ['A', 'B'] as unknown as string,
    });
    expect(draft.widgets).toEqual(defaultDraft.widgets);
    expect(draft.selectedClocks).toEqual(defaultDraft.selectedClocks);
    expect(draft.assignedDevices).toBe('A, B');
  });

  it('serializes equal drafts identically', () => {
    expect(serializeDraft({ ...defaultDraft })).toBe(serializeDraft(defaultDraft));
    expect(serializeDraft({ ...defaultDraft, name: 'Other' })).not.toBe(
      serializeDraft(defaultDraft)
    );
  });
});

describe('serializeDraft key order', () => {
  it('ignores key order and undefined fields', () => {
    const reordered = Object.fromEntries(
      Object.entries(defaultDraft).reverse()
    ) as typeof defaultDraft;
    expect(serializeDraft(reordered)).toBe(serializeDraft(defaultDraft));
    expect(serializeDraft({ ...defaultDraft, newsHeading: undefined })).toBe(
      serializeDraft(defaultDraft)
    );
  });
});
