import { Assets, Rectangle, Texture } from 'pixi.js';
import { assetUrl } from '../game/AssetUrl';

const texturePromises = new Map<string, Promise<Texture>>();
const resolvedTextures = new Map<string, Texture>();
const sheetFramesPromises = new Map<string, Promise<Texture[] | null>>();
const resolvedSheetFrames = new Map<string, Texture[]>();
const footAnchorCache = new Map<string, number>();

const FOOT_SAMPLE_SIZE = 64;
let footSampleCanvas: HTMLCanvasElement | null = null;
let footSampleCtx: CanvasRenderingContext2D | null = null;

function getFootSampleContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!footSampleCanvas) {
    footSampleCanvas = document.createElement('canvas');
    footSampleCanvas.width = FOOT_SAMPLE_SIZE;
    footSampleCanvas.height = FOOT_SAMPLE_SIZE;
    footSampleCtx = footSampleCanvas.getContext('2d', { willReadFrequently: true });
  }
  return footSampleCtx;
}

/**
 * Measures the normalized Y coordinate (`0.72..1.0`) of the lowest visible pixel in a texture
 * so sprites with transparent bottom margins stand flush on stage pedestals instead of floating.
 */
export function getSpriteFootAnchorY(url: string, tex: Texture): number {
  const cached = footAnchorCache.get(url);
  if (cached !== undefined) return cached;

  let anchorY = 1.0;
  try {
    const res = tex.source?.resource as CanvasImageSource | undefined;
    const ctx = res ? getFootSampleContext() : null;
    if (res && ctx) {
      ctx.clearRect(0, 0, FOOT_SAMPLE_SIZE, FOOT_SAMPLE_SIZE);
      ctx.drawImage(res, 0, 0, FOOT_SAMPLE_SIZE, FOOT_SAMPLE_SIZE);
      const data = ctx.getImageData(0, 0, FOOT_SAMPLE_SIZE, FOOT_SAMPLE_SIZE).data;
      outer: for (let y = FOOT_SAMPLE_SIZE - 1; y >= Math.floor(FOOT_SAMPLE_SIZE * 0.55); y--) {
        const rowOff = y * FOOT_SAMPLE_SIZE * 4;
        for (let x = 0; x < FOOT_SAMPLE_SIZE; x++) {
          if (data[rowOff + x * 4 + 3] > 24) {
            anchorY = Math.max(0.72, Math.min(1.0, (y + 1) / FOOT_SAMPLE_SIZE));
            break outer;
          }
        }
      }
    }
  } catch {
    anchorY = 1.0;
  }
  footAnchorCache.set(url, anchorY);
  return anchorY;
}

/** Returns an already-loaded sprite texture synchronously if available in memory. */
export function getCachedSpriteTexture(publicPath: string, smoothFilter = true): Texture | null {
  const resolved = assetUrl(publicPath);
  const scaleMode = smoothFilter ? 'linear' : 'nearest';
  return resolvedTextures.get(`${resolved}|${scaleMode}`) ?? null;
}

/**
 * Loads a public 2D sprite texture through PixiJS v8 Assets cache and configures
 * crisp nearest-neighbor or smooth linear filtering on its TextureSource.
 */
export function loadCrispSpriteTexture(publicPath: string, smoothFilter = true): Promise<Texture> {
  const resolved = assetUrl(publicPath);
  const scaleMode = smoothFilter ? 'linear' : 'nearest';
  const cacheKey = `${resolved}|${scaleMode}`;

  const existing = texturePromises.get(cacheKey);
  if (existing) return existing;

  const promise = Assets.load<Texture>({
    src: resolved,
    data: {
      scaleMode,
      autoGenerateMipmaps: smoothFilter,
      maxAnisotropy: smoothFilter ? 8 : 1,
    },
  }).then((tex) => {
    if (tex?.source) {
      tex.source.scaleMode = scaleMode;
      if (smoothFilter) {
        tex.source.autoGenerateMipmaps = true;
        if (tex.source.style) {
          tex.source.style.maxAnisotropy = 8;
          tex.source.style.update();
        }
        tex.source.updateMipmaps();
      }
    }
    if (tex) {
      resolvedTextures.set(cacheKey, tex);
    }
    return tex;
  });

  texturePromises.set(cacheKey, promise);
  return promise;
}

/** Preloads a list of public asset URLs via PixiJS Assets cache without blocking render. */
export async function preloadSpriteTextures(publicPaths: readonly string[], smoothFilter = true): Promise<void> {
  await Promise.allSettled(publicPaths.map((p) => loadCrispSpriteTexture(p, smoothFilter)));
}

function makeSheetCacheKey(publicPath: string, cols: number, rows: number, smoothFilter: boolean): string {
  const resolved = assetUrl(publicPath);
  const scaleMode = smoothFilter ? 'linear' : 'nearest';
  return `${resolved}|${cols}x${rows}|${scaleMode}`;
}

/** Returns already-sliced sprite sheet frame textures synchronously if cached in memory. */
export function getCachedSpriteSheetFrames(
  publicPath: string,
  cols: number,
  rows: number,
  smoothFilter = true
): Texture[] | null {
  return resolvedSheetFrames.get(makeSheetCacheKey(publicPath, cols, rows, smoothFilter)) ?? null;
}

/**
 * Loads a public grid sprite sheet (`cols x rows`) and slices it row-major into reusable PixiJS `Texture` frames.
 */
export function loadSpriteSheetFrames(
  publicPath: string,
  cols: number,
  rows: number,
  smoothFilter = true
): Promise<Texture[] | null> {
  const cacheKey = makeSheetCacheKey(publicPath, cols, rows, smoothFilter);
  const cached = resolvedSheetFrames.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const pending = sheetFramesPromises.get(cacheKey);
  if (pending) return pending;

  const promise = loadCrispSpriteTexture(publicPath, smoothFilter)
    .then((tex) => {
      if (!tex?.source || tex.width < cols || tex.height < rows) {
        return null;
      }
      const cellW = Math.floor(tex.width / cols);
      const cellH = Math.floor(tex.height / rows);
      const frames: Texture[] = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          frames.push(
            new Texture({
              source: tex.source,
              frame: new Rectangle(col * cellW, row * cellH, cellW, cellH),
            })
          );
        }
      }
      resolvedSheetFrames.set(cacheKey, frames);
      return frames;
    })
    .catch(() => null);

  sheetFramesPromises.set(cacheKey, promise);
  return promise;
}
