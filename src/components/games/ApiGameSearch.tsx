import Check from '@lucide/solid/icons/check';
import Search from '@lucide/solid/icons/search';
import X from '@lucide/solid/icons/x';
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { optimizeRawgCoverUrl } from '../../lib/covers';
import {
  createGameApiClient,
  GameApiError,
  type CatalogGameInput,
  type GameApiClient,
} from '../../lib/game-apis';
import {
  GlassButton,
  GlassInput,
  GlassSectionLabel,
  GlassSurface,
  glassSurfaceClass,
} from '../ui';

function formatSearchError(err: unknown): string {
  if (err instanceof GameApiError) {
    if (err.code === 'RATE_LIMITED') {
      return 'Too many searches right now — please wait a moment.';
    }
    if (err.code === 'NETWORK') {
      return 'Could not connect to search. Check your internet and try again.';
    }
    if (err.code === 'NOT_CONFIGURED') {
      return 'Game search is unavailable right now.';
    }
  }
  return 'Could not search right now. Please try again in a moment.';
}

export function ApiGameSearch(props: {
  active: boolean;
  isOnline?: boolean;
  selected: CatalogGameInput | null;
  onSelect: (item: CatalogGameInput | null) => void;
  gameApiClient?: GameApiClient;
  ariaLabel?: string;
  placeholder?: string;
  showLabelRow?: boolean;
}) {
  const [query, setQuery] = createSignal('');
  const [suggestions, setSuggestions] = createSignal<CatalogGameInput[]>([]);
  const [searching, setSearching] = createSignal(false);
  const [hasSearched, setHasSearched] = createSignal(false);
  const [searchError, setSearchError] = createSignal<string | null>(null);

  const apiClient = createMemo(
    () => props.gameApiClient ?? createGameApiClient(),
  );

  // Clear local search state whenever the host becomes inactive
  createEffect(
    () => props.active,
    (active) => {
      if (!active) {
        setQuery('');
        setSuggestions([]);
        setSearching(false);
        setHasSearched(false);
        setSearchError(null);
      }
    },
  );

  // Deduplicated search parameters so trailing whitespace or unrelated reactive
  // updates (e.g. background sync status ticks) don't re-fire identical API requests.
  const searchParams = createMemo(
    () => ({
      active: props.active,
      q: query().trim(),
      online: props.isOnline !== false,
      hasSelection: props.selected !== null,
      client: apiClient(),
      hasInjectedClient: Boolean(props.gameApiClient),
    }),
    {
      equals: (a, b) =>
        a.active === b.active &&
        a.q === b.q &&
        a.online === b.online &&
        a.hasSelection === b.hasSelection &&
        a.client === b.client &&
        a.hasInjectedClient === b.hasInjectedClient,
    },
  );

  // Live debounced API lookup — only returns real games from the configured API
  createEffect(
    () => searchParams(),
    ({ active, q, online, hasSelection, client, hasInjectedClient }) => {
      if (!active || hasSelection || q.length < 2 || !online) {
        setSuggestions([]);
        setSearching(false);
        setHasSearched(false);
        setSearchError(null);
        return;
      }
      if (import.meta.env.MODE === 'test' && !hasInjectedClient) {
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => {
        setSearching(true);
        setSearchError(null);
        void client
          .search(q, { pageSize: 6, signal: controller.signal })
          .then((res) => {
            if (controller.signal.aborted) return;
            const valid = res.items.filter(
              (item) =>
                Boolean(item.source?.provider) &&
                Boolean(item.source?.externalId),
            );
            setSuggestions(valid.slice(0, 6));
            setHasSearched(true);
            setSearching(false);
          })
          .catch((err) => {
            if (controller.signal.aborted) return;
            setSuggestions([]);
            setHasSearched(true);
            setSearching(false);
            setSearchError(formatSearchError(err));
          });
      }, hasInjectedClient ? 20 : 300);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    },
  );

  const pickGame = (item: CatalogGameInput) => {
    setQuery('');
    setSuggestions([]);
    setHasSearched(false);
    setSearchError(null);
    props.onSelect(item);
  };

  return (
    <div class="w-full min-w-0">
      <Show when={props.showLabelRow !== false}>
        <GlassSectionLabel
          class="mb-1.5"
          trailing={
            <Show when={props.isOnline === false || searching()}>
              <span class="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)]">
                <Search strokeWidth={1.6} aria-hidden="true" class="size-3" />
                <span>
                  {props.isOnline === false ? 'Offline' : 'Searching…'}
                </span>
              </span>
            </Show>
          }
        >
          Game
        </GlassSectionLabel>
      </Show>

      <Show
        when={props.selected}
        fallback={
          <div>
            <GlassInput
              size="lg"
              type="search"
              enterkeyhint="search"
              aria-label={props.ariaLabel ?? 'Search games'}
              placeholder={
                props.placeholder ??
                'Search for a game (e.g. Elden Ring, Hollow Knight)…'
              }
              value={query()}
              disabled={props.isOnline === false}
              onValueChange={setQuery}
            />

            <Show when={props.isOnline === false}>
              <p class="mt-1.5 text-xs font-medium text-[var(--emit-playing)]">
                Connect to the internet to search and add games.
              </p>
            </Show>

            <Show when={suggestions().length > 0}>
              <ul
                role="listbox"
                aria-label="Game search results"
                class={glassSurfaceClass(
                  'well',
                  'mt-2 max-h-56 space-y-0.5 overflow-y-auto overscroll-contain p-1.5',
                )}
              >
                <For each={suggestions()}>
                  {(item) => (
                    <li>
                      <button
                        type="button"
                        class="app-search-results-item flex w-full cursor-pointer items-center gap-2.5 px-2 py-2 text-left"
                        onClick={() => pickGame(item)}
                      >
                        <Show
                          when={item.coverPhoto}
                          fallback={
                            <div class="flex h-10 w-14 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-white/5 font-mono text-[10px] text-[var(--ink-muted)]">
                              NO ART
                            </div>
                          }
                        >
                          {(photo) => (
                            <img
                              src={optimizeRawgCoverUrl(photo(), 200)}
                              alt=""
                              loading="lazy"
                              class="h-10 w-14 shrink-0 rounded-[10px] border border-[var(--border-hairline)] object-cover"
                            />
                          )}
                        </Show>
                        <div class="min-w-0 flex-1">
                          <div class="truncate text-sm font-medium text-[var(--ink-bone)]">
                            {item.name}
                          </div>
                          <div class="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                            {item.releaseDate
                              ? item.releaseDate.slice(0, 4)
                              : 'TBA'}
                            {item.platform && item.platform.length > 0
                              ? ` · ${item.platform.slice(0, 3).join(', ')}`
                              : ''}
                          </div>
                        </div>
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>

            <Show
              when={
                !searching() &&
                hasSearched() &&
                suggestions().length === 0 &&
                !searchError() &&
                query().trim().length >= 2
              }
            >
              <GlassSurface
                variant="well"
                class="mt-2 px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]"
              >
                No games found for “{query().trim()}”. Try a different title or
                spelling.
              </GlassSurface>
            </Show>

            <Show when={searchError()}>
              {(err) => (
                <GlassSurface
                  variant="danger"
                  class="mt-2 px-3.5 py-2.5 text-xs leading-relaxed"
                >
                  {err()}
                </GlassSurface>
              )}
            </Show>

            <Show
              when={
                props.isOnline !== false &&
                query().trim().length > 0 &&
                query().trim().length < 2
              }
            >
              <p class="mt-1.5 text-xs text-[var(--ink-muted)]">
                Type at least 2 characters to search.
              </p>
            </Show>
          </div>
        }
      >
        {(picked) => (
          <GlassSurface
            variant="success"
            class="flex items-center gap-3 p-2.5"
          >
            <Show
              when={picked().coverPhoto}
              fallback={
                <div class="flex h-12 w-16 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-white/5 font-mono text-[10px] text-[var(--ink-muted)]">
                  NO ART
                </div>
              }
            >
              {(photo) => (
                <img
                  src={optimizeRawgCoverUrl(photo(), 200)}
                  alt=""
                  class="h-12 w-16 shrink-0 rounded-[10px] border border-[var(--border-hairline)] object-cover"
                />
              )}
            </Show>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <Check
                  strokeWidth={2}
                  aria-hidden="true"
                  class="size-3.5 shrink-0 text-[var(--emit-completed)]"
                />
                <span class="truncate text-sm font-semibold text-[var(--ink-bone)]">
                  {picked().name}
                </span>
              </div>
              <div class="mt-0.5 truncate font-mono text-[11px] text-[var(--ink-secondary)]">
                {picked().releaseDate ? picked().releaseDate!.slice(0, 4) : 'TBA'}
                {picked().platform && picked().platform.length > 0
                  ? ` · ${picked().platform.slice(0, 2).join(', ')}`
                  : ''}
              </div>
            </div>
            <GlassButton
              variant="icon"
              size="xs"
              aria-label="Clear selected game"
              onClick={() => props.onSelect(null)}
            >
              <X strokeWidth={1.7} aria-hidden="true" class="size-3.5" />
            </GlassButton>
          </GlassSurface>
        )}
      </Show>
    </div>
  );
}
