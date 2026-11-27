import { createEffect, createSignal, onSettled } from 'solid-js';

export type AppTheme = 'volt' | 'cobalt' | 'teal';

export type ThemeTokenName = `--${string}`;

export type ThemeTokenOverrides = Partial<Record<ThemeTokenName, string>>;

export const DEFAULT_THEME: AppTheme = 'volt';

export interface ThemeOption {
  value: AppTheme;
  label: string;
  shortLabel: string;
  caption: string;
  surface: string;
  accent: string;
  themeColor: string;
}

export const THEME_STORAGE_KEY = 'my-games-theme';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    value: 'volt',
    label: 'Volt Glass',
    shortLabel: 'Volt',
    caption: 'Smoked graphite & electric lime',
    surface: '#2a2a2d',
    accent: '#d6f52e',
    themeColor: '#1f1f21',
  },
  {
    value: 'cobalt',
    label: 'Cobalt Glass',
    shortLabel: 'Cobalt',
    caption: 'Obsidian navy & Apple blue',
    surface: '#161c2e',
    accent: '#1f7af8',
    themeColor: '#151927',
  },
  {
    value: 'teal',
    label: 'Teal Glass',
    shortLabel: 'Teal',
    caption: 'Dark obsidian glass & bright teal',
    surface: '#1b2224',
    accent: '#2dd4bf',
    themeColor: '#191d1f',
  },
];

function getThemeColor(next: AppTheme): string {
  return (
    THEME_OPTIONS.find((opt) => opt.value === next)?.themeColor ?? '#1f1f21'
  );
}

function applyThemeToDocument(next: AppTheme) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = next;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta && document.head) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta?.setAttribute('content', getThemeColor(next));
}

function isAppTheme(value: unknown): value is AppTheme {
  return value === 'cobalt' || value === 'volt' || value === 'teal';
}

function normalizeTheme(value: unknown): AppTheme | null {
  if (isAppTheme(value)) return value;
  if (
    value === 'liquid-glass' ||
    value === 'amethyst' ||
    value === 'emerald'
  ) {
    return DEFAULT_THEME;
  }
  return null;
}

function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const param = normalizeTheme(
      new URLSearchParams(window.location.search).get('theme'),
    );
    if (param) return param;
    const saved = normalizeTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
    if (saved) return saved;
  } catch {
    // ignore storage access errors
  }
  return DEFAULT_THEME;
}

const [theme, setThemeSignal] = createSignal<AppTheme>(readStoredTheme());
const [overrides, setOverridesSignal] = createSignal<ThemeTokenOverrides>({});
let currentOverrides: ThemeTokenOverrides = {};

export function appTheme(): AppTheme {
  return theme();
}

export function themeOverrides(): ThemeTokenOverrides {
  return overrides();
}

function applyOverridesToDocument(
  prev: ThemeTokenOverrides,
  next: ThemeTokenOverrides,
) {
  if (typeof document === 'undefined') return;
  const rootStyle = document.documentElement.style;
  for (const key of Object.keys(prev) as ThemeTokenName[]) {
    if (!(key in next) || next[key] === undefined) {
      rootStyle.removeProperty(key);
    }
  }
  for (const [key, value] of Object.entries(next)) {
    if (typeof value === 'string' && value.trim()) {
      rootStyle.setProperty(key, value);
    } else {
      rootStyle.removeProperty(key);
    }
  }
}

export function setThemeOverrides(next: ThemeTokenOverrides) {
  const prev = currentOverrides;
  const merged: ThemeTokenOverrides = { ...prev };
  for (const [key, value] of Object.entries(next)) {
    const token = key as ThemeTokenName;
    if (value === undefined || value === '') {
      delete merged[token];
    } else {
      merged[token] = value;
    }
  }
  currentOverrides = merged;
  setOverridesSignal(merged);
  applyOverridesToDocument(prev, merged);
}

export function clearThemeOverrides() {
  const prev = currentOverrides;
  currentOverrides = {};
  setOverridesSignal(currentOverrides);
  applyOverridesToDocument(prev, currentOverrides);
}

function persistLocalTheme(next: AppTheme) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // ignore storage write errors
  }
}

export function setAppTheme(next: AppTheme) {
  setThemeSignal(next);
  applyThemeToDocument(next);
  persistLocalTheme(next);
}

export function useThemeSync() {
  createEffect(
    () => theme(),
    (next) => {
      applyThemeToDocument(next);
    },
  );

  onSettled(() => {
    if (typeof window === 'undefined') return;

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const normalized = normalizeTheme(e.newValue);
        if (normalized) setThemeSignal(normalized);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  });
}
