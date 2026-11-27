import type { Game } from '../../components/games/types';
import type {
  ConflictFieldDiff,
  ConflictFieldSelection,
  ConflictResolutionChoice,
  GameConflict,
  MergeResult,
  MergeStats,
  SyncableGameField,
  SyncableLibraryDoc,
  TombstoneMap,
} from './types';

export const SYNCABLE_GAME_FIELDS: readonly {
  field: SyncableGameField;
  label: string;
}[] = [
  { field: 'title', label: 'Title' },
  { field: 'status', label: 'Status' },
  { field: 'platforms', label: 'Platforms' },
  { field: 'playingOn', label: 'Playing On' },
  { field: 'playtimeHours', label: 'Playtime (hrs)' },
  { field: 'completedAt', label: 'Completed Date' },
  { field: 'notes', label: 'Play Notes' },
  { field: 'shelves', label: 'Shelves' },
  { field: 'coverUrl', label: 'Cover Art URL' },
] as const;

function cloneGame(game: Game): Game {
  return {
    ...game,
    platforms: [...game.platforms],
    shelves: [...game.shelves],
  };
}

function normalizeStringList(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }
  return false;
}

export function gamesContentEqual(a: Game, b: Game): boolean {
  for (const { field } of SYNCABLE_GAME_FIELDS) {
    if (!valuesEqual(a[field], b[field])) return false;
  }
  return true;
}

function mergeShelvesList(
  baseShelves: readonly string[] | null,
  localShelves: readonly string[],
  remoteShelves: readonly string[],
  mergedGames: readonly Game[],
): string[] {
  const baseSet = new Set(baseShelves ?? []);
  const localSet = new Set(localShelves);
  const remoteSet = new Set(remoteShelves);

  const result: string[] = [];
  const pushUnique = (name: string) => {
    if (!name.trim()) return;
    if (!result.some((s) => s.toLowerCase() === name.toLowerCase())) {
      result.push(name);
    }
  };

  for (const shelf of localShelves) {
    // Keep unless removed on remote (existed in base, missing in remote)
    if (baseShelves && baseSet.has(shelf) && !remoteSet.has(shelf)) continue;
    pushUnique(shelf);
  }

  for (const shelf of remoteShelves) {
    // Keep unless removed on local (existed in base, missing in local)
    if (baseShelves && baseSet.has(shelf) && !localSet.has(shelf)) continue;
    pushUnique(shelf);
  }

  // Ensure every shelf referenced by a merged game exists in the shelf list
  for (const game of mergedGames) {
    for (const shelf of game.shelves) {
      pushUnique(shelf);
    }
  }

  return result;
}

function mergeTombstones(
  a: TombstoneMap,
  b: TombstoneMap,
  activeIds: Set<string>,
): TombstoneMap {
  const merged: TombstoneMap = {};
  for (const [id, ts] of Object.entries(a)) {
    if (!activeIds.has(id)) merged[id] = ts;
  }
  for (const [id, ts] of Object.entries(b)) {
    if (activeIds.has(id)) continue;
    merged[id] = Math.max(merged[id] ?? 0, ts);
  }
  return merged;
}

function buildFieldDiffs(
  baseGame: Game | null,
  localGame: Game,
  remoteGame: Game,
): { mergedGame: Game; diffs: ConflictFieldDiff[]; autoMergedAny: boolean } {
  const mergedGame = cloneGame(localGame);
  const diffs: ConflictFieldDiff[] = [];
  let autoMergedAny = false;

  for (const { field, label } of SYNCABLE_GAME_FIELDS) {
    const localVal = localGame[field];
    const remoteVal = remoteGame[field];

    if (valuesEqual(localVal, remoteVal)) {
      continue;
    }

    if (baseGame) {
      const baseVal = baseGame[field];
      const localChanged = !valuesEqual(localVal, baseVal);
      const remoteChanged = !valuesEqual(remoteVal, baseVal);

      if (localChanged && !remoteChanged) {
        // Only local changed -> keep local
        autoMergedAny = true;
        continue;
      }

      if (!localChanged && remoteChanged) {
        // Only remote changed -> take remote
        (mergedGame as unknown as Record<string, unknown>)[field] =
          Array.isArray(remoteVal) ? [...remoteVal] : remoteVal;
        autoMergedAny = true;
        continue;
      }

      // Both changed to different values -> conflict!
      diffs.push({
        field,
        label,
        baseValue: Array.isArray(baseVal) ? [...baseVal] : baseVal,
        localValue: Array.isArray(localVal) ? [...localVal] : localVal,
        remoteValue: Array.isArray(remoteVal) ? [...remoteVal] : remoteVal,
      });
    } else {
      // First sync with no shared base: any differing field on the same game ID is a conflict
      diffs.push({
        field,
        label,
        baseValue: undefined,
        localValue: Array.isArray(localVal) ? [...localVal] : localVal,
        remoteValue: Array.isArray(remoteVal) ? [...remoteVal] : remoteVal,
      });
    }
  }

  if (diffs.length === 0) {
    mergedGame.updatedAt = Math.max(localGame.updatedAt, remoteGame.updatedAt);
    mergedGame.createdAt = Math.min(localGame.createdAt, remoteGame.createdAt);
  }

  return { mergedGame, diffs, autoMergedAny };
}

