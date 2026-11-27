import {
  LocalCatalogRepository,
  type CatalogListOptions,
  type CatalogRepository,
  type CatalogSearchOptions,
  type LocalCatalogRepositoryOptions,
} from './catalog-repository';
import {
  buildCatalogGameId,
  normalizeCatalogGameInput,
  normalizeCoverPhoto,
  normalizeGameSource,
  normalizePlatforms,
  normalizeReleaseDate,
  type CatalogGame,
  type CatalogGameInput,
  type CatalogGamePatch,
  type GameSource,
} from './schema';

export interface CatalogManagerOptions {
  /** Pre-constructed local repository instance. */
  localRepository?: LocalCatalogRepository;
  /** Options forwarded when constructing the default `LocalCatalogRepository`. */
  localOptions?: LocalCatalogRepositoryOptions;
}

export interface CatalogManager {
  readonly repository: CatalogRepository;
  readonly localRepository: LocalCatalogRepository;
  getById(id: string): Promise<CatalogGame | null>;
  findBySource(source: GameSource): Promise<CatalogGame | null>;
  list(options?: CatalogListOptions): Promise<CatalogGame[]>;
  searchByName(searchQuery: string, options?: CatalogSearchOptions): Promise<CatalogGame[]>;
  update(id: string, patch: CatalogGamePatch): Promise<CatalogGame | null>;
  remove(id: string): Promise<boolean>;
  importGame(input: CatalogGameInput): Promise<CatalogGame>;
  importMany(inputs: readonly CatalogGameInput[]): Promise<CatalogGame[]>;
}

/**
 * Merges an incoming catalog input onto an existing record so re-importing from
 * a public API enriches missing metadata without wiping previously known fields.
 */
function mergeForImport(existing: CatalogGame, incoming: CatalogGameInput): CatalogGameInput {
  const incomingName = incoming.name.trim();
  const incomingPlatforms = normalizePlatforms(incoming.platform);
  const mergedPlatforms = normalizePlatforms([...existing.platform, ...incomingPlatforms]);
  const incomingReleaseDate = normalizeReleaseDate(incoming.releaseDate);
  const incomingCoverPhoto = normalizeCoverPhoto(incoming.coverPhoto);
  const incomingSource = normalizeGameSource(incoming.source);

  return {
    id: existing.id,
    name: incomingName || existing.name,
    platform: mergedPlatforms,
    releaseDate: incomingReleaseDate ?? existing.releaseDate,
    coverPhoto: incomingCoverPhoto ?? existing.coverPhoto,
    source: incomingSource ?? existing.source,
  };
}

async function resolveExistingInRepo(
  repo: CatalogRepository,
  input: CatalogGameInput,
): Promise<CatalogGame | null> {
  const source = normalizeGameSource(input.source);
  if (source) {
    const bySource = await repo.findBySource(source);
    if (bySource) return bySource;
  }

  const derivedId = buildCatalogGameId({
    id: input.id,
    name: input.name,
    releaseDate: input.releaseDate,
    source,
  });
  return repo.getById(derivedId);
}

async function importIntoRepository(
  repo: CatalogRepository,
  input: CatalogGameInput,
): Promise<CatalogGame> {
  const validated = normalizeCatalogGameInput(input);
  const existing = await resolveExistingInRepo(repo, validated);
  const payload = existing ? mergeForImport(existing, validated) : validated;
  return repo.save(payload);
}

async function importManyIntoRepository(
  repo: CatalogRepository,
  inputs: readonly CatalogGameInput[],
): Promise<CatalogGame[]> {
  if (inputs.length === 0) return [];

  const dedupedInputs = new Map<string, CatalogGameInput>();
  for (const raw of inputs) {
    const normalized = normalizeCatalogGameInput(raw);
    const dedupeKey = normalized.source
      ? `src:${normalized.source.provider}:${normalized.source.externalId}`
      : `id:${normalized.id}`;
    const prev = dedupedInputs.get(dedupeKey);
    if (prev) {
      dedupedInputs.set(dedupeKey, {
        id: prev.id,
        name: normalized.name || prev.name,
        platform: normalizePlatforms([...prev.platform, ...normalized.platform]),
        releaseDate: normalized.releaseDate ?? prev.releaseDate,
        coverPhoto: normalized.coverPhoto ?? prev.coverPhoto,
        source: normalized.source ?? prev.source,
      });
    } else {
      dedupedInputs.set(dedupeKey, normalized);
    }
  }

  const mergedPayloads: CatalogGameInput[] = [];
  for (const item of dedupedInputs.values()) {
    const existing = await resolveExistingInRepo(repo, item);
    mergedPayloads.push(existing ? mergeForImport(existing, item) : item);
  }

  return repo.saveMany(mergedPayloads);
}

/**
 * Creates a browser-local catalog staging manager backed by `unstorage`.
 */
export function createCatalogManager(options?: CatalogManagerOptions): CatalogManager {
  const localRepository =
    options?.localRepository ?? new LocalCatalogRepository(options?.localOptions);

  return {
    repository: localRepository,
    localRepository,

    getById(id) {
      return localRepository.getById(id);
    },

    findBySource(source) {
      return localRepository.findBySource(source);
    },

    list(listOptions) {
      return localRepository.list(listOptions);
    },

    searchByName(searchQuery, searchOptions) {
      return localRepository.searchByName(searchQuery, searchOptions);
    },

    update(id, patch) {
      return localRepository.update(id, patch);
    },

    remove(id) {
      return localRepository.remove(id);
    },

    importGame(input) {
      return importIntoRepository(localRepository, input);
    },

    importMany(inputs) {
      return importManyIntoRepository(localRepository, inputs);
    },
  };
}
