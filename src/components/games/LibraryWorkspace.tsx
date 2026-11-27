import ArrowDownUp from '@lucide/solid/icons/arrow-down-up';
import ArrowRight from '@lucide/solid/icons/arrow-right';
import Menu from '@lucide/solid/icons/menu';
import Plus from '@lucide/solid/icons/plus';
import RotateCcw from '@lucide/solid/icons/rotate-ccw';
import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from '@ui-sdk/solid/resizable';
import { useShortcut, useShortcutHint } from '@ui-sdk/solid/shortcuts';
import { Toggle, ToggleGroup } from '@ui-sdk/solid/toggle';
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onSettled,
  Show,
  snapshot,
  useContext,
} from 'solid-js';
import { optimizeRawgCoverUrl, useGameCoverSrc } from '../../lib/covers';
import {
  createGameApiClient,
  type CatalogGameInput,
  type GameApiClient,
} from '../../lib/game-apis';
import {
  createToaster,
  GlassBadge,
  GlassBanner,
  GlassButton,
  GlassChip,
  glassChipClass,
  GlassDrawer,
  GlassEmptyState,
  GlassKbd,
  GlassSearchInput,
  GlassSegmentedTabs,
  GlassSelect,
  GlassSelectContent,
  GlassSelectIndicator,
  GlassSelectItem,
  GlassSelectTrigger,
  GlassSelectValue,
  GlassStatusDot,
  GlassSurface,
  GlassToastRegion,
  useThemeSync,
  type SegmentedTabOption,
} from '../ui';
import { ApiGameSearch } from './ApiGameSearch';
import { ConflictResolverModal } from './ConflictResolverModal';
import { GameInspector } from './GameInspector';
import { GamesContext } from './games-store';
import { NavigationRail } from './NavigationRail';
import { useLibraryNavigationState } from './navigation-url';
import { QuickAddPopover } from './QuickAddPopover';
import { SodiumDoubledCap, SpectralMark } from './SpectralMark';
import { StatusSelect } from './StatusSelect';
import { ThemeSwitcher } from './ThemeSwitcher';
import { useMobileNavSwipe } from './use-mobile-nav-swipe';
import {
  formatCount,
  formatPlatformShort,
  formatPlaytime,
  formatReleaseDate,
  formatShortDate,
  getPlatformCategory,
  getPlayingOnCategory,
  getTitleMonogram,
  PLATFORM_CATEGORIES,
  PLATFORM_CATEGORY_COLORS,
  PLAYING_ON_CATEGORY_COLORS,
  SAMPLE_LIBRARY,
  SORT_OPTIONS,
  STATUS_META,
  STATUS_ORDER,
  type Density,
  type Game,
  type GameStatus,
  type PlatformCategory,
  type SortKey,
} from './types';

const DENSITY_OPTIONS: readonly SegmentedTabOption<Density>[] = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Roomy' },
];

function ActiveCoverMedia(props: {
  gameId: string;
  coverUrl: string;
  title: string;
}) {
  const { src } = useGameCoverSrc(
    () => props.gameId,
    () => props.coverUrl,
  );
  const [broken, setBroken] = createSignal(() => {
    void props.gameId;
    void props.coverUrl;
    return false;
  });

  return (
    <div
      class="active-cover-media"
      data-has-img={src() && !broken() ? 'true' : 'false'}
      aria-hidden="true"
    >
      <Show
        when={!broken() ? src() : ''}
        fallback={
          <div
            class="active-cover-fallback"
            data-tone={String((props.title.charCodeAt(0) || 0) % 4)}
          >
            <span class="active-cover-monogram">
              {getTitleMonogram(props.title)}
            </span>
          </div>
        }
      >
        {(url) => (
          <img
            src={url()}
            alt=""
            draggable="false"
            class="active-cover-img"
            loading="lazy"
            onError={() => setBroken(true)}
          />
        )}
      </Show>
    </div>
  );
}

function createMediaQuery(query: string, fallback: boolean) {
  const initial =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : fallback;
  const [matches, setMatches] = createSignal(initial);
  onSettled(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    if (mq.matches !== matches()) setMatches(mq.matches);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  });
  return matches;
}

