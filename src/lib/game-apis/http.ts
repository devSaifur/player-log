import {
  normalizeCoverPhoto,
  normalizePlatforms,
  normalizeReleaseDate as normalizeIsoReleaseDate,
} from '../db/schema';
import { GameApiError, type FetchLike } from './types';

export interface FetchJsonOptions {
  provider: string;
  url: string;
  fetchImpl?: FetchLike;
  signal?: AbortSignal;
  headers?: HeadersInit;
  notFoundAsNull?: boolean;
}

export function readEnvVar(key: string): string | undefined {
  const env = import.meta.env as Record<string, unknown> | undefined;
  const raw = env?.[key];
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function fetchJson<T>(
  options: FetchJsonOptions & { notFoundAsNull: true },
): Promise<T | null>;
export async function fetchJson<T>(
  options: FetchJsonOptions & { notFoundAsNull?: false },
): Promise<T>;
export async function fetchJson<T>(options: FetchJsonOptions): Promise<T | null> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new GameApiError({
      provider: options.provider,
      code: 'NETWORK',
      message: `[${options.provider}] No fetch implementation is available in this environment.`,
    });
  }

  let response: Response;
  try {
    response = await fetchFn(options.url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...options.headers,
      },
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof GameApiError) throw error;
    throw new GameApiError({
      provider: options.provider,
      code: 'NETWORK',
      message: `[${options.provider}] Network request failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
      cause: error,
    });
  }

  if (options.notFoundAsNull && response.status === 404) {
    return null;
  }

  if (response.status === 429) {
    throw new GameApiError({
      provider: options.provider,
      code: 'RATE_LIMITED',
      status: 429,
      message: `[${options.provider}] Rate limit exceeded (HTTP 429). Please retry later.`,
    });
  }

  if (!response.ok) {
    throw new GameApiError({
      provider: options.provider,
      code: 'HTTP',
      status: response.status,
      message: `[${options.provider}] Request failed with HTTP ${response.status}${
        response.statusText ? ` (${response.statusText})` : ''
      }.`,
    });
  }

  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new GameApiError({
      provider: options.provider,
      code: 'INVALID_RESPONSE',
      status: response.status,
      message: `[${options.provider}] Failed to parse JSON response.`,
      cause: error,
    });
  }
}

export function normalizeReleaseDate(value: unknown): string | null {
  if (typeof value === 'string') {
    return normalizeIsoReleaseDate(value);
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    // CheapShark/Steam timestamps are Unix seconds; guard against millisecond timestamps.
    const ms = value > 1e11 ? value : value * 1000;
    const parsed = new Date(ms);
    if (Number.isNaN(parsed.getTime())) return null;
    return normalizeIsoReleaseDate(parsed.toISOString().slice(0, 10));
  }

  return null;
}

export function normalizeCoverUrl(value: unknown): string | null {
  return normalizeCoverPhoto(typeof value === 'string' ? value : null);
}

export function normalizePlatformList(values: Iterable<unknown>): string[] {
  const strings: string[] = [];
  for (const raw of values) {
    if (typeof raw === 'string') strings.push(raw);
  }
  return normalizePlatforms(strings);
}

export function clampPositiveInt(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  const floored = Math.floor(value);
  if (floored < 1) return 1;
  return Math.min(floored, max);
}
