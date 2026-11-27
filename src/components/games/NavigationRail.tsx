import LibraryBig from '@lucide/solid/icons/library-big';
import Plus from '@lucide/solid/icons/plus';
import Tag from '@lucide/solid/icons/tag';
import type { JSX } from '@solidjs/web';
import { cn } from 'cn';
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
import type { RailFilter, RailHardwareTab } from './navigation-url';
import { SyncStatusControl } from './SyncStatusControl';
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

const RAIL_MEDALLION_ROW_CLASS =
  'group flex w-full cursor-pointer items-center gap-[11px] rounded-(--ui-radius-pill) py-1.5 pr-2.5 pl-[7px] text-[15px] font-medium text-(--ink-secondary) transition-[background-color,color,transform] duration-[140ms] ease-(--ease-out) hover:bg-white/6 hover:text-white active:scale-[0.98] active:bg-white/9 data-[active=true]:bg-[linear-gradient(180deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0.08)_100%)] data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-[shadow:var(--lg-rim-lens)]';

const RAIL_MEDALLION_CLASS =
  'inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-white/6 text-[var(--row-tint,var(--ink-secondary))] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-[background-color,color,box-shadow] duration-[140ms] ease-(--ease-out) group-data-[active=true]:bg-[var(--row-tint,var(--lg-accent-ink))] group-data-[active=true]:text-[#0d1017] group-data-[active=true]:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_color-mix(in_srgb,var(--row-tint,var(--lg-accent-ink))_45%,transparent)]';

const RAIL_HARDWARE_ROW_CLASS =
  'group flex w-full cursor-pointer items-center gap-[11px] rounded-(--ui-radius-sm) px-[11px] py-2 text-[15px] font-medium text-(--ink-secondary) transition-[background-color,color,transform] duration-[140ms] ease-(--ease-out) hover:bg-(--ui-surface-subtle) hover:text-(--ink-bone) active:scale-[0.985] active:bg-white/9 data-[active=true]:bg-[linear-gradient(180deg,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.07)_100%)] data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-[shadow:var(--lg-rim-subtle)]';

