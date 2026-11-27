export {
  CATALOG_SCHEMA_VERSION,
  CATALOG_TABLE,
  CatalogValidationError,
  applyCatalogGamePatch,
  buildCatalogGameId,
  hydrateCatalogGame,
  normalizeCatalogGameInput,
  normalizeCoverPhoto,
  normalizeGameSource,
  normalizePlatforms,
  normalizeReleaseDate,
  toLibraryGameInput,
  type CatalogGame,
  type CatalogGameInput,
  type CatalogGamePatch,
  type GameSource,
  type LibraryGameInput,
  type NormalizeCatalogGameOptions,
  type ToLibraryGameOptions,
} from './schema';

export {
  LocalCatalogRepository,
  type CatalogListOptions,
  type CatalogRepository,
  type CatalogSearchOptions,
  type CatalogSortField,
  type LocalCatalogRepositoryOptions,
  type SortDirection,
} from './catalog-repository';

export {
  createCatalogManager,
  type CatalogManager,
  type CatalogManagerOptions,
} from './catalog-manager';