/**
 * Performs a 3-way merge between the last synced base snapshot, the current
 * local IndexedDB document, and the remote cloud document.
 *
 * Non-overlapping changes (different games, or different fields on the same game)
 * are automatically merged. Conflicting edits on the same field or edit-vs-delete
 * collisions are preserved safely in local state and returned in `conflicts`.
 */
export function mergeLibraryStates(
  base: SyncableLibraryDoc | null,
  local: SyncableLibraryDoc,
  remote: SyncableLibraryDoc | null,
  now: number = Date.now(),
): MergeResult {
  const stats: MergeStats = {
    localAdded: 0,
    localUpdated: 0,
    localDeleted: 0,
    remoteAdded: 0,
    remoteUpdated: 0,
    remoteDeleted: 0,
    autoMerged: 0,
    conflictsDetected: 0,
  };

  // Remote doesn't exist yet (first upload to empty cloud)
  if (!remote) {
    stats.localAdded = local.games.length;
    return {
      merged: {
        games: local.games.map(cloneGame),
        shelves: [...local.shelves],
        deletedGames: { ...local.deletedGames },
        updatedAt: Math.max(local.updatedAt, now),
        revision: Math.max(1, local.revision + 1),
      },
      conflicts: [],
      stats,
      localChanged: false,
      remoteChanged: true,
    };
  }

  const baseMap = new Map<string, Game>(
    (base?.games ?? []).map((g) => [g.id, g]),
  );
  const localMap = new Map<string, Game>(local.games.map((g) => [g.id, g]));
  const remoteMap = new Map<string, Game>(remote.games.map((g) => [g.id, g]));

  // Preserve local ordering first, then append remote-only additions
  const orderedIds: string[] = [];
  const seenIds = new Set<string>();
  const addId = (id: string) => {
    if (!seenIds.has(id)) {
      seenIds.add(id);
      orderedIds.push(id);
    }
  };
  for (const g of local.games) addId(g.id);
  for (const g of remote.games) addId(g.id);
  for (const g of base?.games ?? []) addId(g.id);

  const mergedGames: Game[] = [];
  const conflicts: GameConflict[] = [];
  let localChanged = false;
  let remoteChanged = false;

  for (const id of orderedIds) {
    const baseGame = baseMap.get(id) ?? null;
    const localGame = localMap.get(id) ?? null;
    const remoteGame = remoteMap.get(id) ?? null;
    const localTombstone = local.deletedGames[id];
    const remoteTombstone = remote.deletedGames[id];

    // Case 1: Present on both sides
    if (localGame && remoteGame) {
      if (gamesContentEqual(localGame, remoteGame)) {
        const chosen = cloneGame(localGame);
        chosen.updatedAt = Math.max(localGame.updatedAt, remoteGame.updatedAt);
        chosen.createdAt = Math.min(localGame.createdAt, remoteGame.createdAt);
        mergedGames.push(chosen);
        continue;
      }

      const { mergedGame, diffs, autoMergedAny } = buildFieldDiffs(
        baseGame,
        localGame,
        remoteGame,
      );

      if (diffs.length > 0) {
        // Keep localGame in merged state until user explicitly resolves
        mergedGames.push(cloneGame(localGame));
        conflicts.push({
          gameId: id,
          title: localGame.title || remoteGame.title,
          kind: 'field-conflict',
          baseGame: baseGame ? cloneGame(baseGame) : null,
          localGame: cloneGame(localGame),
          remoteGame: cloneGame(remoteGame),
          diffs,
          detectedAt: now,
        });
        stats.conflictsDetected += 1;
      } else {
        mergedGames.push(mergedGame);
        if (!gamesContentEqual(mergedGame, localGame)) localChanged = true;
        if (!gamesContentEqual(mergedGame, remoteGame)) remoteChanged = true;

        const localModified = !baseGame || !gamesContentEqual(localGame, baseGame);
        const remoteModified =
          !baseGame || !gamesContentEqual(remoteGame, baseGame);
        if (localModified && remoteModified && autoMergedAny) {
          stats.autoMerged += 1;
        } else if (localModified) {
          stats.localUpdated += 1;
        } else if (remoteModified) {
          stats.remoteUpdated += 1;
        }
      }
      continue;
    }

    // Case 2: Present locally, absent remotely
    if (localGame && !remoteGame) {
      const deletedRemotely =
        Boolean(remoteTombstone) ||
        (baseGame !== null && remoteMap.get(id) === undefined);

      if (deletedRemotely) {
        const localWasEdited =
          !baseGame || !gamesContentEqual(localGame, baseGame);
        // If local was created/restored AFTER remote deletion, treat as local re-add
        if (
          remoteTombstone &&
          localGame.updatedAt > remoteTombstone &&
          (!baseGame || !localWasEdited)
        ) {
          mergedGames.push(cloneGame(localGame));
          stats.localAdded += 1;
          remoteChanged = true;
        } else if (localWasEdited && baseGame) {
          // Local edited while remote deleted -> edit-delete conflict
          mergedGames.push(cloneGame(localGame));
          conflicts.push({
            gameId: id,
            title: localGame.title,
            kind: 'edit-delete',
            baseGame: cloneGame(baseGame),
            localGame: cloneGame(localGame),
            remoteGame: null,
            diffs: [],
            detectedAt: now,
          });
          stats.conflictsDetected += 1;
        } else {
          // Remote deleted an unchanged local game -> apply remote deletion
          stats.remoteDeleted += 1;
          localChanged = true;
        }
      } else {
        // Added locally -> push to remote
        mergedGames.push(cloneGame(localGame));
        stats.localAdded += 1;
        remoteChanged = true;
      }
      continue;
    }

    // Case 3: Absent locally, present remotely
    if (!localGame && remoteGame) {
      const deletedLocally =
        Boolean(localTombstone) ||
        (baseGame !== null && localMap.get(id) === undefined);

      if (deletedLocally) {
        const remoteWasEdited =
          !baseGame || !gamesContentEqual(remoteGame, baseGame);
        if (
          localTombstone &&
          remoteGame.updatedAt > localTombstone &&
          (!baseGame || !remoteWasEdited)
        ) {
          mergedGames.push(cloneGame(remoteGame));
          stats.remoteAdded += 1;
          localChanged = true;
        } else if (remoteWasEdited && baseGame) {
          // Local deleted while remote edited -> delete-edit conflict
          conflicts.push({
            gameId: id,
            title: remoteGame.title,
            kind: 'delete-edit',
            baseGame: cloneGame(baseGame),
            localGame: null,
            remoteGame: cloneGame(remoteGame),
            diffs: [],
            detectedAt: now,
          });
          stats.conflictsDetected += 1;
        } else {
          // Local deleted an unchanged remote game -> propagate deletion to remote
          stats.localDeleted += 1;
          remoteChanged = true;
        }
      } else {
        // Added remotely -> pull into local
        mergedGames.push(cloneGame(remoteGame));
        stats.remoteAdded += 1;
        localChanged = true;
      }
    }
  }

  const activeIds = new Set(mergedGames.map((g) => g.id));
  const mergedShelves = mergeShelvesList(
    base?.shelves ?? null,
    local.shelves,
    remote.shelves,
    mergedGames,
  );
  if (!valuesEqual(mergedShelves, local.shelves)) localChanged = true;
  if (!valuesEqual(mergedShelves, remote.shelves)) remoteChanged = true;

  const mergedDeletedGames = mergeTombstones(
    local.deletedGames,
    remote.deletedGames,
    activeIds,
  );

  // Add tombstones for any newly propagated deletions
  for (const id of orderedIds) {
    if (!activeIds.has(id) && !mergedDeletedGames[id]) {
      mergedDeletedGames[id] = now;
    }
  }

  const nextRevision =
    remoteChanged || localChanged
      ? Math.max(local.revision, remote.revision) + 1
      : Math.max(local.revision, remote.revision);

  return {
    merged: {
      games: mergedGames,
      shelves: mergedShelves,
      deletedGames: mergedDeletedGames,
      updatedAt:
        remoteChanged || localChanged
          ? Math.max(local.updatedAt, remote.updatedAt, now)
          : Math.max(local.updatedAt, remote.updatedAt),
      revision: nextRevision,
    },
    conflicts,
    stats,
    localChanged,
    remoteChanged,
  };
}

