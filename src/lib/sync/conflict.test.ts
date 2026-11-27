import { describe, expect, test } from 'vitest';
import type { Game } from '../../components/games/types';
import { mergeLibraryStates, resolveGameConflict } from './conflict';
import type { SyncableLibraryDoc } from './types';

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: overrides.id ?? 'game-1',
    title: overrides.title ?? 'Hollow Knight',
    status: overrides.status ?? 'playing',
    platforms: overrides.platforms ?? ['PC', 'Nintendo Switch'],
    playingOn: overrides.playingOn ?? 'Steam Deck',
    playtimeHours: overrides.playtimeHours ?? 20,
    completedAt: overrides.completedAt ?? '',
    notes: overrides.notes ?? 'Exploring Greenpath.',
    shelves: overrides.shelves ?? ['Deck Verified'],
    coverUrl: overrides.coverUrl ?? '',
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 2000,
  };
}

function makeDoc(overrides: Partial<SyncableLibraryDoc> = {}): SyncableLibraryDoc {
  return {
    games: overrides.games ?? [],
    shelves: overrides.shelves ?? ['Deck Verified'],
    deletedGames: overrides.deletedGames ?? {},
    updatedAt: overrides.updatedAt ?? 2000,
    revision: overrides.revision ?? 1,
  };
}

