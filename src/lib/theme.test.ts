import { afterEach, describe, expect, it } from 'vitest';
import {
  appTheme,
  DEFAULT_THEME,
  setAppTheme,
  THEME_OPTIONS,
} from './theme';

describe('theme status bar synchronization', () => {
  afterEach(() => {
    setAppTheme(DEFAULT_THEME);
    document.querySelector('meta[name="theme-color"]')?.remove();
  });

  it('uses Volt Glass as the default primary theme with Cobalt and Teal secondary', () => {
    expect(DEFAULT_THEME).toBe('volt');
    expect(appTheme()).toBe('volt');
    expect(THEME_OPTIONS.map((opt) => opt.value)).toEqual([
      'volt',
      'cobalt',
      'teal',
    ]);
  });

  it('syncs data-theme and meta[name="theme-color"] for every palette', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#000000';
    document.head.appendChild(meta);

    for (const option of THEME_OPTIONS) {
      setAppTheme(option.value);
      expect(document.documentElement.dataset.theme).toBe(option.value);
      expect(meta.getAttribute('content')).toBe(option.themeColor);
    }
  });
});