/**
 * Applies a user's resolution choice to a SyncableLibraryDoc for a single conflict.
 */
export function resolveGameConflict(
  doc: SyncableLibraryDoc,
  conflict: GameConflict,
  choice: ConflictResolutionChoice,
  fieldSelections: ConflictFieldSelection = {},
  now: number = Date.now(),
): SyncableLibraryDoc {
  const games = doc.games.map(cloneGame);
  const deletedGames: TombstoneMap = { ...doc.deletedGames };
  const shelves = [...doc.shelves];

  const upsertGame = (game: Game) => {
    const next = cloneGame(game);
    next.updatedAt = Math.max(next.updatedAt, now);
    const idx = games.findIndex((g) => g.id === next.id);
    if (idx !== -1) {
      games[idx] = next;
    } else {
      games.unshift(next);
    }
    delete deletedGames[next.id];
    for (const s of next.shelves) {
      if (s && !shelves.some((x) => x.toLowerCase() === s.toLowerCase())) {
        shelves.push(s);
      }
    }
  };

  const removeGame = (id: string) => {
    const idx = games.findIndex((g) => g.id === id);
    if (idx !== -1) games.splice(idx, 1);
    deletedGames[id] = now;
  };

  if (conflict.kind === 'edit-delete') {
    if (choice === 'keep-remote') {
      removeGame(conflict.gameId);
    } else if (conflict.localGame) {
      upsertGame(conflict.localGame);
    }
  } else if (conflict.kind === 'delete-edit') {
    if (choice === 'keep-local') {
      removeGame(conflict.gameId);
    } else if (conflict.remoteGame) {
      upsertGame(conflict.remoteGame);
    }
  } else if (conflict.localGame && conflict.remoteGame) {
    if (choice === 'keep-local') {
      upsertGame(conflict.localGame);
    } else if (choice === 'keep-remote') {
      upsertGame(conflict.remoteGame);
    } else {
      // 'merge': combine non-conflicting fields automatically, then apply per-field picks or smart merge
      const { mergedGame } = buildFieldDiffs(
        conflict.baseGame,
        conflict.localGame,
        conflict.remoteGame,
      );

      for (const diff of conflict.diffs) {
        const pick = fieldSelections[diff.field];
        if (pick === 'local') {
          (mergedGame as unknown as Record<string, unknown>)[diff.field] =
            Array.isArray(diff.localValue)
              ? [...diff.localValue]
              : diff.localValue;
        } else if (pick === 'remote') {
          (mergedGame as unknown as Record<string, unknown>)[diff.field] =
            Array.isArray(diff.remoteValue)
              ? [...diff.remoteValue]
              : diff.remoteValue;
        } else if (diff.field === 'platforms' || diff.field === 'shelves') {
          const union = normalizeStringList([
            ...((diff.localValue as string[]) ?? []),
            ...((diff.remoteValue as string[]) ?? []),
          ]);
          (mergedGame as unknown as Record<string, unknown>)[diff.field] = union;
        } else if (diff.field === 'notes') {
          const localNotes = String(diff.localValue ?? '').trim();
          const remoteNotes = String(diff.remoteValue ?? '').trim();
          if (localNotes && remoteNotes && localNotes !== remoteNotes) {
            mergedGame.notes = `${localNotes}\n\n---\n${remoteNotes}`;
          } else {
            mergedGame.notes = localNotes || remoteNotes;
          }
        } else {
          // Default to whichever version has the newer timestamp
          const useRemote =
            conflict.remoteGame.updatedAt > conflict.localGame.updatedAt;
          const winner = useRemote ? diff.remoteValue : diff.localValue;
          (mergedGame as unknown as Record<string, unknown>)[diff.field] =
            Array.isArray(winner) ? [...winner] : winner;
        }
      }

      upsertGame(mergedGame);
    }
  }

  return {
    games,
    shelves,
    deletedGames,
    updatedAt: Math.max(doc.updatedAt, now),
    revision: doc.revision + 1,
  };
}
