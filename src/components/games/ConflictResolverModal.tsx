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
              <article class={glassSurfaceClass('card', 'overflow-hidden')}>
                <div class="app-conflict-card-head flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-3">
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
                      <div class="app-conflict-choice p-3">
                        <GlassSectionLabel size="xs">
                          This Device
                        </GlassSectionLabel>
                        <p class="mt-1.5 text-[var(--ink-bone)]">
                          {conflict.localGame
                            ? `Present (${conflict.localGame.status}, ${conflict.localGame.playtimeHours ?? 0}h)`
                            : 'Deleted on this device'}
                        </p>
                      </div>
                      <div class="app-conflict-choice p-3">
                        <GlassSectionLabel size="xs">Cloud</GlassSectionLabel>
                        <p class="mt-1.5 text-[var(--ink-bone)]">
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
                            <button
                              type="button"
                              aria-pressed={
                                selectionsByGame()[conflict.gameId]?.[
                                  diff.field
                                ] === 'local'
                                  ? 'true'
                                  : 'false'
                              }
                              data-selected={
                                selectionsByGame()[conflict.gameId]?.[
                                  diff.field
                                ] === 'local'
                                  ? 'local'
                                  : 'false'
                              }
                              class="app-conflict-choice cursor-pointer p-3 text-left"
                              onClick={() =>
                                pickField(conflict.gameId, diff.field, 'local')
                              }
                            >
                              <GlassSectionLabel size="xs">
                                This Device
                              </GlassSectionLabel>
                              <div class="mt-1 text-sm break-words text-[var(--ink-bone)]">
                                {formatFieldValue(diff.field, diff.localValue)}
                              </div>
                            </button>

                            <button
                              type="button"
                              aria-pressed={
                                selectionsByGame()[conflict.gameId]?.[
                                  diff.field
                                ] === 'remote'
                                  ? 'true'
                                  : 'false'
                              }
                              data-selected={
                                selectionsByGame()[conflict.gameId]?.[
                                  diff.field
                                ] === 'remote'
                                  ? 'remote'
                                  : 'false'
                              }
                              class="app-conflict-choice cursor-pointer p-3 text-left"
                              onClick={() =>
                                pickField(conflict.gameId, diff.field, 'remote')
                              }
                            >
                              <GlassSectionLabel size="xs">
                                Cloud
                              </GlassSectionLabel>
                              <div class="mt-1 text-sm break-words text-[var(--ink-bone)]">
                                {formatFieldValue(diff.field, diff.remoteValue)}
                              </div>
                            </button>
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