function RailHardwareItem(props: {
  label: string;
  title?: string;
  count: number;
  active: boolean;
  tint: string;
  icon: JSX.Element;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        data-active={props.active ? 'true' : 'false'}
        style={{ '--row-tint': props.tint }}
        class={RAIL_HARDWARE_ROW_CLASS}
        onClick={() => props.onClick()}
      >
        <span class="inline-flex size-5 shrink-0 items-center justify-center text-[var(--row-tint,var(--ink-muted))] opacity-88 transition-opacity duration-[140ms] ease-(--ease-out) group-data-[active=true]:opacity-100">
          {props.icon}
        </span>
        <span class="flex-1 truncate text-left" title={props.title}>
          {props.label}
        </span>
        <span class="tabular font-mono text-[13px] text-(--ink-muted)">
          {formatCount(props.count)}
        </span>
      </button>
    </li>
  );
}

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

  const selectFilter = (next: RailFilter) => {
    props.onSelectFilter(next);
    props.onAfterSelect?.();
  };

  const commitShelf = () => {
    const clean = shelfDraft().trim();
    if (clean) {
      props.onAddShelf(clean);
      setShelfDraft('');
      setAddingShelf(false);
    }
  };

  return (
    <div class="app-rail-shell flex h-full flex-col py-4 text-(--ink-bone)">
      <div class="flex items-center justify-between gap-[9px] px-4 pb-3.5">
        <button
          type="button"
          class="inline-flex cursor-pointer items-center gap-[9px] text-left font-display text-[21px] leading-none font-semibold tracking-[-0.02em] text-(--ink-bone)"
          onClick={() => selectFilter({ kind: 'all' })}
        >
          <span
            class="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white/9 text-(--lg-accent-ink) shadow-[shadow:var(--lg-rim-subtle)]"
            aria-hidden="true"
          >
            <LibraryBig strokeWidth={1.8} class="size-[18px] shrink-0" />
          </span>
          <span>PlayerLog</span>
        </button>
        <GlassBadge
          variant="count"
          class="h-6 px-2.5 text-[13px] text-(--ink-muted)"
        >
          {formatCount(props.totalCount)}
        </GlassBadge>
      </div>

      {/* Scrollable navigation ledger */}
      <nav
        class="no-scrollbar flex-1 space-y-4 overflow-y-auto overscroll-contain px-[13px] pb-3.5"
        aria-label="Library navigation"
      >
        {/* Circular medallion status stack */}
        <ul class="space-y-1.5">
          <li>
            <button
              type="button"
              data-active={props.filter.kind === 'all' ? 'true' : 'false'}
              style={{ '--row-tint': 'var(--lg-accent-ink)' }}
              class={RAIL_MEDALLION_ROW_CLASS}
              onClick={() => selectFilter({ kind: 'all' })}
            >
              <span class={RAIL_MEDALLION_CLASS} aria-hidden="true">
                <StatusIcon status="all" class="size-4 shrink-0" />
              </span>
              <span class="flex-1 truncate text-left">All Games</span>
              <span class="tabular pr-1.5 font-mono text-[13px] text-(--ink-muted)">
                {formatCount(props.totalCount)}
              </span>
            </button>
          </li>

          <For each={STATUS_ORDER}>
            {(status) => {
              const count = () => props.statusCounts[status];
              return (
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
                    class={RAIL_MEDALLION_ROW_CLASS}
                    onClick={() => selectFilter({ kind: 'status', status })}
                  >
                    <span class={RAIL_MEDALLION_CLASS} aria-hidden="true">
                      <StatusIcon status={status} class="size-4 shrink-0" />
                    </span>
                    <span class="flex-1 truncate text-left">
                      {STATUS_META[status].label}
                    </span>
                    <span
                      class={cn(
                        'tabular pr-1.5 font-mono text-[13px] text-(--ink-muted)',
                        count() === 0 && 'opacity-[0.38]',
                        status === 'playing' &&
                          count() > 0 &&
                          'text-(--emit-playing)',
                      )}
                    >
                      {formatCount(count())}
                    </span>
                  </button>
                </li>
              );
            }}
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
                      <p class="px-2 py-2.5 text-center text-[13px] leading-snug text-(--ink-muted)">
                        No sources assigned yet. Set{' '}
                        <span class="text-(--ink-secondary)">Playing On</span>{' '}
                        in a game&apos;s details to filter here.
                      </p>
                    }
                  >
                    <ul class="space-y-0.5">
                      <For each={props.playingOnSources}>
                        {(source) => (
                          <RailHardwareItem
                            label={source}
                            title={source}
                            count={props.playingOnCounts[source] ?? 0}
                            active={
                              props.filter.kind === 'playingOn' &&
                              props.filter.playingOn === source
                            }
                            tint={
                              PLAYING_ON_CATEGORY_COLORS[
                                getPlayingOnCategory(source)
                              ]
                            }
                            icon={
                              <PlayingOnBrandIcon
                                source={source}
                                class="size-4 shrink-0"
                              />
                            }
                            onClick={() =>
                              selectFilter({
                                kind: 'playingOn',
                                playingOn: source,
                              })
                            }
                          />
                        )}
                      </For>
                    </ul>
                  </Show>
                }
              >
                <Show
                  when={props.platformCategories.length > 0}
                  fallback={
                    <p class="px-2 py-2.5 text-center text-[13px] leading-snug text-(--ink-muted)">
                      No platforms listed yet.
                    </p>
                  }
                >
                  <ul class="space-y-0.5">
                    <For each={props.platformCategories}>
                      {(category) => (
                        <RailHardwareItem
                          label={category}
                          count={props.platformCategoryCounts[category] ?? 0}
                          active={
                            props.filter.kind === 'platformCategory' &&
                            props.filter.category === category
                          }
                          tint={PLATFORM_CATEGORY_COLORS[category]}
                          icon={
                            <PlatformBrandIcon
                              category={category}
                              class="size-[18px] shrink-0"
                            />
                          }
                          onClick={() =>
                            selectFilter({
                              kind: 'platformCategory',
                              category,
                            })
                          }
                        />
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
              {(shelf, idx) => {
                const count = () => props.shelfCounts[shelf] ?? 0;
                return (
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
                    onClick={() => selectFilter({ kind: 'shelf', shelf })}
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
                      class={cn(
                        'tabular font-mono text-xs opacity-65',
                        count() === 0 && 'opacity-[0.38]',
                      )}
                    >
                      {formatCount(count())}
                    </span>
                  </GlassChip>
                );
              }}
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
