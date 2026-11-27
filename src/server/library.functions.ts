import type { SyncableLibraryDoc } from '../lib/sync/types';
import { DrizzleLibraryRepository } from './db/library-d1';

function createRepo(): DrizzleLibraryRepository {
  return new DrizzleLibraryRepository();
}

export async function checkD1Connection(): Promise<{ ok: true }> {
  'use server';
  return createRepo().checkConnection();
}

export async function pullLibrarySnapshot(): Promise<SyncableLibraryDoc | null> {
  'use server';
  return createRepo().pull();
}

export async function pushLibrarySnapshot(
  payload: SyncableLibraryDoc,
): Promise<SyncableLibraryDoc> {
  'use server';
  return createRepo().push(payload);
}

export async function deleteLibrarySnapshot(): Promise<void> {
  'use server';
  return createRepo().clear();
}
