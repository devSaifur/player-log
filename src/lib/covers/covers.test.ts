import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  clearLocalGameCover,
  createCoverId,
  deleteLocalCover,
  getLocalCover,
  getLocalGameCover,
  isLocalCoverUrl,
  parseLocalCoverId,
  saveLocalCover,
  setLocalGameCover,
  subscribeCoverChanges,
  subscribeGameCoverChanges,
  toLocalCoverUrl,
} from './cover-store';
import {
  compressCoverImage,
  formatBytes,
  optimizeRawgCoverUrl,
} from './image-encoder';

describe('cover image utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('optimizes RAWG media URLs without altering non-RAWG URLs', () => {
    expect(
      optimizeRawgCoverUrl(
        'https://media.rawg.io/media/games/456/456dea5e1c7e3cd07060c14e96612001.jpg',
      ),
    ).toBe(
      'https://media.rawg.io/media/resize/640/-/games/456/456dea5e1c7e3cd07060c14e96612001.jpg',
    );
    expect(
      optimizeRawgCoverUrl(
        'https://media.rawg.io/media/resize/640/-/games/already.jpg',
      ),
    ).toBe('https://media.rawg.io/media/resize/640/-/games/already.jpg');
    expect(optimizeRawgCoverUrl('https://example.com/cover.avif')).toBe(
      'https://example.com/cover.avif',
    );
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(24 * 1024)).toBe('24 KB');
  });

  test('preserves already-compact AVIF files directly without re-encoding', async () => {
    const avifBlob = new Blob([new Uint8Array([0, 1, 2, 3, 4])], {
      type: 'image/avif',
    });

    const result = await compressCoverImage(avifBlob);
    expect(result.format).toBe('avif');
    expect(result.mimeType).toBe('image/avif');
    expect(result.bytes).toBe(5);
    expect(result.dataUrl).toMatch(/^data:image\/avif;base64,/);
  });

  test('falls back from AVIF to WebP when canvas silently outputs PNG for AVIF', async () => {
    const drawImage = vi.fn();
    const fakeBitmap = { width: 1280, height: 720, close: vi.fn() };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => fakeBitmap),
    );

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({ drawImage }),
          toBlob: (cb: (b: Blob | null) => void, mime?: string) => {
            if (mime === 'image/avif') {
              // Simulate Safari / unsupported browser silently returning PNG
              cb(new Blob(['png-bytes'], { type: 'image/png' }));
            } else if (mime === 'image/webp') {
              cb(new Blob(['webp-bytes'], { type: 'image/webp' }));
            } else {
              cb(new Blob(['jpeg-bytes'], { type: 'image/jpeg' }));
            }
          },
        } as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tag);
    }) as typeof document.createElement);

    const pngUpload = new Blob(['source-png'], { type: 'image/png' });
    const result = await compressCoverImage(pngUpload, { maxWidth: 640 });

    expect(result.format).toBe('webp');
    expect(result.mimeType).toBe('image/webp');
    expect(result.width).toBe(640);
    expect(result.height).toBe(360);
    expect(fakeBitmap.close).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
  });

  test('stores, parses, notifies, and deletes local-cover assets in storage', async () => {
    const store = createStorage({ driver: memoryDriver() });
    const id = createCoverId();
    const url = toLocalCoverUrl(id);

    expect(isLocalCoverUrl(url)).toBe(true);
    expect(parseLocalCoverId(url)).toBe(id);
    expect(parseLocalCoverId('https://example.com/a.jpg')).toBeNull();

    const changed: string[] = [];
    const unsub = subscribeCoverChanges((cid) => changed.push(cid));

    await saveLocalCover(
      {
        id,
        dataUrl: 'data:image/webp;base64,AAAA',
        mimeType: 'image/webp',
        format: 'webp',
        bytes: 1024,
        width: 400,
        height: 400,
        updatedAt: 1234,
      },
      store,
    );

    const loaded = await getLocalCover(id, store);
    expect(loaded?.dataUrl).toBe('data:image/webp;base64,AAAA');
    expect(changed).toEqual([id]);

    await deleteLocalCover(id, store);
    expect(await getLocalCover(id, store)).toBeNull();
    unsub();
  });

  test('manages per-game browser-local cover overrides without touching synced coverUrl', async () => {
    const store = createStorage({ driver: memoryDriver() });
    const notified: string[] = [];
    const unsub = subscribeGameCoverChanges((gameId) => notified.push(gameId));

    const firstId = createCoverId();
    await setLocalGameCover(
      'game-bg3',
      {
        id: firstId,
        dataUrl: 'data:image/webp;base64,FIRST',
        mimeType: 'image/webp',
        format: 'webp',
        bytes: 1200,
        width: 400,
        height: 400,
        updatedAt: 1000,
      },
      store,
    );

    expect((await getLocalGameCover('game-bg3', store))?.dataUrl).toBe(
      'data:image/webp;base64,FIRST',
    );
    expect(notified).toEqual(['game-bg3']);

    // Replacing cleans up the superseded local cover blob
    const secondId = createCoverId();
    await setLocalGameCover(
      'game-bg3',
      {
        id: secondId,
        dataUrl: 'data:image/webp;base64,SECOND',
        mimeType: 'image/webp',
        format: 'webp',
        bytes: 1400,
        width: 400,
        height: 400,
        updatedAt: 2000,
      },
      store,
    );
    expect(await getLocalCover(firstId, store)).toBeNull();
    expect((await getLocalGameCover('game-bg3', store))?.dataUrl).toBe(
      'data:image/webp;base64,SECOND',
    );

    await clearLocalGameCover('game-bg3', store);
    expect(await getLocalGameCover('game-bg3', store)).toBeNull();
    expect(await getLocalCover(secondId, store)).toBeNull();
    expect(notified).toEqual(['game-bg3', 'game-bg3', 'game-bg3']);
    unsub();
  });
});
