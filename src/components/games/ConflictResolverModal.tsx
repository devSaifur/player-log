import Check from '@lucide/solid/icons/check';
import Cloud from '@lucide/solid/icons/cloud';
import GitMerge from '@lucide/solid/icons/git-merge';
import HardDrive from '@lucide/solid/icons/hard-drive';
import TriangleAlert from '@lucide/solid/icons/triangle-exclamation-point';
import { createMemo, createSignal, For, Show, useContext } from 'solid-js';
import type {
  ConflictFieldSelection,
  GameConflict,
  SyncableGameField,
} from '../../lib/sync';
import {
  cnVariants,
  GlassButton,
  GlassEmptyState,
  GlassModal,
  GlassModalBody,
  GlassModalFooter,
  GlassModalHeader,
  GlassSectionLabel,
  glassSurfaceClass,
} from '../ui';
import { GamesContext } from './games-store';

const CONFLICT_CARD_CLASS = glassSurfaceClass('card', 'overflow-hidden');

const conflictChoiceVariants = cnVariants({
  base: 'rounded-(--ui-radius-md) border border-(--border-hairline) bg-(--lg-capsule-bg) p-3 shadow-[shadow:var(--lg-rim-subtle)] transition-[transform,background-color,border-color] duration-(--ui-duration-base) ease-(--ease-plate)',
  variants: {
    interactive: {
      true: 'cursor-pointer text-left hover:border-(--border-strong) hover:bg-(--lg-control-bg) active:scale-[0.985]',
    },
    selected: {
      local:
        'border-(--lg-accent-border) bg-(--lg-accent-chip) shadow-[shadow:var(--lg-rim)]',
      remote:
        'border-(--emit-backlog-border) bg-(--emit-backlog-tint) shadow-[shadow:var(--lg-rim)]',
    },
  },
});

const STATIC_CONFLICT_CHOICE_CLASS = conflictChoiceVariants();

function FieldChoiceButton(props: {
  label: string;
  side: 'local' | 'remote';
  selected: boolean;
  valueText: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.selected ? 'true' : 'false'}
      data-selected={props.selected ? props.side : 'false'}
      class={conflictChoiceVariants({
        interactive: true,
        selected: props.selected ? props.side : undefined,
      })}
      onClick={() => props.onSelect()}
    >
      <GlassSectionLabel size="xs">{props.label}</GlassSectionLabel>
      <div class="mt-1 text-sm break-words text-(--ink-bone)">
        {props.valueText}
      </div>
    </button>
  );
}

function formatFieldValue(field: SyncableGameField, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }
  if (field === 'playtimeHours' && typeof value === 'number') {
    return `${value}h`;
  }
  return String(value);
}

function conflictKindLabel(conflict: GameConflict): string {
  switch (conflict.kind) {
    case 'field-conflict':
      return 'Updated in two places';
    case 'edit-delete':
      return 'Edited here · Removed in cloud';
    case 'delete-edit':
      return 'Removed here · Edited in cloud';
  }
}

