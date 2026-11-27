import { useInRouter, useSearchParams } from '@solidjs/router';
import {
  createMemo,
  createSignal,
  onSettled,
  type Accessor,
} from 'solid-js';
import {
  canonicalizePlatform,
  canonicalizePlayingOn,
  getPlatformCategory,
  PLATFORM_CATEGORIES,
  STATUS_ORDER,
  type Density,
  type GameStatus,
  type PlatformCategory,
  type SortKey,
} from './types';

export type RailFilter =
  | { kind: 'all' }
  | { kind: 'status'; status: GameStatus }
  | { kind: 'platformCategory'; category: PlatformCategory | 'Other' }
  | { kind: 'playingOn'; playingOn: string }
  | { kind: 'shelf'; shelf: string };

export type RailHardwareTab = 'platforms' | 'playingOn';
export type InspectorTab = 'details' | 'notes';

export type SearchParamRecord = Record<string, string | string[] | undefined>;
export type SearchParamPatch = Record<string, string | undefined>;

const STATUS_SET = new Set<string>(STATUS_ORDER);
const SORT_SET = new Set<SortKey>(['updated', 'title', 'playtime']);
const DENSITY_SET = new Set<Density>(['compact', 'comfortable']);

const PLATFORM_CATEGORY_LOOKUP = new Map<string, PlatformCategory | 'Other'>(
  ([...PLATFORM_CATEGORIES, 'Other'] as const).map((category) => [
    category.toLowerCase(),
    category,
  ]),
);

export function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function railFiltersEqual(a: RailFilter, b: RailFilter): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'all':
      return true;
    case 'status':
      return b.kind === 'status' && a.status === b.status;
    case 'shelf':
      return b.kind === 'shelf' && a.shelf === b.shelf;
    case 'platformCategory':
      return b.kind === 'platformCategory' && a.category === b.category;
    case 'playingOn':
      return b.kind === 'playingOn' && a.playingOn === b.playingOn;
  }
}

export function parseRailFilter(params: SearchParamRecord): RailFilter {
  const rawStatus = firstParam(params.status)?.trim().toLowerCase();
  if (rawStatus && STATUS_SET.has(rawStatus)) {
    return { kind: 'status', status: rawStatus as GameStatus };
  }

  const rawShelf = firstParam(params.shelf)?.trim();
  if (rawShelf) {
    return { kind: 'shelf', shelf: rawShelf };
  }

  const rawCategory = firstParam(params.category)?.trim().toLowerCase();
  if (rawCategory) {
    const matched = PLATFORM_CATEGORY_LOOKUP.get(rawCategory);
    if (matched) {
      return { kind: 'platformCategory', category: matched };
    }
  }

  const rawSource = firstParam(params.source)?.trim();
  if (rawSource) {
    return {
      kind: 'playingOn',
      playingOn: canonicalizePlayingOn(rawSource) || rawSource,
    };
  }

  return { kind: 'all' };
}

export function serializeRailFilter(filter: RailFilter): SearchParamPatch {
  return {
    status: filter.kind === 'status' ? filter.status : undefined,
    shelf: filter.kind === 'shelf' ? filter.shelf : undefined,
    category: filter.kind === 'platformCategory' ? filter.category : undefined,
    source: filter.kind === 'playingOn' ? filter.playingOn : undefined,
  };
}

export function defaultRailHardwareTab(filter: RailFilter): RailHardwareTab {
  return filter.kind === 'playingOn' ? 'playingOn' : 'platforms';
}

export function parseRailHardwareTab(
  params: SearchParamRecord,
  railFilter: RailFilter,
): RailHardwareTab {
  const raw = firstParam(params.railTab)?.trim().toLowerCase();
  if (raw === 'playingon') return 'playingOn';
  if (raw === 'platforms') return 'platforms';
  return defaultRailHardwareTab(railFilter);
}

export function serializeRailHardwareTab(
  tab: RailHardwareTab,
  railFilter: RailFilter,
): SearchParamPatch {
  return {
    railTab: tab === defaultRailHardwareTab(railFilter) ? undefined : tab,
  };
}

export function parsePlatformFilter(
  params: SearchParamRecord,
  railFilter: RailFilter,
): string {
  const raw = firstParam(params.platform)?.trim();
  if (!raw || raw.toLowerCase() === 'all') return 'all';
  const canonical = canonicalizePlatform(raw);
  if (!canonical) return 'all';
  if (
    railFilter.kind === 'platformCategory' &&
    getPlatformCategory(canonical) !== railFilter.category
  ) {
    return 'all';
  }
  return canonical;
}

