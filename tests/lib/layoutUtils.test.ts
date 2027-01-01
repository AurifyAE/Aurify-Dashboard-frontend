import { describe, expect, it } from 'vitest';
import { getDefaultColumns, WIDGET_LABEL_MAP } from '@/lib/layoutUtils';

const ALL_WIDGETS = Object.keys(WIDGET_LABEL_MAP).sort();

describe('getDefaultColumns', () => {
  it('puts logo and commodity table on the left for theme1', () => {
    expect(getDefaultColumns('theme1')).toEqual({
      left: ['logo', 'commodityTable'],
      right: ['systemClock', 'worldClock', 'spotRates', 'footer'],
    });
  });

  it('uses the theme2 arrangement (clock + table left, logo + spot rates right)', () => {
    expect(getDefaultColumns('theme2')).toEqual({
      left: ['systemClock', 'commodityTable', 'worldClock'],
      right: ['logo', 'spotRates', 'footer'],
    });
  });

  it('uses the theme3 arrangement (clocks + spot rates left, logo + table right)', () => {
    expect(getDefaultColumns('theme3')).toEqual({
      left: ['systemClock', 'worldClock', 'spotRates', 'footer'],
      right: ['logo', 'commodityTable'],
    });
  });

  it.each(['', 'unknown-theme', 'THEME2'])('falls back to the theme1 layout for %j', (id) => {
    expect(getDefaultColumns(id)).toEqual(getDefaultColumns('theme1'));
  });

  it.each(['theme1', 'theme2', 'theme3'])('places every known widget exactly once for %s', (id) => {
    const { left, right } = getDefaultColumns(id);
    expect([...left, ...right].sort()).toEqual(ALL_WIDGETS);
  });

  it('returns a fresh object each call so callers can mutate it safely', () => {
    const a = getDefaultColumns('theme1');
    a.left.push('extra');
    expect(getDefaultColumns('theme1').left).not.toContain('extra');
  });
});
