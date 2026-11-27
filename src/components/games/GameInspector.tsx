import Calendar from '@lucide/solid/icons/calendar';
import Clock from '@lucide/solid/icons/clock';
import Gamepad2 from '@lucide/solid/icons/gamepad-2';
import Image from '@lucide/solid/icons/image';
import Layers from '@lucide/solid/icons/layers';
import NotebookPen from '@lucide/solid/icons/notebook-pen';
import Plus from '@lucide/solid/icons/plus';
import Sparkles from '@lucide/solid/icons/sparkles';
import Tag from '@lucide/solid/icons/tag';
import Trash from '@lucide/solid/icons/trash';
import Upload from '@lucide/solid/icons/upload';
import X from '@lucide/solid/icons/x';
import { Field, FieldLabel } from '@ui-sdk/solid/field';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { createMemo, createSignal, For, Show } from 'solid-js';
import {
  clearLocalGameCover,
  compressCoverImage,
  createCoverId,
  isLocalCoverUrl,
  optimizeRawgCoverUrl,
  setLocalGameCover,
  useGameCoverSrc,
} from '../../lib/covers';
import { PlayingOnBrandIcon } from '../brand-icons';
import { StatusIcon } from '../icons';
import {
  GlassAlertDialog,
  GlassAlertDialogActions,
  GlassAlertDialogCancel,
  GlassAlertDialogConfirm,
  GlassAlertDialogContent,
  GlassAlertDialogDescription,
  GlassAlertDialogTitle,
  GlassAlertDialogTrigger,
  GlassBadge,
  GlassButton,
  glassButtonClass,
  GlassChip,
  GlassInput,
  GlassNumberStepper,
  GlassPropertyList,
  GlassPropertyRow,
  GlassSectionLabel,
  GlassSegmentedTabs,
  GlassTextarea,
  type SegmentedTabOption,
} from '../ui';
import { CompletedDatePicker } from './CompletedDatePicker';
import type { InspectorTab } from './navigation-url';
import { PlatformPicker } from './PlatformPicker';
import { PlayingOnSelect } from './PlayingOnSelect';
import { SpectralMark } from './SpectralMark';
import {
  FIELD_LIMITS,
  formatCount,
  getPlayingOnCategory,
  getTitleMonogram,
  PLAYING_ON_CATEGORY_COLORS,
  STATUS_META,
  STATUS_ORDER,
  type Game,
  type GameStatus,
} from './types';