export default function LibraryWorkspace(props: {
  gameApiClient?: GameApiClient;
}) {
  useThemeSync();
  const [state, actions, sync] = useContext(GamesContext);
  const toaster = createToaster();
  onCleanup(() => toaster.dismiss());

  const isDesktop = createMediaQuery('(min-width: 1024px)', true);
  const isSmUp = createMediaQuery('(min-width: 640px)', true);
  const {
    railFilter,
    railHardwareTab,
    platformFilter,
    playingOnFilter,
    searchQuery,
    sortBy,
    density,
    selectedId,
    inspectorTab,
    selectRailFilter: handleSelectRailFilter,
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
  } = useLibraryNavigationState();
  const [inspectorDismissed, setInspectorDismissed] = createSignal(false);
  const [quickAddOpen, setQuickAddOpen] = createSignal(false);
  const [mobileRailOpen, setMobileRailOpen] = createSignal(false);
  const [conflictModalOpen, setConflictModalOpen] = createSignal(false);
  const [emptySelectedGame, setEmptySelectedGame] =
    createSignal<CatalogGameInput | null>(null);
  const [emptyStatus, setEmptyStatus] = createSignal<GameStatus>('playing');

  let prevConflictCount = 0;
  createEffect(
    () => sync.status().conflicts.length,
    (count) => {
      if (count > prevConflictCount) {
        toaster(
          `${count} sync ${count === 1 ? 'conflict' : 'conflicts'} detected`,
          {
            description: 'A game was edited on this device and in the cloud.',
            action: {
              label: 'Resolve',
              onAction: () => setConflictModalOpen(true),
            },
          },
        );
      } else if (count === 0 && prevConflictCount > 0) {
        setConflictModalOpen(false);
      }
      prevConflictCount = count;
    },
  );

  let searchInputRef: HTMLInputElement | undefined;
  const searchHint = useShortcutHint('/');

  useMobileNavSwipe({
    enabled: () =>
      !isDesktop() &&
      !mobileRailOpen() &&
      !selectedGame() &&
      !conflictModalOpen() &&
      !quickAddOpen(),
    onOpen: () => setMobileRailOpen(true),
  });

  // Single coarse snapshot memo so aggregate derivations track 4 sources
  // instead of 2,000+ store proxy fields on 1,000-game libraries.
  const librarySnap = createMemo(() => {
    void actions.revision();
    void state.games;
    void state.games.length;
    void state.shelves.length;
    return snapshot(state);
  });

  const gamesById = createMemo(() => {
    const map = new Map<string, Game>();
    for (const g of librarySnap().games) map.set(g.id, g);
    return map;
  });

  // Quiet one-shot backfill for existing API-sourced games missing a releaseDate
  const backfilledReleaseIds = new Set<string>();
  createEffect(
    () => ({
      apiClient: props.gameApiClient,
      offline: sync.status().connectivity === 'offline',
      missing: librarySnap()
        .games.filter(
          (g) =>
            !g.releaseDate &&
            g.source?.provider &&
            g.source?.externalId &&
            !backfilledReleaseIds.has(g.id),
        )
        .map((g) => ({
          id: g.id,
          provider: g.source!.provider,
          externalId: g.source!.externalId,
        })),
    }),
    ({ apiClient, offline, missing }) => {
      if (import.meta.env.MODE === 'test' || offline || missing.length === 0) {
        return;
      }
      const client = apiClient ?? createGameApiClient();
      for (const item of missing) {
        backfilledReleaseIds.add(item.id);
        void client
          .getById(item.provider, item.externalId)
          .then((details) => {
            if (details?.releaseDate) {
              actions.updateGame(item.id, { releaseDate: details.releaseDate });
            }
          })
          .catch(() => {});
      }
    },
  );

  // Derived counts
  const statusCounts = createMemo(() => {
    const counts: Record<GameStatus, number> = {
      playing: 0,
      backlog: 0,
      completed: 0,
      wishlist: 0,
      dropped: 0,
    };
    for (const g of librarySnap().games) counts[g.status] += 1;
    return counts;
  });

  const shelfCounts = createMemo(() => {
    const snap = librarySnap();
    const map: Record<string, number> = {};
    for (const shelf of snap.shelves) map[shelf] = 0;
    for (const g of snap.games) {
      for (const s of g.shelves) map[s] = (map[s] ?? 0) + 1;
    }
    return map;
  });

  // Platform category counts (each game counted once per platform family it's available on)
  const platformCategoryCounts = createMemo(() => {
    const map: Record<string, number> = {};
    for (const g of librarySnap().games) {
      const seen = new Set<PlatformCategory | 'Other'>();
      for (const p of g.platforms) {
        seen.add(getPlatformCategory(p));
      }
      for (const cat of seen) {
        map[cat] = (map[cat] ?? 0) + 1;
      }
    }
    return map;
  });

  const platformCategories = createMemo<(PlatformCategory | 'Other')[]>(() => {
    const counts = platformCategoryCounts();
    const ordered: (PlatformCategory | 'Other')[] = [
      ...PLATFORM_CATEGORIES,
      'Other',
    ];
    return ordered.filter((cat) => (counts[cat] ?? 0) > 0);
  });

  // Playing On counts (where the user plays each game)
  const playingOnCounts = createMemo(() => {
    const map: Record<string, number> = {};
    for (const g of librarySnap().games) {
      if (g.playingOn) {
        map[g.playingOn] = (map[g.playingOn] ?? 0) + 1;
      }
    }
    return map;
  });

  const playingOnSources = createMemo(() => {
    const counts = playingOnCounts();
    return Object.keys(counts).sort(
      (a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b),
    );
  });

  const playingOnSelectItems = createMemo(() => {
    const counts = playingOnCounts();
    return [
      { value: 'all', label: 'Playing On: All' },
      ...playingOnSources().map((label) => ({
        value: label,
        label: `${label} (${formatCount(counts[label] ?? 0)})`,
      })),
    ];
  });

  // Available platforms across the library (scoped to active platform category if selected)
  const availablePlatforms = createMemo(() => {
    const rf = railFilter();
    const counts = new Map<string, number>();
    for (const g of librarySnap().games) {
      for (const p of g.platforms) {
        if (
          rf.kind === 'platformCategory' &&
          getPlatformCategory(p) !== rf.category
        ) {
          continue;
        }
        counts.set(p, (counts.get(p) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name);
  });

  const primaryPlatformCap = createMemo(() => (isSmUp() ? 3 : 2));
  const primaryPlatforms = createMemo(() =>
    availablePlatforms().slice(0, primaryPlatformCap()),
  );
  const overflowPlatforms = createMemo(() =>
    availablePlatforms().slice(primaryPlatformCap()),
  );
  const overflowPlatformItems = createMemo(() =>
    overflowPlatforms().map((p) => ({ value: p, label: p })),
  );

  const playingGames = createMemo(() =>
    librarySnap()
      .games.filter((g) => g.status === 'playing')
      .sort((a, b) => b.updatedAt - a.updatedAt),
  );

  const totalPlayingHours = createMemo(() =>
    playingGames().reduce(
      (sum, g) => sum + Math.max(0, g.playtimeHours ?? 0),
      0,
    ),
  );

  const filteredGames = createMemo(() => {
    const rf = railFilter();
    const pf = platformFilter();
    const pof = playingOnFilter();
    const q = searchQuery().trim().toLowerCase();
    const sort = sortBy();

    const list = librarySnap().games.filter((g) => {
      if (rf.kind === 'status' && g.status !== rf.status) return false;
      if (rf.kind === 'shelf' && !g.shelves.includes(rf.shelf)) return false;
      if (
        rf.kind === 'platformCategory' &&
        !g.platforms.some((p) => getPlatformCategory(p) === rf.category)
      ) {
        return false;
      }
      if (rf.kind === 'playingOn' && g.playingOn !== rf.playingOn) return false;
      if (pf !== 'all' && !g.platforms.includes(pf)) return false;
      if (pof !== 'all' && g.playingOn !== pof) return false;
      if (q) {
        const platformText = g.platforms
          .map((p) => `${p} ${formatPlatformShort(p)} ${getPlatformCategory(p)}`)
          .join(' ');
        const playingCategory = g.playingOn
          ? getPlayingOnCategory(g.playingOn)
          : '';
        const hay =
          `${g.title} ${g.playingOn} ${playingCategory} ${platformText} ${g.notes} ${g.shelves.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      if (sort === 'playtime') {
        return (b.playtimeHours ?? -1) - (a.playtimeHours ?? -1);
      }
      return b.updatedAt - a.updatedAt;
    });
  });

  const playingGameIds = createMemo(() => playingGames().map((g) => g.id));

  const PAGE_SIZE = 50;
  const [visibleLimit, setVisibleLimit] = createSignal(() => {
    void railFilter();
    void platformFilter();
    void playingOnFilter();
    void searchQuery();
    void sortBy();
    return PAGE_SIZE;
  });
  const visibleGames = createMemo(() =>
    filteredGames().slice(0, visibleLimit()),
  );
  const visibleGameIds = createMemo(() => visibleGames().map((g) => g.id));

  const selectedGame = createMemo(() => {
    const id = selectedId();
    if (id) {
      const found = state.games.find((g) => g.id === id);
      if (found) return found;
    }
    if (isDesktop() && !inspectorDismissed() && state.games.length > 0) {
      return (
        state.games.find((g) => g.status === 'playing') ??
        state.games[0] ??
        null
      );
    }
    return null;
  });

  const activeGameId = createMemo(() => selectedGame()?.id ?? null);

  const hasActiveFilters = createMemo(
    () =>
      railFilter().kind !== 'all' ||
      platformFilter() !== 'all' ||
      playingOnFilter() !== 'all' ||
      searchQuery().trim().length > 0,
  );

  const quickAddDefaultStatus = createMemo<GameStatus>(() => {
    const rf = railFilter();
    return rf.kind === 'status' ? rf.status : 'backlog';
  });

  const activeShelfName = createMemo(() => {
    const rf = railFilter();
    return rf.kind === 'shelf' ? rf.shelf : undefined;
  });

  const showPlayingBand = createMemo(() => {
    const rf = railFilter();
    return (
      state.games.length > 0 &&
      searchQuery().trim() === '' &&
      platformFilter() === 'all' &&
      playingOnFilter() === 'all' &&
      (rf.kind === 'all' || (rf.kind === 'status' && rf.status === 'playing'))
    );
  });

  const viewHeading = createMemo(() => {
    const rf = railFilter();
    if (rf.kind === 'status') return STATUS_META[rf.status].label;
    if (rf.kind === 'shelf') return rf.shelf;
    if (rf.kind === 'platformCategory') return rf.category;
    if (rf.kind === 'playingOn') return `Playing On · ${rf.playingOn}`;
    return 'Library';
  });

  const selectGame = (id: string, options?: { replace?: boolean }) => {
    setInspectorDismissed(false);
    setSelectedId(id, options);
  };

  const closeInspector = () => {
    setInspectorDismissed(true);
    clearSelectedGame();
  };

  const handleStatusChange = (game: Game, next: GameStatus) => {
    if (game.status === next) return;
    if (activeGameId() === game.id) setSelectedId(game.id, { replace: true });
    actions.setStatus(game.id, next);
  };

  const handleDeleteGame = (id: string) => {
    const removed = actions.removeGame(id);
    if (!removed) return;
    if (selectedId() === id) clearSelectedGame();
    toaster(`Deleted ${removed.title}`, {
      description: 'Removed from your library.',
      action: {
        label: 'Undo',
        onAction: () => {
          actions.restoreGame(removed);
          selectGame(removed.id);
        },
      },
    });
  };

  // Keyboard shortcuts via @ui-sdk/solid/shortcuts
  useShortcut(
    '/',
    () => {
      searchInputRef?.focus();
      searchInputRef?.select();
    },
    { description: 'Focus library search' },
  );

  useShortcut(
    'n',
    () => {
      setQuickAddOpen(true);
    },
    { description: 'Add a new game' },
  );

  useShortcut(
    'escape',
    () => {
      if (conflictModalOpen()) {
        setConflictModalOpen(false);
      } else if (searchQuery()) {
        setSearchQuery('');
      } else if (activeGameId()) {
        closeInspector();
      }
    },
    { description: 'Clear search or close inspector', allowInInput: true },
  );

  useShortcut(
    'j',
    () => {
      const list = filteredGames();
      if (list.length === 0) return;
      const idx = list.findIndex((g) => g.id === activeGameId());
      const next = list[Math.min(list.length - 1, idx + 1)];
      if (next) selectGame(next.id, { replace: true });
    },
    { description: 'Select next game' },
  );

  useShortcut(
    'k',
    () => {
      const list = filteredGames();
      if (list.length === 0) return;
      const idx = list.findIndex((g) => g.id === activeGameId());
      const prev = list[Math.max(0, idx <= 0 ? 0 : idx - 1)];
      if (prev) selectGame(prev.id, { replace: true });
    },
    { description: 'Select previous game' },
  );

  return (
    <div class="app-shell relative flex h-dvh w-full overflow-hidden">
      <Resizable
        autoSaveId="my-games-workspace-v2"
        disabled={!isDesktop()}
        class="relative flex h-full min-w-0 flex-1 overflow-hidden"
      >
        {/* Desktop calibrated left rail */}
        <Show when={isDesktop()}>
          <ResizablePanel
            id="sidebar"
            defaultSize="280px"
            minSize="232px"
            maxSize="420px"
            class="app-rail-pane relative h-full min-w-0 overflow-hidden"
          >
            <aside aria-label="Library navigation sidebar" class="h-full">
              <NavigationRail
                filter={railFilter()}
                onSelectFilter={handleSelectRailFilter}
                hardwareTab={railHardwareTab()}
                onSelectHardwareTab={setRailHardwareTab}
                totalCount={state.games.length}
                statusCounts={statusCounts()}
                platformCategories={platformCategories()}
                platformCategoryCounts={platformCategoryCounts()}
                playingOnSources={playingOnSources()}
                playingOnCounts={playingOnCounts()}
                shelves={state.shelves}
                shelfCounts={shelfCounts()}
                onAddShelf={(name) => actions.addShelf(name)}
                onRemoveShelf={(name) => actions.removeShelf(name)}
                onOpenConflicts={() => setConflictModalOpen(true)}
              />
            </aside>
          </ResizablePanel>
          <ResizableHandle
            tabindex={0}
            aria-label="Resize navigation sidebar"
            class="workspace-resize-handle"
          >
            <span aria-hidden="true" class="workspace-resize-grip" />
          </ResizableHandle>
        </Show>

        {/* Center Primary Workspace */}
        <ResizablePanel
          id="library"
          minSize="380px"
          class="relative h-full min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain"
        >
          <main class="workspace-main-container relative flex min-h-full min-w-0 flex-col">
            {/* Top Utility Bar */}
            <header class="app-topbar sticky top-0 z-20 flex min-h-[60px] shrink-0 items-center gap-3 px-3.5 sm:px-5">
              <GlassButton
                variant="control"
                size="lg"
                iconOnly
                aria-label="Open library navigation"
                class="app-menu-btn lg:hidden"
                onClick={() => setMobileRailOpen(true)}
              >
                <Menu strokeWidth={1.6} aria-hidden="true" class="size-5 shrink-0" />
              </GlassButton>

              <GlassSearchInput
                elevated
                size="md"
                class="app-search-group flex-1"
                inputRef={(el) => {
                  searchInputRef = el;
                }}
                ariaLabel="Search games, platforms, or notes"
                clearAriaLabel="Clear search"
                ariaKeyshortcuts={searchHint.ariaKeyshortcuts()}
                shortcutHint={searchHint.text()}
                placeholder={
                  state.games.length > 0
                    ? `Search ${formatCount(state.games.length)} ${state.games.length === 1 ? 'title' : 'titles'}, platforms, storefronts, or notes…`
                    : 'Search library…'
                }
                value={searchQuery()}
                onValueChange={setSearchQuery}
              />

              <ThemeSwitcher />

              <QuickAddPopover
                open={quickAddOpen()}
                onOpenChange={setQuickAddOpen}
                defaultStatus={quickAddDefaultStatus()}
                activeShelf={activeShelfName()}
                isOnline={sync.status().connectivity !== 'offline'}
                gameApiClient={props.gameApiClient}
                onSubmit={(input) => {
                  const created = actions.addGame(input);
                  if (created) {
                    selectGame(created.id);
                    toaster(`Added ${created.title}`, {
                      description: `Logged under ${STATUS_META[created.status].label}.`,
                    });
                  }
                }}
              />
            </header>

            {/* Honest synthetic sample-data disclosure bar */}
            <Show when={state.sampleMode && state.games.length > 0}>
              <GlassBanner
                variant="bar"
                dismissAriaLabel="Dismiss sample notice"
                onDismiss={() => actions.dismissSampleBanner()}
                actions={
                  <GlassButton
                    variant="link"
                    size="sm"
                    aria-label="Clear sample data"
                    onClick={() => {
                      actions.clearSampleLibrary();
                      setInspectorDismissed(false);
                      resetAll({ replace: true });
                      toaster('Sample library cleared', {
                        description: 'Start logging your own games anytime.',
                      });
                    }}
                  >
                    <span class="sm:hidden">Clear</span>
                    <span class="hidden sm:inline">Clear sample data</span>
                  </GlassButton>
                }
              >
                <span class="block truncate text-[13px]">
                  <span class="sm:hidden">
                    {state.games.length} sample games
                  </span>
                  <span class="hidden sm:inline">
                    Exploring with {state.games.length} sample games — clear
                    them anytime to start fresh.
                  </span>
                </span>
              </GlassBanner>
            </Show>

            {/* Main workspace content */}
            <div class="flex-1">
              <Show
                when={state.games.length > 0}
                fallback={
                  /* First-run 0-game empty state */
                  <section class="mx-auto flex max-w-xl flex-col px-5 py-14">
                    <GlassSurface
                      variant="card"
                      padding="lg"
                      class="app-empty-card"
                    >
                      <h1 class="font-display text-3xl font-semibold tracking-[-0.02em] text-[var(--ink-bone)]">
                        Start Your Library
                      </h1>
                      <p class="mt-2.5 max-w-[54ch] text-base leading-relaxed text-[var(--ink-secondary)]">
                        Search for a game to add your first title. Your library
                        saves automatically and syncs when you&apos;re online.
                      </p>

                      <form
                        class="mt-6 space-y-3"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const picked = emptySelectedGame();
                          if (
                            !picked ||
                            !picked.source?.provider ||
                            !picked.source?.externalId
                          ) {
                            return;
                          }
                          const created = actions.addGame({
                            title: picked.name,
                            status: emptyStatus(),
                            source: {
                              provider: picked.source.provider,
                              externalId: picked.source.externalId,
                            },
                            platforms: picked.platform,
                            coverUrl: picked.coverPhoto
                              ? optimizeRawgCoverUrl(picked.coverPhoto)
                              : '',
                            releaseDate: picked.releaseDate ?? '',
                          });
                          if (created) {
                            setEmptySelectedGame(null);
                            selectGame(created.id);
                          }
                        }}
                      >
                        <ApiGameSearch
                          active={state.games.length === 0}
                          isOnline={sync.status().connectivity !== 'offline'}
                          selected={emptySelectedGame()}
                          onSelect={setEmptySelectedGame}
                          gameApiClient={props.gameApiClient}
                          ariaLabel="First game title"
                          placeholder="Search for a game (e.g. Hollow Knight)…"
                          showLabelRow={false}
                        />
                        <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <StatusSelect
                            value={emptyStatus()}
                            onChange={setEmptyStatus}
                            size="form"
                            ariaLabel="Initial status"
                          />
                          <GlassButton
                            type="submit"
                            variant="primary"
                            size="lg"
                            disabled={!emptySelectedGame()}
                          >
                            <Plus strokeWidth={1.6} aria-hidden="true" class="size-4 shrink-0" />
                            <span>Log Game</span>
                          </GlassButton>
                        </div>
                      </form>

                      <div class="app-empty-footer mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-[var(--ink-muted)]">
                        <span>
                          Keyboard shortcuts: <GlassKbd>N</GlassKbd> to add ·{' '}
                          <GlassKbd>/</GlassKbd> to search
                        </span>
                        <GlassButton
                          variant="link"
                          size="sm"
                          onClick={() => {
                            actions.loadSampleLibrary();
                            setInspectorDismissed(false);
                          }}
                        >
                          <RotateCcw strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
                          <span>
                            Load {SAMPLE_LIBRARY.games.length} sample games
                          </span>
                        </GlassButton>
                      </div>
                    </GlassSurface>
                  </section>
                }
              >
                {/* Currently Playing Band */}
                <Show when={showPlayingBand()}>
                  <section
                    aria-labelledby="currently-playing-heading"
                    class="app-active-band px-3.5 py-4 sm:px-5 sm:py-5"
                  >
                    <div class="active-tray-head mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <h1
                        id="currently-playing-heading"
                        class="inline-flex min-w-0 items-center gap-2.5 font-display text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-bone)]"
                      >
                        <SpectralMark status="playing" />
                        <span class="truncate">Currently Playing</span>
                        <GlassBadge variant="count" class="relative top-0.5">
                          {formatCount(playingGames().length)}
                        </GlassBadge>
                      </h1>

                      <div class="active-tray-head-right">
                        <span class="tabular font-sans text-[13px] leading-none font-medium whitespace-nowrap text-[var(--ink-muted)]">
                          {totalPlayingHours() > 0
                            ? `${formatPlaytime(totalPlayingHours())} played`
                            : 'No hours yet'}
                        </span>
                        <Show when={playingGames().length > 3}>
                          <span
                            class="active-tray-swipe-tag"
                            aria-hidden="true"
                          >
                            <span class="opacity-50">·</span>
                            <span>Scroll</span>
                          </span>
                        </Show>
                      </div>
                    </div>

                    <Show
                      when={playingGames().length > 0}
                      fallback={
                        <GlassBanner
                          variant="notice"
                          actions={
                            <GlassButton
                              variant="accent"
                              size="sm"
                              onClick={() =>
                                handleSelectRailFilter({
                                  kind: 'status',
                                  status: 'backlog',
                                })
                              }
                            >
                              <span>
                                Browse Backlog ({statusCounts().backlog})
                              </span>
                              <ArrowRight strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
                            </GlassButton>
                          }
                        >
                          Not playing anything right now. Pick a game from your
                          backlog when you&apos;re ready to start something new.
                        </GlassBanner>
                      }
                    >
                      <div
                        class="active-tray-wrap"
                        data-at-start="true"
                        data-at-end={
                          playingGames().length <= 3 ? 'true' : 'false'
                        }
                      >
                        <Show when={playingGames().length > 3}>
                          <GlassButton
                            variant="frosted"
                            size="lg"
                            iconOnly
                            aria-label="Scroll currently playing games left"
                            class="active-tray-edge-btn active-tray-edge-left"
                            onClick={(e) => {
                              const el = e.currentTarget
                                .closest('.active-tray-wrap')
                                ?.querySelector<HTMLElement>('[data-scroller]');
                              el?.scrollBy({
                                left: -Math.max(280, el.clientWidth * 0.68),
                                behavior: 'smooth',
                              });
                            }}
                          >
                            <ArrowRight strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0 rotate-180 rtl:rotate-0" />
                          </GlassButton>
                        </Show>

                        <div
                          data-scroller=""
                          data-count={
                            playingGames().length <= 2
                              ? String(playingGames().length)
                              : 'many'
                          }
                          class="active-tray"
                          onDragStart={(e) => e.preventDefault()}
                          onScroll={(e) => {
                            const el = e.currentTarget;
                            const wrap = el.parentElement;
                            if (!wrap) return;
                            wrap.dataset.atStart =
                              el.scrollLeft <= 4 ? 'true' : 'false';
                            wrap.dataset.atEnd =
                              el.scrollLeft + el.clientWidth >=
                              el.scrollWidth - 4
                                ? 'true'
                                : 'false';
                          }}
                          onPointerDown={(e) => {
                            if (e.pointerType === 'touch' || e.button !== 0)
                              return;
                            const tray = e.currentTarget;
                            const startX = e.clientX;
                            const startScroll = tray.scrollLeft;
                            let moved = false;
                            let lastX = startX;
                            let lastT = performance.now();
                            let velocity = 0;
                            const onMove = (ev: PointerEvent) => {
                              const dx = ev.clientX - startX;
                              if (!moved && Math.abs(dx) > 5) {
                                moved = true;
                                tray.dataset.dragging = 'true';
                              }
                              if (!moved) return;
                              ev.preventDefault();
                              tray.scrollLeft = startScroll - dx;
                              const now = performance.now();
                              const dt = Math.max(1, now - lastT);
                              velocity = (lastX - ev.clientX) / dt;
                              lastX = ev.clientX;
                              lastT = now;
                            };
                            const onUp = () => {
                              window.removeEventListener('pointermove', onMove);
                              window.removeEventListener('pointerup', onUp);
                              window.removeEventListener('pointercancel', onUp);
                              delete tray.dataset.dragging;
                              if (moved) {
                                const suppress = (ev: MouseEvent) => {
                                  ev.preventDefault();
                                  ev.stopPropagation();
                                };
                                window.addEventListener('click', suppress, {
                                  capture: true,
                                  once: true,
                                });
                                window.setTimeout(
                                  () =>
                                    window.removeEventListener(
                                      'click',
                                      suppress,
                                      {
                                        capture: true,
                                      },
                                    ),
                                  80,
                                );
                                if (Math.abs(velocity) > 0.12) {
                                  tray.scrollBy({
                                    left: Math.max(
                                      -420,
                                      Math.min(420, velocity * 180),
                                    ),
                                    behavior: 'smooth',
                                  });
                                }
                              }
                            };
                            window.addEventListener('pointermove', onMove, {
                              passive: false,
                            });
                            window.addEventListener('pointerup', onUp);
                            window.addEventListener('pointercancel', onUp);
                          }}
                        >
                          <For each={playingGameIds()}>
                            {(id) => (
                              <Show when={gamesById().get(id)}>
                                {(game) => (
                                  <button
                                    type="button"
                                    class="active-tray-card"
                                    title={game().title}
                                    data-selected={
                                      activeGameId() === game().id
                                        ? 'true'
                                        : 'false'
                                    }
                                    aria-pressed={
                                      activeGameId() === game().id
                                        ? 'true'
                                        : 'false'
                                    }
                                    onClick={() => selectGame(game().id)}
                                  >
                                    <ActiveCoverMedia
                                      gameId={game().id}
                                      coverUrl={game().coverUrl}
                                      title={game().title}
                                    />
                                    <div
                                      class="active-cover-scrim"
                                      aria-hidden="true"
                                    />

                                    <div class="active-cover-top">
                                      <SodiumDoubledCap />
                                    </div>

                                    <div class="active-tray-card-ledger">
                                      <div class="active-tray-card-row">
                                        <span class="active-tray-card-title-group">
                                          <span
                                            class="active-tray-card-title"
                                            dir="auto"
                                          >
                                            {game().title}
                                          </span>
                                          <Show when={game().releaseDate}>
                                            <span class="active-tray-card-date tabular">
                                              ·{' '}
                                              {formatReleaseDate(
                                                game().releaseDate,
                                                'month-year',
                                              )}
                                            </span>
                                          </Show>
                                        </span>
                                      </div>
                                      <div class="active-tray-card-sub">
                                        <span class="truncate" dir="auto">
                                          {game().playingOn ||
                                            (game().platforms.length > 0
                                              ? game()
                                                  .platforms.slice(0, 2)
                                                  .map(formatPlatformShort)
                                                  .join(', ')
                                              : 'Unassigned')}
                                        </span>
                                        <span class="active-tray-card-meta">
                                          <Show
                                            when={game().playtimeHours !== null}
                                          >
                                            <span class="active-tray-card-hours tabular">
                                              {formatPlaytime(
                                                game().playtimeHours,
                                              )}
                                            </span>
                                          </Show>
                                        </span>
                                      </div>
                                    </div>
                                  </button>
                                )}
                              </Show>
                            )}
                          </For>
                        </div>

                        <Show when={playingGames().length > 3}>
                          <GlassButton
                            variant="frosted"
                            size="lg"
                            iconOnly
                            aria-label="Scroll currently playing games right"
                            class="active-tray-edge-btn active-tray-edge-right"
                            onClick={(e) => {
                              const el = e.currentTarget
                                .closest('.active-tray-wrap')
                                ?.querySelector<HTMLElement>('[data-scroller]');
                              el?.scrollBy({
                                left: Math.max(280, el.clientWidth * 0.68),
                                behavior: 'smooth',
                              });
                            }}
                          >
                            <ArrowRight strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0 rtl:rotate-180" />
                          </GlassButton>
                        </Show>
                      </div>
                    </Show>
                  </section>
                </Show>

                {/* Mobile status tabs strip — compact labels fit cleanly on 390px */}
                <nav
                  class="app-mobile-tabs no-scrollbar scroll-fade-r flex items-center gap-1.5 overflow-x-auto px-3.5 py-2.5 lg:hidden"
                  aria-label="Filter by status"
                >
                  <GlassChip
                    variant="filter"
                    size="sm"
                    active={railFilter().kind === 'all'}
                    class="shrink-0 py-1.5"
                    onClick={() => handleSelectRailFilter({ kind: 'all' })}
                  >
                    All {formatCount(state.games.length)}
                  </GlassChip>
                  <For each={STATUS_ORDER}>
                    {(status) => (
                      <GlassChip
                        variant="filter"
                        size="sm"
                        active={
                          railFilter().kind === 'status' &&
                          (
                            railFilter() as {
                              kind: 'status';
                              status: GameStatus;
                            }
                          ).status === status
                        }
                        class="shrink-0 py-1.5"
                        onClick={() =>
                          handleSelectRailFilter({ kind: 'status', status })
                        }
                      >
                        <span>{STATUS_META[status].shortLabel}</span>
                        <span class="tabular opacity-70">
                          {formatCount(statusCounts()[status])}
                        </span>
                      </GlassChip>
                    )}
                  </For>
                </nav>

                {/* Filter & Sort Toolbar — Available Platforms + Playing On + Density + Sort */}
                <div class="app-toolbar flex flex-wrap items-center gap-2 px-3.5 py-2.5 sm:px-5">
                  <Show when={!showPlayingBand()}>
                    <h1 class="app-view-heading mr-1 shrink-0 font-display text-[var(--ink-bone)]">
                      {viewHeading()}
                    </h1>
                  </Show>

                  <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    <ToggleGroup
                      aria-label="Filter by available platform"
                      value={
                        platformFilter() === 'all' ? [] : [platformFilter()]
                      }
                      onValueChange={(vals) => {
                        const next = vals[0] ?? 'all';
                        setPlatformFilter(next);
                      }}
                      class="app-platform-capsule flex min-w-0 items-center gap-1.5"
                    >
                      <GlassChip
                        variant="filter"
                        size="sm"
                        active={platformFilter() === 'all'}
                        class="shrink-0"
                        onClick={() => setPlatformFilter('all')}
                      >
                        All Platforms
                      </GlassChip>
                      <For each={primaryPlatforms()}>
                        {(platform) => (
                          <Toggle
                            value={platform}
                            class={glassChipClass({
                              variant: 'filter',
                              size: 'sm',
                              class: 'shrink-0',
                            })}
                          >
                            {formatPlatformShort(platform)}
                          </Toggle>
                        )}
                      </For>
                    </ToggleGroup>

                    <Show when={overflowPlatforms().length > 0}>
                      <GlassSelect
                        items={overflowPlatformItems()}
                        value={
                          overflowPlatforms().includes(platformFilter())
                            ? platformFilter()
                            : null
                        }
                        placeholder={`+${overflowPlatforms().length} more`}
                        onValueChange={(val) => {
                          if (typeof val === 'string') setPlatformFilter(val);
                        }}
                      >
                        <GlassSelectTrigger
                          variant="chip"
                          size="sm"
                          aria-label="More available platforms"
                          active={overflowPlatforms().includes(platformFilter())}
                        >
                          <GlassSelectValue />
                        </GlassSelectTrigger>
                        <GlassSelectContent class="min-w-[184px]">
                          <For each={overflowPlatforms()}>
                            {(platform) => (
                              <GlassSelectItem value={platform} label={platform}>
                                <span class="inline-flex items-center gap-2">
                                  <GlassStatusDot
                                    size="xs"
                                    color={
                                      PLATFORM_CATEGORY_COLORS[
                                        getPlatformCategory(platform)
                                      ]
                                    }
                                  />
                                  <span>{platform}</span>
                                </span>
                              </GlassSelectItem>
                            )}
                          </For>
                        </GlassSelectContent>
                      </GlassSelect>
                    </Show>

                    {/* Playing On Filter (Storefront / Console / Emulation) */}
                    <Show
                      when={
                        playingOnSources().length > 0 &&
                        railFilter().kind !== 'playingOn'
                      }
                    >
                      <GlassSelect
                        items={playingOnSelectItems()}
                        value={playingOnFilter()}
                        onValueChange={(val) => {
                          if (typeof val === 'string') setPlayingOnFilter(val);
                        }}
                      >
                        <GlassSelectTrigger
                          variant="chip"
                          size="sm"
                          aria-label="Filter by where you play"
                          active={playingOnFilter() !== 'all'}
                        >
                          <GlassSelectValue />
                        </GlassSelectTrigger>
                        <GlassSelectContent class="min-w-[200px]">
                          <GlassSelectItem value="all" label="Playing On: All">
                            <span>All Sources</span>
                          </GlassSelectItem>
                          <For each={playingOnSources()}>
                            {(source) => (
                              <GlassSelectItem
                                value={source}
                                label={`${source} (${playingOnCounts()[source] ?? 0})`}
                                showIndicator={false}
                              >
                                <span class="inline-flex items-center gap-2">
                                  <GlassStatusDot
                                    size="xs"
                                    color={
                                      PLAYING_ON_CATEGORY_COLORS[
                                        getPlayingOnCategory(source)
                                      ]
                                    }
                                  />
                                  <span>{source}</span>
                                </span>
                                <span class="ml-auto inline-flex items-center gap-2">
                                  <span class="tabular font-mono text-xs text-[var(--ink-muted)]">
                                    {playingOnCounts()[source] ?? 0}
                                  </span>
                                  <GlassSelectIndicator />
                                </span>
                              </GlassSelectItem>
                            )}
                          </For>
                        </GlassSelectContent>
                      </GlassSelect>
                    </Show>
                  </div>

                  <div class="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-end sm:border-l sm:border-[var(--ui-divider)] sm:pl-2.5">
                    <span class="tabular font-mono text-[13px] text-[var(--ink-muted)] sm:hidden">
                      {formatCount(filteredGames().length)}{' '}
                      {filteredGames().length === 1 ? 'title' : 'titles'}
                    </span>

                    <GlassSegmentedTabs
                      mode="toggle"
                      layout="inline"
                      size="sm"
                      ariaLabel="Row density"
                      options={DENSITY_OPTIONS}
                      value={density()}
                      onChange={setDensity}
                      class="hidden sm:inline-flex"
                    />

                    <GlassSelect
                      items={SORT_OPTIONS}
                      value={sortBy()}
                      onValueChange={(val) => {
                        if (typeof val === 'string') setSortBy(val as SortKey);
                      }}
                    >
                      <GlassSelectTrigger
                        variant="control"
                        size="sm"
                        aria-label="Sort games"
                      >
                        <ArrowDownUp
                          strokeWidth={1.6}
                          aria-hidden="true"
                          class="size-4 shrink-0 text-[var(--ink-muted)]"
                        />
                        <GlassSelectValue />
                      </GlassSelectTrigger>
                      <GlassSelectContent align="end" class="min-w-[184px]">
                        <For each={SORT_OPTIONS}>
                          {(opt) => (
                            <GlassSelectItem
                              value={opt.value}
                              label={opt.label}
                            >
                              <span>{opt.label}</span>
                            </GlassSelectItem>
                          )}
                        </For>
                      </GlassSelectContent>
                    </GlassSelect>
                  </div>
                </div>

                {/* Library Table */}
                <section aria-label="Game library" class="overflow-x-auto">
                  <Show
                    when={filteredGames().length > 0}
                    fallback={
                      <GlassEmptyState
                        class="py-16"
                        title="No matching titles"
                        description="Nothing in your library matches the current search or filter combination."
                        action={
                          <Show when={hasActiveFilters()}>
                            <GlassButton
                              variant="secondary"
                              onClick={resetFilters}
                            >
                              Reset Filters
                            </GlassButton>
                          </Show>
                        }
                      />
                    }
                  >
                    {/* Table column header (container-width responsive) */}
                    <div class="app-table-head app-table-grid items-center px-5 py-2.5 text-xs font-medium uppercase">
                      <span />
                      <span>Title</span>
                      <span class="app-table-col-playing-on">Playing On</span>
                      <span class="app-table-col-platforms">Platforms</span>
                      <span class="app-table-col-hours text-right">Hours</span>
                      <span class="app-table-col-released whitespace-nowrap pr-2 text-right">
                        Released
                      </span>
                      <span>Status</span>
                      <span class="app-table-col-updated text-right">
                        Updated
                      </span>
                    </div>

                    {/* Unified single responsive row per game */}
                    <div role="list" class="app-table-list divide-y">
                      <For each={visibleGameIds()}>
                        {(id) => (
                          <Show when={gamesById().get(id)}>
                            {(game) => (
                              <div
                                role="listitem"
                                data-selected={
                                  activeGameId() === game().id
                                    ? 'true'
                                    : 'false'
                                }
                                class={[
                                  'app-table-row app-table-grid group cursor-pointer items-center px-3.5 transition-colors md:px-5',
                                  density() === 'compact' ? 'py-2.5' : 'py-3.5',
                                ]}
                                onClick={() => selectGame(game().id)}
                              >
                                <SpectralMark status={game().status} />

                                <div class="min-w-0">
                                  <div class="flex min-w-0 items-baseline gap-2.5">
                                    <button
                                      type="button"
                                      dir="auto"
                                      title={game().title}
                                      class="min-w-0 truncate text-left text-[15.5px] font-medium text-[var(--ink-bone)] hover:underline"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        selectGame(game().id);
                                      }}
                                    >
                                      {game().title}
                                    </button>
                                    <Show
                                      when={
                                        density() === 'compact' &&
                                        game().shelves.length > 0
                                      }
                                    >
                                      <GlassBadge
                                        variant="pill"
                                        title={game().shelves[0]}
                                        class="hidden max-w-[160px] shrink-0 truncate 2xl:inline-flex"
                                      >
                                        {game().shelves[0]}
                                      </GlassBadge>
                                    </Show>
                                  </div>

                                  {/* Compact inline metadata line when table collapses */}
                                  <div class="app-table-mobile-meta mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[12.5px] text-[var(--ink-muted)]">
                                    <span
                                      class="truncate text-[var(--ink-secondary)]"
                                      dir="auto"
                                    >
                                      {game().playingOn || 'Unassigned'}
                                    </span>
                                    <Show when={game().platforms.length > 0}>
                                      <span class="truncate text-[var(--ink-muted)]">
                                        ·{' '}
                                        {game()
                                          .platforms.slice(0, 2)
                                          .map(formatPlatformShort)
                                          .join(', ')}
                                        {game().platforms.length > 2
                                          ? ` +${game().platforms.length - 2}`
                                          : ''}
                                      </span>
                                    </Show>
                                    <Show when={game().playtimeHours !== null}>
                                      <span class="tabular text-[var(--ink-secondary)]">
                                        {formatPlaytime(game().playtimeHours)}
                                      </span>
                                    </Show>
                                    <Show when={game().releaseDate}>
                                      <span class="tabular text-[var(--ink-secondary)]">
                                        {formatReleaseDate(
                                          game().releaseDate,
                                          'month-year',
                                        )}
                                      </span>
                                    </Show>
                                  </div>

                                  {/* Desktop roomy notes preview */}
                                  <Show
                                    when={
                                      density() === 'comfortable' &&
                                      game().notes.trim().length > 0
                                    }
                                  >
                                    <p
                                      dir="auto"
                                      class="app-table-notes mt-1 truncate text-sm text-[var(--ink-muted)]"
                                    >
                                      {game().notes}
                                    </p>
                                  </Show>
                                </div>

                                {/* Playing On column */}
                                <span
                                  class="app-table-col-playing-on items-center gap-1.5 truncate text-sm text-[var(--ink-bone)]"
                                  title={game().playingOn || 'Unassigned'}
                                >
                                  <Show
                                    when={game().playingOn}
                                    fallback={
                                      <span class="text-[var(--ink-muted)]">
                                        —
                                      </span>
                                    }
                                  >
                                    <GlassStatusDot
                                      size="xs"
                                      color={
                                        PLAYING_ON_CATEGORY_COLORS[
                                          getPlayingOnCategory(game().playingOn)
                                        ]
                                      }
                                    />
                                    <span class="truncate" dir="auto">
                                      {game().playingOn}
                                    </span>
                                  </Show>
                                </span>

                                {/* Available Platforms column (multi-platform compact badges) */}
                                <div
                                  class="app-table-col-platforms min-w-0 items-center gap-1 overflow-hidden"
                                  title={
                                    game().platforms.length > 0
                                      ? game().platforms.join(', ')
                                      : 'No platforms listed'
                                  }
                                >
                                  <Show
                                    when={game().platforms.length > 0}
                                    fallback={
                                      <span class="text-sm text-[var(--ink-muted)]">
                                        —
                                      </span>
                                    }
                                  >
                                    <For each={game().platforms.slice(0, 2)}>
                                      {(platform) => (
                                        <GlassBadge
                                          variant="pill"
                                          class="min-w-0 max-w-full px-1.5 py-0.5 font-mono text-[11px]"
                                        >
                                          <span class="truncate">
                                            {formatPlatformShort(platform)}
                                          </span>
                                        </GlassBadge>
                                      )}
                                    </For>
                                    <Show when={game().platforms.length > 2}>
                                      <span class="tabular shrink-0 font-mono text-[11px] text-[var(--ink-muted)]">
                                        +{game().platforms.length - 2}
                                      </span>
                                    </Show>
                                  </Show>
                                </div>

                                <span class="app-table-col-hours tabular text-right font-mono text-sm text-[var(--ink-secondary)]">
                                  {formatPlaytime(game().playtimeHours)}
                                </span>

                                <span
                                  class="app-table-col-released tabular whitespace-nowrap pr-2 text-right font-mono text-[13px] text-[var(--ink-secondary)]"
                                  title={
                                    game().releaseDate
                                      ? formatReleaseDate(
                                          game().releaseDate,
                                          'full',
                                        )
                                      : undefined
                                  }
                                >
                                  {formatReleaseDate(
                                    game().releaseDate,
                                    'month-year',
                                  ) || '—'}
                                </span>

                                <StatusSelect
                                  value={game().status}
                                  onChange={(next) =>
                                    handleStatusChange(game(), next)
                                  }
                                  ariaLabel={`Status for ${game().title}`}
                                />

                                <span class="app-table-col-updated tabular text-right font-mono text-[13px] text-[var(--ink-muted)]">
                                  {formatShortDate(game().updatedAt)}
                                </span>
                              </div>
                            )}
                          </Show>
                        )}
                      </For>
                    </div>

                    <Show when={filteredGames().length > visibleGames().length}>
                      <div class="app-table-load-more flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                        <span class="tabular font-mono text-xs text-[var(--ink-muted)]">
                          Showing {formatCount(visibleGames().length)} of{' '}
                          {formatCount(filteredGames().length)} titles
                        </span>
                        <div class="flex items-center gap-2">
                          <GlassButton
                            variant="control"
                            size="sm"
                            onClick={() =>
                              setVisibleLimit((n) => n + PAGE_SIZE)
                            }
                          >
                            Show{' '}
                            {Math.min(
                              PAGE_SIZE,
                              filteredGames().length - visibleGames().length,
                            )}{' '}
                            more
                          </GlassButton>
                          <GlassButton
                            variant="control"
                            size="sm"
                            onClick={() =>
                              setVisibleLimit(filteredGames().length)
                            }
                          >
                            Show all ({formatCount(filteredGames().length)})
                          </GlassButton>
                        </div>
                      </div>
                    </Show>
                  </Show>
                </section>
              </Show>
            </div>
          </main>
        </ResizablePanel>

        {/* Desktop Right Inspector Pane */}
        <Show when={isDesktop() && selectedGame()}>
          {(game) => (
            <>
              <ResizableHandle
                tabindex={0}
                aria-label="Resize game details inspector"
                class="workspace-resize-handle"
              >
                <span aria-hidden="true" class="workspace-resize-grip" />
              </ResizableHandle>
              <ResizablePanel
                id="inspector"
                defaultSize="400px"
                minSize="310px"
                maxSize="600px"
                class="app-inspector-pane relative h-full min-w-0 overflow-hidden"
              >
                <aside aria-label="Game details inspector" class="h-full">
                  <GameInspector
                    game={game()}
                    allShelves={state.shelves}
                    activeTab={inspectorTab()}
                    onTabChange={setInspectorTab}
                    onUpdate={(patch) => {
                      setSelectedId(game().id, { replace: true });
                      actions.updateGame(game().id, patch);
                    }}
                    onTogglePlatform={(platform) => {
                      setSelectedId(game().id, { replace: true });
                      actions.toggleGamePlatform(game().id, platform);
                    }}
                    onToggleShelf={(shelf) => {
                      setSelectedId(game().id, { replace: true });
                      actions.toggleGameShelf(game().id, shelf);
                    }}
                    onAddShelf={(name) => actions.addShelf(name)}
                    onDelete={() => handleDeleteGame(game().id)}
                    onClose={closeInspector}
                  />
                </aside>
              </ResizablePanel>
            </>
          )}
        </Show>
      </Resizable>

      {/* Mobile navigation drawer (slides from left on left-to-right swipe or menu tap) */}
      <GlassDrawer
        side="left"
        open={mobileRailOpen()}
        onOpenChange={setMobileRailOpen}
        title="Library Navigation"
        contentClass="app-drawer-rail"
      >
        <NavigationRail
          filter={railFilter()}
          onSelectFilter={handleSelectRailFilter}
          hardwareTab={railHardwareTab()}
          onSelectHardwareTab={setRailHardwareTab}
          totalCount={state.games.length}
          statusCounts={statusCounts()}
          platformCategories={platformCategories()}
          platformCategoryCounts={platformCategoryCounts()}
          playingOnSources={playingOnSources()}
          playingOnCounts={playingOnCounts()}
          shelves={state.shelves}
          shelfCounts={shelfCounts()}
          onAddShelf={(name) => actions.addShelf(name)}
          onRemoveShelf={(name) => actions.removeShelf(name)}
          onAfterSelect={() => setMobileRailOpen(false)}
          onOpenConflicts={() => {
            setMobileRailOpen(false);
            setConflictModalOpen(true);
          }}
        />
      </GlassDrawer>

      {/* Mobile Inspector Drawer */}
      <Show when={!isDesktop()}>
        <GlassDrawer
          side="bottom"
          open={Boolean(selectedGame())}
          onOpenChange={(open) => {
            if (!open) closeInspector();
          }}
          title="Game details"
        >
          <Show when={selectedGame()}>
            {(game) => (
              <GameInspector
                game={game()}
                allShelves={state.shelves}
                activeTab={inspectorTab()}
                onTabChange={setInspectorTab}
                onUpdate={(patch) => actions.updateGame(game().id, patch)}
                onTogglePlatform={(platform) =>
                  actions.toggleGamePlatform(game().id, platform)
                }
                onToggleShelf={(shelf) =>
                  actions.toggleGameShelf(game().id, shelf)
                }
                onAddShelf={(name) => actions.addShelf(name)}
                onDelete={() => handleDeleteGame(game().id)}
                onClose={closeInspector}
              />
            )}
          </Show>
        </GlassDrawer>
      </Show>

      {/* Sync Conflict Resolver Modal */}
      <ConflictResolverModal
        open={conflictModalOpen()}
        onClose={() => setConflictModalOpen(false)}
      />

      {/* Toast Notifications */}
      <GlassToastRegion toaster={toaster} />
    </div>
  );
}