export function parsePlayingOnFilter(
  params: SearchParamRecord,
  railFilter: RailFilter,
): string {
  if (railFilter.kind === 'playingOn') return 'all';
  const raw = firstParam(params.playingOn)?.trim();
  if (!raw || raw.toLowerCase() === 'all') return 'all';
  return canonicalizePlayingOn(raw) || raw;
}

export function parseSearchQuery(params: SearchParamRecord): string {
  return firstParam(params.q) ?? '';
}

export function parseSortBy(params: SearchParamRecord): SortKey {
  const raw = firstParam(params.sort)?.trim().toLowerCase() as
    | SortKey
    | undefined;
  return raw && SORT_SET.has(raw) ? raw : 'updated';
}

export function parseDensity(params: SearchParamRecord): Density {
  const raw = firstParam(params.density)?.trim().toLowerCase() as
    | Density
    | undefined;
  return raw && DENSITY_SET.has(raw) ? raw : 'compact';
}

export function parseSelectedId(params: SearchParamRecord): string | null {
  const raw = firstParam(params.game)?.trim();
  return raw ? raw : null;
}

export function parseInspectorTab(params: SearchParamRecord): InspectorTab {
  const raw = firstParam(params.tab)?.trim().toLowerCase();
  return raw === 'notes' ? 'notes' : 'details';
}

function parseSearchString(search: string): SearchParamRecord {
  const out: SearchParamRecord = Object.create(null);
  const sp = new URLSearchParams(search);
  sp.forEach((value, key) => {
    const existing = out[key];
    if (existing === undefined) {
      out[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      out[key] = [existing, value];
    }
  });
  return out;
}

/**
 * Fallback search-params store backed by `window.location.search` and History API
 * for environments rendered outside `<Router>` (e.g., standalone component tests).
 */
function createWindowSearchParams(): [
  SearchParamRecord,
  (patch: SearchParamPatch, options?: { replace?: boolean }) => void,
] {
  const readWindowSearch = () =>
    typeof window !== 'undefined' ? window.location.search : '';

  let headedSearch = readWindowSearch();
  const [search, setSearch] = createSignal(headedSearch);

  onSettled(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      headedSearch = window.location.search;
      setSearch(headedSearch);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  const parsed = createMemo(() => parseSearchString(search()));

  const query = new Proxy<SearchParamRecord>(
    {},
    {
      get(_, prop) {
        if (typeof prop !== 'string') return undefined;
        return parsed()[prop];
      },
    },
  );

  const setSearchParams = (
    patch: SearchParamPatch,
    options?: { replace?: boolean },
  ) => {
    const merged = new URLSearchParams(headedSearch);
    for (const [key, value] of Object.entries(patch)) {
      if (value == null || value === '') {
        merged.delete(key);
      } else {
        merged.set(key, value);
      }
    }
    const qs = merged.toString();
    const nextSearch = qs ? `?${qs}` : '';
    if (nextSearch === headedSearch) return;
    headedSearch = nextSearch;
    setSearch(nextSearch);
    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      try {
        if (options?.replace) {
          window.history.replaceState(window.history.state, '', nextUrl);
        } else {
          window.history.pushState(window.history.state, '', nextUrl);
        }
      } catch {
        // Ignore History API restrictions in sandboxed environments.
      }
    }
  };

  return [query, setSearchParams];
}

export interface LibraryNavigationState {
  railFilter: Accessor<RailFilter>;
  railHardwareTab: Accessor<RailHardwareTab>;
  platformFilter: Accessor<string>;
  playingOnFilter: Accessor<string>;
  searchQuery: Accessor<string>;
  sortBy: Accessor<SortKey>;
  density: Accessor<Density>;
  selectedId: Accessor<string | null>;
  inspectorTab: Accessor<InspectorTab>;
  selectRailFilter: (next: RailFilter) => void;
  setRailHardwareTab: (tab: RailHardwareTab) => void;
  setPlatformFilter: (platform: string) => void;
  setPlayingOnFilter: (playingOn: string) => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sort: SortKey) => void;
  setDensity: (density: Density) => void;
  setSelectedId: (id: string | null, options?: { replace?: boolean }) => void;
  clearSelectedGame: () => void;
  setInspectorTab: (tab: InspectorTab) => void;
  resetFilters: () => void;
  resetAll: (options?: { replace?: boolean }) => void;
}

/**
 * URL-synchronized navigation & browse state for `LibraryWorkspace`.
 * Uses `@solidjs/router`'s `useSearchParams` when mounted inside a router,
 * falling back to `window.location.search` + History API otherwise.
 */