export function GameInspector(props: {
  game: Game;
  allShelves: string[];
  activeTab?: InspectorTab;
  onTabChange?: (tab: InspectorTab) => void;
  onUpdate: (
    patch: Partial<
      Pick<
        Game,
        | 'status'
        | 'platforms'
        | 'playingOn'
        | 'playtimeHours'
        | 'completedAt'
        | 'notes'
        | 'coverUrl'
      >
    >,
  ) => void;
  onTogglePlatform: (platform: string) => void;
  onToggleShelf: (shelf: string) => void;
  onAddShelf: (name: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [showCoverInput, setShowCoverInput] = createSignal(() => {
    void props.game.id;
    return false;
  });
  const [coverBroken, setCoverBroken] = createSignal(() => {
    void props.game.id;
    void props.game.coverUrl;
    return false;
  });
  const [uploadingCover, setUploadingCover] = createSignal(false);
  const [coverFeedback, setCoverFeedback] = createSignal<string | null>(() => {
    void props.game.id;
    return null;
  });
  const [newShelf, setNewShelf] = createSignal('');
  const [showShelfInput, setShowShelfInput] = createSignal(false);
  const [localTab, setLocalTab] = createSignal<InspectorTab>('details');
  const activeTab = createMemo<InspectorTab>(
    () => props.activeTab ?? localTab(),
  );
  const selectTab = (next: InspectorTab) => {
    if (props.onTabChange) {
      props.onTabChange(next);
    } else {
      setLocalTab(next);
    }
  };

  const noteWordCount = createMemo(() => {
    const trimmed = props.game.notes.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  });

  const inspectorTabOptions = createMemo<readonly SegmentedTabOption<InspectorTab>[]>(
    () => [
      {
        value: 'details',
        label: 'Details',
        icon: (
          <Sparkles
            strokeWidth={1.75}
            aria-hidden="true"
            class="size-3.5 shrink-0"
          />
        ),
      },
      {
        value: 'notes',
        label: 'Notes',
        icon: (
          <NotebookPen
            strokeWidth={1.75}
            aria-hidden="true"
            class="size-3.5 shrink-0"
          />
        ),
        badge: (
          <Show when={noteWordCount() > 0}>
            <GlassBadge
              variant={activeTab() === 'notes' ? 'on-active' : 'subtle'}
              class="tabular px-1.5 py-0.5 font-mono text-[10px]"
            >
              {noteWordCount()}
            </GlassBadge>
          </Show>
        ),
      },
    ],
  );

  const cover = useGameCoverSrc(
    () => props.game.id,
    () => props.game.coverUrl,
  );
  const resolvedCoverSrc = cover.src;
  const hasCustomLocalCover = createMemo(
    () => cover.hasLocalOverride() || isLocalCoverUrl(props.game.coverUrl),
  );
  const hasAnyCover = createMemo(
    () => hasCustomLocalCover() || Boolean(props.game.coverUrl.trim()),
  );

  let coverFileInputRef: HTMLInputElement | undefined;

  const handleCoverFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadingCover(true);
    setCoverFeedback(null);
    try {
      const encoded = await compressCoverImage(file);
      const id = createCoverId();
      await setLocalGameCover(props.game.id, {
        id,
        dataUrl: encoded.dataUrl,
        mimeType: encoded.mimeType,
        format: encoded.format,
        bytes: encoded.bytes,
        width: encoded.width,
        height: encoded.height,
        updatedAt: Date.now(),
      });
      setCoverBroken(false);
      setCoverFeedback('Custom cover saved on this device.');
    } catch {
      setCoverFeedback('Could not save that image. Try a different file.');
    } finally {
      setUploadingCover(false);
      if (coverFileInputRef) coverFileInputRef.value = '';
    }
  };

  return (
    <div class="app-inspector-shell flex h-full flex-col text-[var(--ink-bone)]">
      {/* Full-bleed cover hero with overlaid title & status */}
      <div class="app-inspector-hero relative shrink-0">
        {/* Status spectral top rule */}
        <span
          aria-hidden="true"
          class="block w-full"
          style={
            props.game.status === 'playing'
              ? {
                  height: '4px',
                  background:
                    'linear-gradient(to bottom, var(--emit-playing) 0 1.25px, transparent 1.25px 2.75px, var(--emit-playing) 2.75px 4px)',
                }
              : {
                  height: '2px',
                  'background-color': STATUS_META[props.game.status].color,
                }
          }
        />

        <div class="relative h-52 w-full overflow-hidden">
          <Show
            when={resolvedCoverSrc() && !coverBroken()}
            fallback={
              <div
                aria-hidden="true"
                class="inspector-cover-fallback absolute inset-0 flex items-center justify-end px-6 pb-10"
                data-tone={String((props.game.title.charCodeAt(0) || 0) % 4)}
              >
                <span class="active-cover-monogram font-display text-[84px] leading-none font-bold tracking-[0.04em] uppercase select-none">
                  {getTitleMonogram(props.game.title)}
                </span>
              </div>
            }
          >
            <img
              src={resolvedCoverSrc()}
              alt={`${props.game.title} cover art`}
              class="h-full w-full object-cover"
              onError={() => setCoverBroken(true)}
            />
          </Show>

          {/* Calibrated darkroom scrim ensuring high contrast over any artwork */}
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, rgba(16, 17, 19, 0.96) 0%, rgba(16, 17, 19, 0.82) 44%, rgba(16, 17, 19, 0.24) 78%, rgba(16, 17, 19, 0.52) 100%)',
            }}
          />

          {/* Top overlay actions: Set/Edit cover + Close */}
          <div class="absolute top-3 right-3 left-4 z-10 flex items-center justify-between gap-2">
            <GlassButton
              variant="frosted"
              size="sm"
              class="px-2.5"
              onClick={() => setShowCoverInput((v) => !v)}
            >
              <Image strokeWidth={1.6} aria-hidden="true" class="size-3.5 shrink-0" />
              <span>
                {hasAnyCover() ? 'Edit Cover' : 'Add Cover'}
              </span>
            </GlassButton>

            <GlassButton
              variant="frosted"
              size="sm"
              iconOnly
              aria-label="Close inspector"
              onClick={() => props.onClose()}
            >
              <X strokeWidth={1.6} aria-hidden="true" class="size-4 shrink-0" />
            </GlassButton>
          </div>

          {/* Overlaid game title + status & playing-on readout */}
          <div class="absolute right-5 bottom-3.5 left-5 z-10 min-w-0">
            <h2
              dir="auto"
              class="font-display text-[26px] leading-[1.08] font-semibold tracking-[-0.02em] text-[var(--ink-bone)]"
            >
              {props.game.title}
            </h2>

            <div class="mt-1.5 flex items-center gap-2 font-mono text-[13px] text-[var(--ink-secondary)]">
              <SpectralMark status={props.game.status} compact />
              <span style={{ color: STATUS_META[props.game.status].color }}>
                {STATUS_META[props.game.status].label}
              </span>
              <Show when={props.game.playingOn}>
                <span class="opacity-50" aria-hidden="true">
                  /
                </span>
                <span class="truncate text-[var(--ink-bone)]">
                  {props.game.playingOn}
                </span>
              </Show>
              <Show when={props.game.platforms.length > 0}>
                <span class="opacity-50" aria-hidden="true">
                  ·
                </span>
                <span class="shrink-0 text-xs text-[var(--ink-muted)]">
                  {props.game.platforms.length}{' '}
                  {props.game.platforms.length === 1 ? 'platform' : 'platforms'}
                </span>
              </Show>
            </div>
          </div>
        </div>

        {/* Collapsible inline cover upload + URL bar */}
        <Show when={showCoverInput()}>
          <div class="app-collapse-enter">
            <div class="app-collapse-enter-inner">
              <div class="space-y-2.5 border-t border-[var(--border-hairline)] bg-[var(--lg-capsule-bg)] px-5 py-3">
                <GlassSectionLabel
                  trailing={
                    <div class="flex items-center gap-1.5">
                      <Show when={hasAnyCover()}>
                        <GlassButton
                          variant="ghost"
                          size="xs"
                          class="text-[var(--emit-dropped)]"
                          onClick={() => {
                            setCoverBroken(false);
                            setCoverFeedback(null);
                            if (cover.hasLocalOverride()) {
                              void clearLocalGameCover(props.game.id);
                              if (isLocalCoverUrl(props.game.coverUrl)) {
                                props.onUpdate({ coverUrl: '' });
                              }
                            } else {
                              props.onUpdate({ coverUrl: '' });
                            }
                          }}
                        >
                          {cover.hasLocalOverride() ? 'Reset Local' : 'Clear'}
                        </GlassButton>
                      </Show>
                      <GlassButton
                        variant="ghost"
                        size="xs"
                        onClick={() => setShowCoverInput(false)}
                      >
                        Done
                      </GlassButton>
                    </div>
                  }
                >
                  Cover Art
                </GlassSectionLabel>

                <div class="flex flex-wrap items-center gap-2">
                  <input
                    ref={(el) => {
                      coverFileInputRef = el;
                    }}
                    type="file"
                    accept="image/*"
                    aria-label="Upload custom cover image"
                    class="sr-only"
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      void handleCoverFile(file);
                    }}
                  />
                  <GlassButton
                    variant="accent"
                    size="sm"
                    disabled={uploadingCover()}
                    onClick={() => coverFileInputRef?.click()}
                  >
                    <Upload strokeWidth={1.7} aria-hidden="true" class="size-3.5 shrink-0" />
                    <span>
                      {uploadingCover() ? 'Saving…' : 'Upload Image'}
                    </span>
                  </GlassButton>
                  <Show when={hasCustomLocalCover()}>
                    <span class="text-xs font-medium text-[var(--emit-completed)]">
                      Custom cover saved (this device)
                    </span>
                  </Show>
                </div>

                <Show when={coverFeedback()}>
                  {(msg) => (
                    <p class="text-xs text-[var(--ink-secondary)]">{msg()}</p>
                  )}
                </Show>

                <Field name="inspector-cover">
                  <FieldLabel class="sr-only">Cover Image Link</FieldLabel>
                  <GlassInput
                    size="md"
                    type="url"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck={false}
                    enterkeyhint="done"
                    placeholder="Or paste an image link…"
                    value={
                      isLocalCoverUrl(props.game.coverUrl)
                        ? ''
                        : props.game.coverUrl
                    }
                    onValueChange={(val) => {
                      setCoverBroken(false);
                      setCoverFeedback(null);
                      if (cover.hasLocalOverride()) {
                        void clearLocalGameCover(props.game.id);
                      }
                      props.onUpdate({ coverUrl: optimizeRawgCoverUrl(val) });
                    }}
                    class="font-mono text-sm"
                  />
                </Field>
              </div>
            </div>
          </div>
        </Show>
      </div>

      {/* Scrollable inspector body */}
      <div class="inspector-body-container flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
        {/* 5-way Segmented Status Switcher */}
        <div>
          <GlassSectionLabel class="mb-2">Status</GlassSectionLabel>
          <SegmentedControl
            aria-label="Game status"
            value={props.game.status}
            onValueChange={(next) => {
              if (typeof next === 'string' && next in STATUS_META) {
                props.onUpdate({ status: next as GameStatus });
              }
            }}
            class="status-segment-control"
            style={{
              '--seg-accent': STATUS_META[props.game.status].color,
            }}
          >
            <SegmentedControlIndicator />
            <For each={STATUS_ORDER}>
              {(status) => (
                <SegmentedControlItem
                  value={status}
                  class="status-segment-item"
                  style={{
                    '--st-color': STATUS_META[status].color,
                  }}
                >
                  <StatusIcon status={status} class="status-segment-icon" />
                  <span class="status-segment-label">
                    {STATUS_META[status].shortLabel}
                  </span>
                </SegmentedControlItem>
              )}
            </For>
          </SegmentedControl>
        </div>

        {/* Recessed Details | Notes segmented switcher */}
        <GlassSegmentedTabs
          mode="tabs"
          layout="grid"
          size="md"
          ariaLabel="Inspector sections"
          options={inspectorTabOptions()}
          value={activeTab()}
          onChange={selectTab}
        />

        <Show
          when={activeTab() === 'details'}
          fallback={
            /* Dedicated full-height Play Notes journal canvas */
            <div class="inspector-notes-journal">
              <div class="border-b border-white/[0.06] px-4 py-2.5">
                <GlassSectionLabel
                  icon={
                    <NotebookPen
                      strokeWidth={1.7}
                      aria-hidden="true"
                      class="size-3.5 shrink-0"
                    />
                  }
                  trailing={
                    <span class="tabular font-mono text-[11px] text-[var(--ink-muted)]">
                      {noteWordCount() > 0
                        ? `${noteWordCount()} ${noteWordCount() === 1 ? 'word' : 'words'}`
                        : 'No notes yet'}
                    </span>
                  }
                >
                  Session Log &amp; Notes
                </GlassSectionLabel>
              </div>

              <Field name="inspector-notes" class="block">
                <FieldLabel class="sr-only">Play Notes</FieldLabel>
                <GlassTextarea
                  bare
                  autoResize
                  dir="auto"
                  rows={9}
                  maxlength={FIELD_LIMITS.notes}
                  placeholder="Where you left off, boss strategies, next session goal, or quick impressions…"
                  value={props.game.notes}
                  onValueChange={(val) => props.onUpdate({ notes: val })}
                  class="min-h-[264px] max-h-[420px] resize-none px-4 py-3.5 text-[15px] leading-relaxed"
                />
              </Field>

              <div class="flex items-center justify-between border-t border-white/[0.06] bg-white/[0.02] px-4 py-2 text-[11.5px] text-[var(--ink-muted)]">
                <span class="inline-flex items-center gap-1.5 truncate">
                  <Clock
                    strokeWidth={1.7}
                    aria-hidden="true"
                    class="size-3 shrink-0"
                  />
                  <span class="tabular font-mono">
                    {props.game.playtimeHours !== null
                      ? `${props.game.playtimeHours}h logged`
                      : 'No playtime logged'}
                  </span>
                </span>
                <span class="tabular font-mono">
                  {props.game.notes.length}/{FIELD_LIMITS.notes}
                </span>
              </div>
            </div>
          }
        >
          <div class="space-y-4">
            {/* Circular medallion island matching NavigationRail */}
            <GlassPropertyList variant="island">
              <GlassPropertyRow
                label="Playing On"
                tint={
                  props.game.playingOn
                    ? PLAYING_ON_CATEGORY_COLORS[
                        getPlayingOnCategory(props.game.playingOn)
                      ]
                    : 'var(--lg-accent-ink)'
                }
                icon={
                  <Show
                    when={props.game.playingOn}
                    fallback={
                      <Gamepad2
                        strokeWidth={1.75}
                        aria-hidden="true"
                        class="size-4 shrink-0"
                      />
                    }
                  >
                    <PlayingOnBrandIcon
                      source={props.game.playingOn}
                      class="size-4 shrink-0"
                    />
                  </Show>
                }
                class="inspector-property-row"
                controlClass="inspector-medallion-control min-w-0 max-w-[184px] flex-1"
              >
                <PlayingOnSelect
                  value={props.game.playingOn}
                  availablePlatforms={props.game.platforms}
                  onChange={(val) => props.onUpdate({ playingOn: val })}
                  variant="inspector"
                  hideDot
                  ariaLabel="Playing on"
                  placeholder="Unassigned"
                />
              </GlassPropertyRow>

              <GlassPropertyRow
                label="Playtime"
                tint="var(--emit-playing)"
                icon={
                  <Clock
                    strokeWidth={1.75}
                    aria-hidden="true"
                    class="size-4 shrink-0"
                  />
                }
                class="inspector-property-row"
              >
                <Field name="inspector-playtime">
                  <FieldLabel class="sr-only">Hours</FieldLabel>
                  <GlassNumberStepper
                    value={props.game.playtimeHours}
                    min={0}
                    max={FIELD_LIMITS.maxPlaytimeHours}
                    step={0.5}
                    placeholder="0h"
                    decrementAriaLabel="Decrease hours"
                    incrementAriaLabel="Increase hours"
                    onValueCommit={(val) =>
                      props.onUpdate({ playtimeHours: val })
                    }
                  />
                </Field>
              </GlassPropertyRow>

              <GlassPropertyRow
                label="Completed"
                tint="var(--emit-completed)"
                icon={
                  <Calendar
                    strokeWidth={1.75}
                    aria-hidden="true"
                    class="size-4 shrink-0"
                  />
                }
                class="inspector-property-row"
                controlClass="inspector-medallion-control min-w-0 max-w-[164px] flex-1"
              >
                <Field name="inspector-completed">
                  <FieldLabel class="sr-only">Completed</FieldLabel>
                  <CompletedDatePicker
                    value={props.game.completedAt}
                    onChange={(val) => props.onUpdate({ completedAt: val })}
                  />
                </Field>
              </GlassPropertyRow>
            </GlassPropertyList>

            {/* Available Platforms */}
            <div class="space-y-2.5 px-1">
              <GlassSectionLabel
                icon={
                  <Layers
                    strokeWidth={1.7}
                    aria-hidden="true"
                    class="size-3.5 shrink-0"
                  />
                }
                trailing={
                  <Show when={props.game.platforms.length > 0}>
                    <span class="tabular font-mono text-xs text-[var(--ink-muted)]">
                      {formatCount(props.game.platforms.length)}
                    </span>
                  </Show>
                }
              >
                Available Platforms
              </GlassSectionLabel>

              <PlatformPicker
                selected={props.game.platforms}
                onToggle={props.onTogglePlatform}
                ariaLabel={`Available platforms for ${props.game.title}`}
              />
            </div>

            {/* Shelves */}
            <div class="space-y-2.5 px-1">
              <GlassSectionLabel
                icon={
                  <Tag
                    strokeWidth={1.7}
                    aria-hidden="true"
                    class="size-3.5 shrink-0"
                  />
                }
              >
                Shelves
              </GlassSectionLabel>

              <Show
                when={props.allShelves.length > 0}
                fallback={
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="text-sm text-[var(--ink-muted)]">
                      Create a shelf to group games by mood, hardware, or
                      priority.
                    </p>
                    <GlassButton
                      variant="dashed"
                      size="xs"
                      onClick={() => setShowShelfInput((v) => !v)}
                    >
                      <Plus
                        strokeWidth={1.8}
                        aria-hidden="true"
                        class="size-3.5 shrink-0"
                      />
                      <span>New Shelf</span>
                    </GlassButton>
                  </div>
                }
              >
                <div class="flex flex-wrap gap-1.5">
                  <For each={props.allShelves}>
                    {(shelf, idx) => (
                      <GlassChip
                        variant="tag"
                        size="md"
                        active={props.game.shelves.includes(shelf)}
                        title={shelf}
                        tint={
                          idx() % 2 === 0
                            ? 'var(--emit-shelf-indigo)'
                            : 'var(--emit-shelf-orange)'
                        }
                        class="max-w-full px-[11px] py-1.5"
                        onClick={() => props.onToggleShelf(shelf)}
                      >
                        <Tag
                          strokeWidth={1.8}
                          aria-hidden="true"
                          class="size-3 shrink-0"
                          style={{ color: 'var(--chip-tint)' }}
                        />
                        <span class="truncate">{shelf}</span>
                      </GlassChip>
                    )}
                  </For>
                  <GlassButton
                    variant="dashed"
                    size="xs"
                    onClick={() => setShowShelfInput((v) => !v)}
                  >
                    <Plus
                      strokeWidth={1.8}
                      aria-hidden="true"
                      class="size-3.5 shrink-0"
                    />
                    <span>{showShelfInput() ? 'Cancel' : 'New'}</span>
                  </GlassButton>
                </div>
              </Show>

              <Show when={showShelfInput()}>
                <form
                  class="flex items-center gap-1.5 pt-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = newShelf().trim();
                    if (!clean) return;
                    props.onAddShelf(clean);
                    if (!props.game.shelves.includes(clean)) {
                      props.onToggleShelf(clean);
                    }
                    setNewShelf('');
                    setShowShelfInput(false);
                  }}
                >
                  <GlassInput
                    size="sm"
                    aria-label="New shelf name"
                    enterkeyhint="done"
                    placeholder="e.g. Weekend Co-op…"
                    maxlength={FIELD_LIMITS.shelf}
                    value={newShelf()}
                    onValueChange={setNewShelf}
                    class="min-w-0 flex-1"
                  />
                  <GlassButton type="submit" variant="secondary" size="sm">
                    Add
                  </GlassButton>
                </form>
              </Show>
            </div>
          </div>
        </Show>
      </div>

      {/* Footer */}
      <div class="inspector-footer">
        <GlassAlertDialog>
          <GlassAlertDialogTrigger
            class={glassButtonClass({
              variant: 'danger',
              size: 'md',
              fullWidth: true,
            })}
          >
            <Trash strokeWidth={1.6} aria-hidden="true" class="size-4 shrink-0" />
            <span>Delete Game</span>
          </GlassAlertDialogTrigger>
          <GlassAlertDialogContent>
            <GlassAlertDialogTitle>
              Delete {props.game.title}?
            </GlassAlertDialogTitle>
            <GlassAlertDialogDescription>
              This removes the game and its play notes from your library. You
              can still undo immediately from the notification banner.
            </GlassAlertDialogDescription>
            <GlassAlertDialogActions>
              <GlassAlertDialogCancel>Cancel</GlassAlertDialogCancel>
              <GlassAlertDialogConfirm action={() => props.onDelete()}>
                Delete Game
              </GlassAlertDialogConfirm>
            </GlassAlertDialogActions>
          </GlassAlertDialogContent>
        </GlassAlertDialog>
      </div>
    </div>
  );
}