describe('mergeLibraryStates & resolveGameConflict', () => {
  test('auto-merges non-overlapping additions from local and remote', () => {
    const base = makeDoc({ games: [makeGame({ id: 'g1', title: 'Base Game' })] });
    const local = makeDoc({
      games: [
        makeGame({ id: 'g1', title: 'Base Game' }),
        makeGame({ id: 'g-local', title: 'Local Only' }),
      ],
    });
    const remote = makeDoc({
      games: [
        makeGame({ id: 'g1', title: 'Base Game' }),
        makeGame({ id: 'g-remote', title: 'Remote Only' }),
      ],
    });

    const result = mergeLibraryStates(base, local, remote, 5000);
    expect(result.conflicts).toHaveLength(0);
    expect(result.merged.games.map((g) => g.id)).toEqual([
      'g1',
      'g-local',
      'g-remote',
    ]);
    expect(result.stats.localAdded).toBe(1);
    expect(result.stats.remoteAdded).toBe(1);
    expect(result.localChanged).toBe(true);
    expect(result.remoteChanged).toBe(true);
  });

  test('auto-merges non-overlapping field edits on the same game', () => {
    const baseGame = makeGame({ notes: 'Start', playtimeHours: 10 });
    const base = makeDoc({ games: [baseGame] });
    const local = makeDoc({
      games: [makeGame({ notes: 'Local note update', playtimeHours: 10, updatedAt: 3000 })],
    });
    const remote = makeDoc({
      games: [makeGame({ notes: 'Start', playtimeHours: 14.5, updatedAt: 3500 })],
    });

    const result = mergeLibraryStates(base, local, remote, 5000);
    expect(result.conflicts).toHaveLength(0);
    expect(result.stats.autoMerged).toBe(1);
    expect(result.merged.games[0]?.notes).toBe('Local note update');
    expect(result.merged.games[0]?.playtimeHours).toBe(14.5);
  });

  test('detects field-conflict when both sides edit the same field differently', () => {
    const base = makeDoc({
      games: [makeGame({ playtimeHours: 10, notes: 'Original' })],
    });
    const local = makeDoc({
      games: [makeGame({ playtimeHours: 12, notes: 'Local note', updatedAt: 3000 })],
    });
    const remote = makeDoc({
      games: [makeGame({ playtimeHours: 18, notes: 'Cloud note', updatedAt: 4000 })],
    });

    const result = mergeLibraryStates(base, local, remote, 5000);
    expect(result.conflicts).toHaveLength(1);
    const conflict = result.conflicts[0]!;
    expect(conflict.kind).toBe('field-conflict');
    expect(conflict.diffs.map((d) => d.field)).toEqual(['playtimeHours', 'notes']);

    // Resolving with keep-remote applies remote values
    const keepRemote = resolveGameConflict(result.merged, conflict, 'keep-remote', {}, 6000);
    expect(keepRemote.games[0]?.playtimeHours).toBe(18);
    expect(keepRemote.games[0]?.notes).toBe('Cloud note');

    // Resolving with per-field merge picks selected side per field
    const customMerged = resolveGameConflict(
      result.merged,
      conflict,
      'merge',
      { playtimeHours: 'remote', notes: 'local' },
      6000,
    );
    expect(customMerged.games[0]?.playtimeHours).toBe(18);
    expect(customMerged.games[0]?.notes).toBe('Local note');
  });

  test('propagates clean deletions and detects edit-vs-delete conflicts', () => {
    const base = makeDoc({
      games: [
        makeGame({ id: 'clean-del-local', title: 'Deleted Locally' }),
        makeGame({ id: 'clean-del-remote', title: 'Deleted Remotely' }),
        makeGame({ id: 'collision', title: 'Collision Game', notes: 'Base' }),
      ],
    });
    const local = makeDoc({
      games: [
        makeGame({ id: 'clean-del-remote', title: 'Deleted Remotely' }),
        makeGame({ id: 'collision', title: 'Collision Game', notes: 'Edited Locally', updatedAt: 4000 }),
      ],
      deletedGames: { 'clean-del-local': 3500 },
    });
    const remote = makeDoc({
      games: [makeGame({ id: 'clean-del-local', title: 'Deleted Locally' })],
      deletedGames: { 'clean-del-remote': 3600, collision: 3800 },
    });

    const result = mergeLibraryStates(base, local, remote, 5000);
    expect(result.stats.localDeleted).toBe(1);
    expect(result.stats.remoteDeleted).toBe(1);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]?.kind).toBe('edit-delete');
    expect(result.conflicts[0]?.gameId).toBe('collision');
    expect(result.merged.games.map((g) => g.id)).toEqual(['collision']);

    // Keeping remote deletes the collided game and records tombstone
    const resolvedDelete = resolveGameConflict(
      result.merged,
      result.conflicts[0]!,
      'keep-remote',
      {},
      6000,
    );
    expect(resolvedDelete.games).toHaveLength(0);
    expect(resolvedDelete.deletedGames.collision).toBe(6000);
  });

  test('preserves a locally restored game when updatedAt is newer than a remote deletion tombstone', () => {
    // Case A: delete already synced into base (`baseGame === null`)
    const baseAfterDelete = makeDoc({
      games: [],
      deletedGames: { 'restored-1': 5000 },
    });
    const localRestored = makeDoc({
      games: [makeGame({ id: 'restored-1', title: 'Restored Game', updatedAt: 5001 })],
      deletedGames: {},
    });
    const remoteDeleted = makeDoc({
      games: [],
      deletedGames: { 'restored-1': 5000 },
    });

    const afterSyncedDelete = mergeLibraryStates(
      baseAfterDelete,
      localRestored,
      remoteDeleted,
      6000,
    );
    expect(afterSyncedDelete.conflicts).toHaveLength(0);
    expect(afterSyncedDelete.localChanged).toBe(false);
    expect(afterSyncedDelete.remoteChanged).toBe(true);
    expect(afterSyncedDelete.merged.games.map((g) => g.id)).toEqual(['restored-1']);
    expect(afterSyncedDelete.merged.deletedGames['restored-1']).toBeUndefined();

    // Case B: remote committed the delete before base updated (`baseGame` still present,
    // identical content, local `updatedAt > remoteTombstone`)
    const staleBase = makeDoc({
      games: [makeGame({ id: 'restored-1', title: 'Restored Game', updatedAt: 2000 })],
    });
    const afterPartialSync = mergeLibraryStates(
      staleBase,
      localRestored,
      remoteDeleted,
      6000,
    );
    expect(afterPartialSync.conflicts).toHaveLength(0);
    expect(afterPartialSync.localChanged).toBe(false);
    expect(afterPartialSync.remoteChanged).toBe(true);
    expect(afterPartialSync.merged.games.map((g) => g.id)).toEqual(['restored-1']);
    expect(afterPartialSync.merged.deletedGames['restored-1']).toBeUndefined();
  });
});
