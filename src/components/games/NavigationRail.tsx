import LibraryBig from '@lucide/solid/icons/library-big';
import Plus from '@lucide/solid/icons/plus';
import Tag from '@lucide/solid/icons/tag';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { PlatformBrandIcon, PlayingOnBrandIcon } from '../brand-icons';
import { StatusIcon } from '../icons';
import {
  GlassBadge,
  GlassButton,
  GlassChip,
  GlassInput,
  GlassSectionLabel,
  GlassSegmentedTabs,
  GlassSurface,
  type SegmentedTabOption,
} from '../ui';
import { SyncStatusControl } from './SyncStatusControl';
import type { RailFilter, RailHardwareTab } from './navigation-url';
import {
  FIELD_LIMITS,
  formatCount,
  getPlayingOnCategory,
  PLATFORM_CATEGORY_COLORS,
  PLAYING_ON_CATEGORY_COLORS,
  STATUS_META,
  STATUS_ORDER,
  type GameStatus,
  type PlatformCategory,
} from './types';

export type { RailFilter, RailHardwareTab };

const HARDWARE_TABS: readonly SegmentedTabOption<RailHardwareTab>[] = [
  { value: 'platforms', label: 'Platforms' },
  { value: 'playingOn', label: 'Playing On' },
];

export function NavigationRail(props: {
  filter: RailFilter;
  onSelectFilter: (next: RailFilter) => void;
  hardwareTab?: RailHardwareTab;
  onSelectHardwareTab?: (next: RailHardwareTab) => void;
  totalCount: number;
  statusCounts: Record<GameStatus, number>;
  platformCategories: (PlatformCategory | 'Other')[];
  platformCategoryCounts: Record<string, number>;
  playingOnSources: string[];
  playingOnCounts: Record<string, number>;
  shelves: string[];
  shelfCounts: Record<string, number>;
  onAddShelf: (name: string) => void;
  onRemoveShelf: (name: string) => void;
  onAfterSelect?: () => void;
  onOpenConflicts?: () => void;
}) {
  const [localHardwareTab, setLocalHardwareTab] =
    createSignal<RailHardwareTab>('platforms');
  const [addingShelf, setAddingShelf] = createSignal(false);
  const [shelfDraft, setShelfDraft] = createSignal('');

  const selectHardwareTab = (next: RailHardwareTab) => {
    if (props.onSelectHardwareTab) {
      props.onSelectHardwareTab(next);
    } else {
      setLocalHardwareTab(next);
    }
  };

  const activeHardwareTab = createMemo<RailHardwareTab>(
    () => props.hardwareTab ?? localHardwareTab(),
  );

  const commitShelf = () => {
    const clean = shelfDraft().trim();
    if (clean) {
      props.onAddShelf(clean);
      setShelfDraft('');
      setAddingShelf(false);
    }
  };

  return (
    <div class="app-rail-shell flex h-full flex-col py-4 text-[var(--ink-bone)]">
      <div class="rail-header">
        <button
          type="button"
          class="rail-brand"
          onClick={() => {
            props.onSelectFilter({ kind: 'all' });
            props.onAfterSelect?.();
          }}
        >
          <span class="rail-brand-badge" aria-hidden="true">
            <LibraryBig strokeWidth={1.8} class="size-[18px] shrink-0" />
          </span>
          <span>PlayerLog</span>
        </button>
        <GlassBadge variant="count" class="h-6 px-2.5 text-[13px] text-[var(--ink-muted)]">
          {formatCount(props.totalCount)}
        </GlassBadge>
      </div>

      {/* Scrollable navigation ledger */}
      <nav class="rail-nav space-y-4" aria-label="Library navigation">
        {/* Circular medallion status stack */}
        <ul class="space-y-1.5">
          <li>
            <button
              type="button"
              data-active={props.filter.kind === 'all' ? 'true' : 'false'}
              style={{ '--row-tint': 'var(--lg-accent-ink)' }}
              class="rail-medallion-row"
              onClick={() => {
                props.onSelectFilter({ kind: 'all' });
                props.onAfterSelect?.();
              }}
            >
              <span class="rail-medallion" aria-hidden="true">
                <StatusIcon status="all" class="size-4 shrink-0" />
              </span>
              <span class="flex-1 truncate text-left">All Games</span>
              <span class="tabular pr-1.5 font-mono text-[13px] text-[var(--ink-muted)]">
                {formatCount(props.totalCount)}
              </span>
            </button>
          </li>

          <For each={STATUS_ORDER}>
            {(status) => (
              <li>
                <button
                  type="button"
                  data-active={
                    props.filter.kind === 'status' &&
                    props.filter.status === status
                      ? 'true'
                      : 'false'
                  }
                  style={{ '--row-tint': STATUS_META[status].color }}
                  class="rail-medallion-row"
                  onClick={() => {
                    props.onSelectFilter({ kind: 'status', status });
                    props.onAfterSelect?.();
                  }}
                >
                  <span class="rail-medallion" aria-hidden="true">
                    <StatusIcon status={status} class="size-4 shrink-0" />
                  </span>
                  <span class="flex-1 truncate text-left">
                    {STATUS_META[status].label}
                  </span>
                  <span
                    class={[
                      'tabular pr-1.5 font-mono text-[13px] text-[var(--ink-muted)]',
                      { 'rail-count-zero': props.statusCounts[status] === 0 },
                    ]}
                    style={{
                      color:
                        status === 'playing' && props.statusCounts[status] > 0
                          ? 'var(--emit-playing)'
                          : undefined,
                    }}
                  >
                    {formatCount(props.statusCounts[status])}
                  </span>
                </button>
              </li>
            )}
          </For>
        </ul>

        {/* Tabbed Platforms / Playing On glass island */}
        <Show
          when={
            props.platformCategories.length > 0 ||
            props.playingOnSources.length > 0
          }
        >
          <GlassSurface variant="island" class="p-[7px]">
            <GlassSegmentedTabs
              mode="tabs"
              layout="grid"
              size="md"
              ariaLabel="Filter by platforms or playing on"
              options={HARDWARE_TABS}
              value={activeHardwareTab()}
              onChange={selectHardwareTab}
            />

            <div class="mt-2.5">
              <Show
                when={activeHardwareTab() === 'platforms'}
                fallback={
                  <Show
                    when={props.playingOnSources.length > 0}
                    fallback={
                      <p class="px-2 py-2.5 text-center text-[13px] leading-snug text-[var(--ink-muted)]">
                        No sources assigned yet. Set{' '}
                        <span class="text-[var(--ink-secondary)]">
                          Playing On
                        </span>{' '}
                        in a game&apos;s details to filter here.
                      </p>
                    }
                  >
                    <ul class="space-y-0.5">
                      <For each={props.playingOnSources}>
                        {(source) => (
                          <li>
                            <button
                              type="button"
                              data-active={
                                props.filter.kind === 'playingOn' &&
                                props.filter.playingOn === source
                                  ? 'true'
                                  : 'false'
                              }
                              style={{
                                '--row-tint':
                                  PLAYING_ON_CATEGORY_COLORS[
                                    getPlayingOnCategory(source)
                                  ],
                              }}
                              class="rail-hardware-row"
                              onClick={() => {
                                props.onSelectFilter({
                                  kind: 'playingOn',
                                  playingOn: source,
                                });
                                props.onAfterSelect?.();
                              }}
                            >
                              <span class="rail-hardware-icon">
                                <PlayingOnBrandIcon
                                  source={source}
                                  class="size-4 shrink-0"
                                />
                              </span>
                              <span
                                class="flex-1 truncate text-left"
                                title={source}
                              >
                                {source}
                              </span>
                              <span class="tabular font-mono text-[13px] text-[var(--ink-muted)]">
                                {formatCount(
                                  props.playingOnCounts[source] ?? 0,
                                )}
                              </span>
                            </button>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                }
              >
                <Show
                  when={props.platformCategories.length > 0}
                  fallback={
                    <p class="px-2 py-2.5 text-center text-[13px] leading-snug text-[var(--ink-muted)]">
                      No platforms listed yet.
                    </p>
                  }
                >
                  <ul class="space-y-0.5">
                    <For each={props.platformCategories}>
                      {(category) => (
                        <li>
                          <button
                            type="button"
                            data-active={
                              props.filter.kind === 'platformCategory' &&
                              props.filter.category === category
                                ? 'true'
                                : 'false'
                            }
                            style={{
                              '--row-tint': PLATFORM_CATEGORY_COLORS[category],
                            }}
                            class="rail-hardware-row"
                            onClick={() => {
                              props.onSelectFilter({
                                kind: 'platformCategory',
                                category,
                              });
                              props.onAfterSelect?.();
                            }}
                          >
                            <span class="rail-hardware-icon">
                              <PlatformBrandIcon
                                category={category}
                                class="size-[18px] shrink-0"
                              />
                            </span>
                            <span class="flex-1 truncate text-left">
                              {category}
                            </span>
                            <span class="tabular font-mono text-[13px] text-[var(--ink-muted)]">
                              {formatCount(
                                props.platformCategoryCounts[category] ?? 0,
                              )}
                            </span>
                          </button>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </Show>
            </div>
          </GlassSurface>
        </Show>

        {/* Custom Shelves as interactive glass chips */}
        <div>
          <GlassSectionLabel class="mb-2.5 px-1">Shelves</GlassSectionLabel>

          <div class="flex flex-wrap gap-2">
            <For each={props.shelves}>
              {(shelf, idx) => (
                <GlassChip
                  variant="tag"
                  size="md"
                  active={
                    props.filter.kind === 'shelf' &&
                    props.filter.shelf === shelf
                  }
                  tint={
                    idx() % 2 === 0
                      ? 'var(--emit-shelf-indigo)'
                      : 'var(--emit-shelf-orange)'
                  }
                  removeAriaLabel={`Remove shelf ${shelf}`}
                  onClick={() => {
                    props.onSelectFilter({ kind: 'shelf', shelf });
                    props.onAfterSelect?.();
                  }}
                  onRemove={() => {
                    if (
                      props.filter.kind === 'shelf' &&
                      props.filter.shelf === shelf
                    ) {
                      props.onSelectFilter({ kind: 'all' });
                    }
                    props.onRemoveShelf(shelf);
                  }}
                  class="px-[11px] py-1.5"
                >
                  <Tag
                    strokeWidth={1.8}
                    aria-hidden="true"
                    class="size-3.5 shrink-0"
                    style={{ color: 'var(--chip-tint)' }}
                  />
                  <span class="truncate" title={shelf}>
                    {shelf}
                  </span>
                  <span
                    class={[
                      'tabular font-mono text-xs opacity-65',
                      {
                        'rail-count-zero': (props.shelfCounts[shelf] ?? 0) === 0,
                      },
                    ]}
                  >
                    {formatCount(props.shelfCounts[shelf] ?? 0)}
                  </span>
                </GlassChip>
              )}
            </For>

            <GlassButton
              variant="dashed"
              size="sm"
              aria-label="Create custom shelf"
              onClick={() => setAddingShelf((v) => !v)}
            >
              <Plus
                strokeWidth={1.8}
                aria-hidden="true"
                class="size-3.5 shrink-0"
              />
              <span>New</span>
            </GlassButton>
          </div>

          <Show when={addingShelf()}>
            <form
              class="mt-2.5 flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                commitShelf();
              }}
            >
              <GlassInput
                size="md"
                aria-label="New shelf name"
                enterkeyhint="done"
                placeholder="Shelf name…"
                maxlength={FIELD_LIMITS.shelf}
                value={shelfDraft()}
                onValueChange={setShelfDraft}
                class="min-w-0 flex-1"
              />
              <GlassButton type="submit" variant="secondary" size="md">
                Add
              </GlassButton>
            </form>
          </Show>
        </div>
      </nav>

      <SyncStatusControl onOpenConflicts={props.onOpenConflicts} />
    </div>
  );
}