export function ConflictResolverModal(props: {
  open: boolean;
  onClose: () => void;
}) {
  const [, , sync] = useContext(GamesContext);
  const [selectionsByGame, setSelectionsByGame] = createSignal<
    Record<string, ConflictFieldSelection>
  >({});
  const [resolvingId, setResolvingId] = createSignal<string | null>(null);

  const conflicts = createMemo(() => sync.status().conflicts, {
    equals: (a, b) =>
      a === b ||
      (a.length === b.length &&
        a.every(
          (item, i) =>
            item.gameId === b[i]?.gameId &&
            item.detectedAt === b[i]?.detectedAt &&
            item.kind === b[i]?.kind,
        )),
  });

  const pickField = (
    gameId: string,
    field: SyncableGameField,
    side: 'local' | 'remote',
  ) => {
    setSelectionsByGame((prev) => ({
      ...prev,
      [gameId]: {
        ...prev[gameId],
        [field]: side,
      },
    }));
  };

  const handleResolveOne = async (
    gameId: string,
    choice: 'keep-local' | 'keep-remote' | 'merge',
  ) => {
    setResolvingId(gameId);
    try {
      const picks = selectionsByGame()[gameId];
      await sync.resolveConflict(gameId, choice, picks);
    } finally {
      setResolvingId(null);
    }
  };

  const handleResolveAll = async (choice: 'keep-local' | 'keep-remote') => {
    setResolvingId('__all__');
    try {
      await sync.resolveAllConflicts(choice);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <GlassModal
      open={props.open}
      onClose={props.onClose}
      labelledBy="conflict-resolver-title"
    >
      <GlassModalHeader
        id="conflict-resolver-title"
        icon={
          <TriangleAlert
            strokeWidth={1.8}
            aria-hidden="true"
            class="size-5 shrink-0 text-[var(--emit-playing)]"
          />
        }
        title={`Sync Conflicts (${conflicts().length})`}
        description="This game was updated on this device and in the cloud. Choose which version to keep."
        onClose={props.onClose}
        closeAriaLabel="Close sync conflict resolver"
      />

      <GlassModalBody>
        <Show
          when={conflicts().length > 0}
          fallback={
            <GlassEmptyState
              class="app-resolved-state py-10"
              icon={
                <Check
                  strokeWidth={1.8}
                  aria-hidden="true"
                  class="size-8 text-[var(--emit-completed)]"
                />
              }
              title="All Conflicts Resolved"
              description="Your library is back in sync."
            />
          }
        >
          <For each={conflicts()}>
            {(conflict) => (
              <article class={CONFLICT_CARD_CLASS}>
                <div class="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/8 bg-white/3 px-4 py-3">
                  <div class="min-w-0">
                    <h3 class="truncate text-base font-semibold text-[var(--ink-bone)]">
                      {conflict.title}
                    </h3>
                    <span class="text-xs font-medium text-[var(--emit-playing)]">
                      {conflictKindLabel(conflict)}
                    </span>
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5">
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      disabled={resolvingId() !== null}
                      onClick={() =>
                        void handleResolveOne(conflict.gameId, 'keep-local')
                      }
                    >
                      <HardDrive
                        strokeWidth={1.6}
                        aria-hidden="true"
                        class="size-3.5"
                      />
                      <span>Keep Local</span>
                    </GlassButton>

                    <GlassButton
                      variant="secondary"
                      size="sm"
                      disabled={resolvingId() !== null}
                      onClick={() =>
                        void handleResolveOne(conflict.gameId, 'keep-remote')
                      }
                    >
                      <Cloud
                        strokeWidth={1.6}
                        aria-hidden="true"
                        class="size-3.5"
                      />
                      <span>Keep Cloud</span>
                    </GlassButton>

                    <Show when={conflict.kind === 'field-conflict'}>
                      <GlassButton
                        variant="primary"
                        size="sm"
                        disabled={resolvingId() !== null}
                        onClick={() =>
                          void handleResolveOne(conflict.gameId, 'merge')
                        }
                      >
                        <GitMerge
                          strokeWidth={1.7}
                          aria-hidden="true"
                          class="size-3.5"
                        />
                        <span>Merge</span>
                      </GlassButton>
                    </Show>
                  </div>
                </div>

                <Show
                  when={conflict.kind === 'field-conflict'}
                  fallback={
                    <div class="grid gap-3 p-4 text-sm sm:grid-cols-2">
                      <div class={STATIC_CONFLICT_CHOICE_CLASS}>
                        <GlassSectionLabel size="xs">
                          This Device
                        </GlassSectionLabel>
                        <p class="mt-1.5 text-(--ink-bone)">
                          {conflict.localGame
                            ? `Present (${conflict.localGame.status}, ${conflict.localGame.playtimeHours ?? 0}h)`
                            : 'Deleted on this device'}
                        </p>
                      </div>
                      <div class={STATIC_CONFLICT_CHOICE_CLASS}>
                        <GlassSectionLabel size="xs">Cloud</GlassSectionLabel>
                        <p class="mt-1.5 text-(--ink-bone)">
                          {conflict.remoteGame
                            ? `Present (${conflict.remoteGame.status}, ${conflict.remoteGame.playtimeHours ?? 0}h)`
                            : 'Deleted in cloud'}
                        </p>
                      </div>
                    </div>
                  }
                >
                  <div class="divide-y divide-[var(--border-hairline)]">
                    <For each={conflict.diffs}>
                      {(diff) => (
                        <div class="p-3.5">
                          <GlassSectionLabel
                            class="mb-2"
                            trailing={
                              <Show when={diff.baseValue !== undefined}>
                                <span class="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                                  Before:{' '}
                                  {formatFieldValue(diff.field, diff.baseValue)}
                                </span>
                              </Show>
                            }
                          >
                            {diff.label}
                          </GlassSectionLabel>

                          <div class="grid gap-2 sm:grid-cols-2">
                            <FieldChoiceButton
                              label="This Device"
                              side="local"
                              selected={
                                selectionsByGame()[conflict.gameId]?.[
                                  diff.field
                                ] === 'local'
                              }
                              valueText={formatFieldValue(
                                diff.field,
                                diff.localValue,
                              )}
                              onSelect={() =>
                                pickField(conflict.gameId, diff.field, 'local')
                              }
                            />
                            <FieldChoiceButton
                              label="Cloud"
                              side="remote"
                              selected={
                                selectionsByGame()[conflict.gameId]?.[
                                  diff.field
                                ] === 'remote'
                              }
                              valueText={formatFieldValue(
                                diff.field,
                                diff.remoteValue,
                              )}
                              onSelect={() =>
                                pickField(conflict.gameId, diff.field, 'remote')
                              }
                            />
                          </div>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </article>
            )}
          </For>
        </Show>
      </GlassModalBody>

      <GlassModalFooter>
        <Show when={conflicts().length > 1} fallback={<span />}>
          <div class="flex items-center gap-2">
            <GlassButton
              variant="secondary"
              disabled={resolvingId() !== null}
              onClick={() => void handleResolveAll('keep-local')}
            >
              Keep All Local
            </GlassButton>
            <GlassButton
              variant="secondary"
              disabled={resolvingId() !== null}
              onClick={() => void handleResolveAll('keep-remote')}
            >
              Keep All Cloud
            </GlassButton>
          </div>
        </Show>

        <GlassButton variant="secondary" onClick={() => props.onClose()}>
          Done
        </GlassButton>
      </GlassModalFooter>
    </GlassModal>
  );
}
