export type EncodedCoverFormat = 'avif' | 'webp' | 'jpeg';

export interface EncodedCoverResult {
  dataUrl: string;
  mimeType: string;
  format: EncodedCoverFormat;
  bytes: number;
  width: number;
  height: number;
}

export interface CompressCoverOptions {
  /** Maximum width in pixels while maintaining aspect ratio. Default: 640. */
  maxWidth?: number;
  /** Maximum height in pixels while maintaining aspect ratio. Default: 640. */
  maxHeight?: number;
  /** Max byte size to allow passing through an already-AVIF file untouched. Default: 120 KB. */
  avifPassthroughMaxBytes?: number;
  /** Target quality for AVIF encoding (0..1). Default: 0.72. */
  avifQuality?: number;
  /** Target quality for WebP encoding (0..1). Default: 0.8. */
  webpQuality?: number;
  /** Target quality for JPEG fallback encoding (0..1). Default: 0.82. */
  jpegQuality?: number;
}

export const DEFAULT_COVER_MAX_WIDTH = 640;
export const DEFAULT_COVER_MAX_HEIGHT = 640;
export const DEFAULT_AVIF_PASSTHROUGH_BYTES = 120 * 1024;

/**
 * Rewrites large RAWG `media.rawg.io` image URLs to RAWG's built-in resized CDN
 * path (`/media/resize/640/-/...`) so covers load quickly and use a fraction of
 * the bandwidth without requiring any image proxy server.
 */
export function optimizeRawgCoverUrl(url: string, width: number = 640): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname !== 'media.rawg.io') return trimmed;
    if (parsed.pathname.startsWith('/media/resize/')) return trimmed;
    if (parsed.pathname.startsWith('/media/crop/')) return trimmed;
    if (
      parsed.pathname.startsWith('/media/games/') ||
      parsed.pathname.startsWith('/media/screenshots/')
    ) {
      const rest = parsed.pathname.slice('/media/'.length);
      parsed.pathname = `/media/resize/${width}/-/${rest}`;
      return parsed.toString();
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image blob as data URL.'));
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error('Failed to read image blob.'));
    reader.readAsDataURL(blob);
  });
}

function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: maxWidth, height: maxHeight };
  }
  const scale = Math.min(1, maxWidth / srcWidth, maxHeight / srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function decodeImageSource(
  blob: Blob,
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to decode cover image.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Compresses a user-selected cover image right in the browser with zero server
 * dependencies using a progressive `AVIF -> WebP -> JPEG` format cascade.
 *
 * - If the file is already a small AVIF (<= 120 KB), preserves it untouched.
 * - Verifies `blob.type` after every `canvas.toBlob()` call so browsers that
 *   silently fall back to `image/png` never bloat storage.
 */
export async function compressCoverImage(
  input: Blob,
  options: CompressCoverOptions = {},
): Promise<EncodedCoverResult> {
  const maxWidth = options.maxWidth ?? DEFAULT_COVER_MAX_WIDTH;
  const maxHeight = options.maxHeight ?? DEFAULT_COVER_MAX_HEIGHT;
  const passthroughLimit =
    options.avifPassthroughMaxBytes ?? DEFAULT_AVIF_PASSTHROUGH_BYTES;

  // Preserve already-compact AVIF uploads directly
  if (input.type === 'image/avif' && input.size > 0 && input.size <= passthroughLimit) {
    const dataUrl = await blobToDataUrl(input);
    return {
      dataUrl,
      mimeType: 'image/avif',
      format: 'avif',
      bytes: input.size,
      width: 0,
      height: 0,
    };
  }

  const decoded = await decodeImageSource(input);
  try {
    const { width, height } = computeTargetDimensions(
      decoded.width,
      decoded.height,
      maxWidth,
      maxHeight,
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser.');
    }
    decoded.draw(ctx, width, height);

    const attempts: {
      mime: string;
      format: EncodedCoverFormat;
      quality: number;
    }[] = [
      {
        mime: 'image/avif',
        format: 'avif',
        quality: options.avifQuality ?? 0.72,
      },
      {
        mime: 'image/webp',
        format: 'webp',
        quality: options.webpQuality ?? 0.8,
      },
      {
        mime: 'image/jpeg',
        format: 'jpeg',
        quality: options.jpegQuality ?? 0.82,
      },
    ];

    let chosenBlob: Blob | null = null;
    let chosenFormat: EncodedCoverFormat = 'jpeg';

    for (const attempt of attempts) {
      const candidate = await canvasToBlob(canvas, attempt.mime, attempt.quality);
      // Guard against the HTML spec's silent fallback to image/png
      if (candidate && candidate.type === attempt.mime && candidate.size > 0) {
        chosenBlob = candidate;
        chosenFormat = attempt.format;
        break;
      }
    }

    if (!chosenBlob) {
      const fallback = await canvasToBlob(canvas, 'image/jpeg', 0.82);
      if (!fallback) {
        throw new Error('Browser failed to encode cover image.');
      }
      chosenBlob = fallback;
      chosenFormat = fallback.type === 'image/webp' ? 'webp' : 'jpeg';
    }

    const dataUrl = await blobToDataUrl(chosenBlob);
    return {
      dataUrl,
      mimeType: chosenBlob.type || `image/${chosenFormat}`,
      format: chosenFormat,
      bytes: chosenBlob.size,
      width,
      height,
    };
  } finally {
    decoded.cleanup();
  }
}