export function useLibraryNavigationState(): LibraryNavigationState {
  const [searchParams, setSearchParams] = useInRouter()
    ? useSearchParams()
    : createWindowSearchParams();

  const railFilter = createMemo<RailFilter>(
    () => parseRailFilter(searchParams),
    { equals: railFiltersEqual },
  );

  const railHardwareTab = createMemo<RailHardwareTab>(() =>
    parseRailHardwareTab(searchParams, railFilter()),
  );

  const platformFilter = createMemo<string>(() =>
    parsePlatformFilter(searchParams, railFilter()),
  );

  const playingOnFilter = createMemo<string>(() =>
    parsePlayingOnFilter(searchParams, railFilter()),
  );

  const searchQuery = createMemo<string>(() => parseSearchQuery(searchParams));

  const sortBy = createMemo<SortKey>(() => parseSortBy(searchParams));

  const density = createMemo<Density>(() => parseDensity(searchParams));

  const selectedId = createMemo<string | null>(() =>
    parseSelectedId(searchParams),
  );

  const inspectorTab = createMemo<InspectorTab>(() =>
    parseInspectorTab(searchParams),
  );

  const selectRailFilter = (next: RailFilter) => {
    const patch: SearchParamPatch = {
      ...serializeRailFilter(next),
    };

    if (next.kind === 'platformCategory') {
      patch.railTab = undefined;
      const currentPf = platformFilter();
      if (
        currentPf !== 'all' &&
        getPlatformCategory(currentPf) !== next.category
      ) {
        patch.platform = undefined;
      }
    }

    if (next.kind === 'playingOn') {
      patch.railTab = undefined;
      patch.playingOn = undefined;
    }

    setSearchParams(patch, { replace: false });
  };

  const setRailHardwareTab = (tab: RailHardwareTab) => {
    setSearchParams(serializeRailHardwareTab(tab, railFilter()), {
      replace: true,
    });
  };

  const setPlatformFilter = (platform: string) => {
    const clean = platform.trim();
    const next =
      !clean || clean.toLowerCase() === 'all'
        ? undefined
        : canonicalizePlatform(clean) || undefined;
    setSearchParams({ platform: next }, { replace: false });
  };

  const setPlayingOnFilter = (playingOn: string) => {
    const clean = playingOn.trim();
    const next =
      !clean || clean.toLowerCase() === 'all'
        ? undefined
        : canonicalizePlayingOn(clean) || clean;
    setSearchParams({ playingOn: next }, { replace: false });
  };

  const setSearchQuery = (query: string) => {
    setSearchParams({ q: query || undefined }, { replace: true });
  };

  const setSortBy = (sort: SortKey) => {
    setSearchParams(
      { sort: sort === 'updated' ? undefined : sort },
      { replace: true },
    );
  };

  const setDensity = (nextDensity: Density) => {
    setSearchParams(
      { density: nextDensity === 'compact' ? undefined : nextDensity },
      { replace: true },
    );
  };

  const setSelectedId = (
    id: string | null,
    options?: { replace?: boolean },
  ) => {
    const clean = id?.trim() || undefined;
    setSearchParams(
      { game: clean },
      { replace: options?.replace ?? false },
    );
  };

  const clearSelectedGame = () => {
    setSearchParams({ game: undefined, tab: undefined }, { replace: true });
  };

  const setInspectorTab = (tab: InspectorTab) => {
    setSearchParams(
      { tab: tab === 'details' ? undefined : tab },
      { replace: true },
    );
  };

  const resetFilters = () => {
    setSearchParams(
      {
        status: undefined,
        shelf: undefined,
        category: undefined,
        source: undefined,
        platform: undefined,
        playingOn: undefined,
        q: undefined,
      },
      { replace: false },
    );
  };

  const resetAll = (options?: { replace?: boolean }) => {
    setSearchParams(
      {
        status: undefined,
        shelf: undefined,
        category: undefined,
        source: undefined,
        railTab: undefined,
        platform: undefined,
        playingOn: undefined,
        q: undefined,
        game: undefined,
        tab: undefined,
      },
      { replace: options?.replace ?? true },
    );
  };

  return {
    railFilter,
    railHardwareTab,
    platformFilter,
    playingOnFilter,
    searchQuery,
    sortBy,
    density,
    selectedId,
    inspectorTab,
    selectRailFilter,
    setRailHardwareTab,
    setPlatformFilter,
    setPlayingOnFilter,
    setSearchQuery,
    setSortBy,
    setDensity,
    setSelectedId,
    clearSelectedGame,
    setInspectorTab,
    resetFilters,
    resetAll,
  };
}
