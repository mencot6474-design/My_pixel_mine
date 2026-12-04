import { Application, Container, type Ticker } from 'pixi.js';
import type { FpsCap, GraphicsQuality } from '../game/GameSettings';

export const VIRTUAL_STAGE_W = 1280;
export const VIRTUAL_STAGE_H = 720;
/** Minimum virtual stage height kept visible on wide landscape screens so Chibis, Rift, Chest & Pit never crop. */
export const SAFE_STAGE_H = 515;

export interface StageViewportTransform {
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Computes crisp DPR capped cleanly per preset without dropping below 1.0 on HiDPI. */
export function computePixiResolution(
  quality: GraphicsQuality,
  devicePixelRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
): number {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  if (quality === 'low') return Math.min(safeDpr, 1.5);
  if (quality === 'medium') return Math.min(safeDpr, 1.75);
  return Math.min(safeDpr, 2);
}

/**
 * Owns the PixiJS v8 Application lifecycle, layered root containers,
 * responsive virtual-coordinate viewport scaling, and pause/FPS controls.
 */
export class PixiAppHost {
  public readonly app = new Application();
  public readonly worldLayer = new Container();
  public readonly bgLayer = new Container();
  public readonly propLayer = new Container();
  public readonly pedestalLayer = new Container();
  public readonly pitLayer = new Container();
  public readonly vfxLayer = new Container();

  private backdropImg: HTMLImageElement | null = null;
  private backdropUrl = '';
  private backdropVisible = false;

  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private renderedFrames = 0;
  private frameWaiters: Array<{ target: number; resolve: () => void }> = [];
  private destroyed = false;
  private adPaused = false;
  private pageHidden = false;
  private fpsCap: FpsCap = 60;
  private quality: GraphicsQuality = 'high';
  private viewport: StageViewportTransform = {
    width: VIRTUAL_STAGE_W,
    height: VIRTUAL_STAGE_H,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };
  private resizeObserver: ResizeObserver | null = null;
  private onStep: ((dtSec: number) => void) | null = null;

  constructor(private readonly mountEl: HTMLElement) {
    this.worldLayer.sortableChildren = true;
    this.pedestalLayer.sortableChildren = true;
    this.pitLayer.sortableChildren = true;
    this.worldLayer.addChild(
      this.bgLayer,
      this.propLayer,
      this.pedestalLayer,
      this.pitLayer,
      this.vfxLayer
    );
    this.app.stage.addChild(this.worldLayer);
  }

  public async init(onStep: (dtSec: number) => void, initialQuality: GraphicsQuality = 'high'): Promise<void> {
    if (this.initialized || this.destroyed) return;
    this.onStep = onStep;
    this.quality = initialQuality;
    if (typeof document === 'undefined') return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      await this.app.init({
        resizeTo: this.mountEl,
        resolution: computePixiResolution(this.quality),
        autoDensity: true,
        antialias: false,
        roundPixels: false,
        backgroundAlpha: 0,
        powerPreference: 'high-performance',
      });

      if (this.destroyed) {
        this.app.destroy({ removeView: true }, { children: true });
        return;
      }

      this.initialized = true;
      this.app.canvas.style.display = 'block';
      this.app.canvas.style.width = '100%';
      this.app.canvas.style.height = '100%';
      this.mountEl.appendChild(this.app.canvas);

      this.syncViewportLayout();
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.syncViewportLayout());
        this.resizeObserver.observe(this.mountEl);
      }

      // PixiJS truncates (currentTime - _lastFrame | 0), so maxFPS=60 drops 16ms VSync ticks; 0 uses native 60Hz VSync cleanly.
      this.app.ticker.maxFPS = this.fpsCap >= 60 ? 0 : this.fpsCap;
      this.app.ticker.add(this.handleTick);
    })();

    return this.initPromise;
  }

  /** Resolves once initial PixiJS WebGL/Canvas setup completes (no-op in headless/test environments). */
  public async whenInitialized(timeoutMs = 12000): Promise<void> {
    if (this.initialized || this.destroyed || typeof document === 'undefined') return;
    const pending = this.initPromise;
    if (!pending) return;
    await Promise.race([
      pending.catch(() => {}),
      new Promise<void>((resolve) => {
        setTimeout(resolve, timeoutMs);
      }),
    ]);
  }

  private flushFrameWaiters(): void {
    if (this.frameWaiters.length === 0) return;
    const remaining: Array<{ target: number; resolve: () => void }> = [];
    for (const waiter of this.frameWaiters) {
      if (this.destroyed || this.renderedFrames >= waiter.target) {
        waiter.resolve();
      } else {
        remaining.push(waiter);
      }
    }
    this.frameWaiters = remaining;
  }

  /** Flushes an immediate render pass and resolves after N live ticker ticks (or RAF timeout fallback). */
  public async waitForFrames(count = 2, timeoutMs = 2500): Promise<void> {
    if (this.destroyed || typeof document === 'undefined') return;
    await this.whenInitialized();
    if (this.destroyed || !this.initialized) return;

    try {
      this.app.render();
    } catch {
      // Safe fallback if renderer is paused/headless
    }

    if (this.adPaused || this.pageHidden || typeof requestAnimationFrame !== 'function') {
      await new Promise<void>((resolve) => {
        if (typeof requestAnimationFrame !== 'function') {
          resolve();
          return;
        }
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      return;
    }

    const targetFrame = this.renderedFrames + Math.max(1, Math.round(count));
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.frameWaiters.push({ target: targetFrame, resolve: done });
    });
  }

  /** Waits for the visible DOM backdrop <img> (if active) to finish network load and decode. */
  public async waitForBackdropReady(timeoutMs = 6000): Promise<void> {
    const img = this.backdropImg;
    if (this.destroyed || !this.backdropVisible || !img || !this.backdropUrl || typeof document === 'undefined') {
      return;
    }

    if (!img.complete) {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          img.removeEventListener('load', finish);
          img.removeEventListener('error', finish);
          resolve();
        };
        const timer = setTimeout(finish, timeoutMs);
        img.addEventListener('load', finish, { once: true });
        img.addEventListener('error', finish, { once: true });
      });
    }

    if (!this.destroyed && img.naturalWidth > 0 && typeof img.decode === 'function') {
      await Promise.race([
        img.decode().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, Math.min(2000, timeoutMs))),
      ]);
    }
  }

  private readonly handleTick = (ticker: Ticker): void => {
    if (this.destroyed || this.adPaused || this.pageHidden) return;
    const dtSec = Math.min(0.1, Math.max(0.0001, ticker.deltaMS / 1000));
    this.onStep?.(dtSec);
    this.renderedFrames++;
    this.flushFrameWaiters();
  };

  public syncViewportLayout(): StageViewportTransform {
    const w = Math.max(1, this.mountEl.clientWidth || (this.initialized ? this.app.screen.width : VIRTUAL_STAGE_W));
    const h = Math.max(1, this.mountEl.clientHeight || (this.initialized ? this.app.screen.height : VIRTUAL_STAGE_H));
    const containScale = Math.min(w / VIRTUAL_STAGE_W, h / VIRTUAL_STAGE_H);
    const isWide = w / h > VIRTUAL_STAGE_W / VIRTUAL_STAGE_H;
    // Expand landscape viewports to flush-fill left/right edges while capping vertical crop to protect SAFE_STAGE_H
    const scale = isWide ? Math.min(w / VIRTUAL_STAGE_W, h / SAFE_STAGE_H) : containScale;
    const offsetX = (w - VIRTUAL_STAGE_W * scale) * 0.5;
    const offsetY = (h - VIRTUAL_STAGE_H * scale) * 0.5;

    this.viewport = { width: w, height: h, scale, offsetX, offsetY };
    this.worldLayer.position.set(offsetX, offsetY);
    this.worldLayer.scale.set(scale);
    this.syncBackdropElementLayout();
    return this.viewport;
  }

  private syncBackdropElementLayout(): void {
    if (!this.backdropImg) return;
    const { scale, offsetX, offsetY } = this.viewport;
    this.backdropImg.style.width = `${VIRTUAL_STAGE_W * scale}px`;
    this.backdropImg.style.height = `${VIRTUAL_STAGE_H * scale}px`;
    this.backdropImg.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
  }

  /** Displays a static illustrated world backdrop on a GPU-composited DOM img behind the transparent canvas. */
  public setBackdropImage(url: string | null, visible: boolean): void {
    const nextVisible = Boolean(visible && url);
    if (!nextVisible && !this.backdropImg) return;
    if (typeof document === 'undefined' || typeof this.mountEl.insertBefore !== 'function') return;

    if (!this.backdropImg) {
      const img = document.createElement('img');
      img.className = 'mam-stage-backdrop';
      img.alt = '';
      img.decoding = 'async';
      img.setAttribute('aria-hidden', 'true');
      this.mountEl.insertBefore(
        img,
        this.initialized && this.app.canvas ? this.app.canvas : this.mountEl.firstChild
      );
      this.backdropImg = img;
      this.syncBackdropElementLayout();
    }

    if (url && this.backdropUrl !== url) {
      this.backdropUrl = url;
      this.backdropImg.src = url;
    }
    if (this.backdropVisible !== nextVisible) {
      this.backdropVisible = nextVisible;
      this.backdropImg.style.display = nextVisible ? 'block' : 'none';
    }
  }

  public getViewport(): StageViewportTransform {
    return this.viewport;
  }

  /** Converts virtual 1280x720 world coordinates into client-relative viewport pixels for DOM HUD anchors. */
  public worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: this.viewport.offsetX + wx * this.viewport.scale,
      y: this.viewport.offsetY + wy * this.viewport.scale,
    };
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    if (!this.initialized) return;
    this.app.renderer.resolution = computePixiResolution(quality);
    this.app.resize();
    this.syncViewportLayout();
  }

  public setFpsCap(cap: FpsCap): void {
    this.fpsCap = cap;
    if (this.initialized) {
      this.app.ticker.maxFPS = cap >= 60 ? 0 : cap;
    }
  }

  public setAdPaused(paused: boolean): void {
    this.adPaused = paused;
    this.syncTickerPause();
  }

  public setPageHidden(hidden: boolean): void {
    this.pageHidden = hidden;
    this.syncTickerPause();
  }

  private syncTickerPause(): void {
    if (!this.initialized) return;
    if (this.adPaused || this.pageHidden) {
      this.app.ticker.stop();
    } else if (!this.app.ticker.started) {
      this.app.ticker.start();
    }
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.flushFrameWaiters();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.backdropImg) {
      this.backdropImg.remove();
      this.backdropImg = null;
    }
    if (this.initialized) {
      this.app.ticker.remove(this.handleTick);
      this.app.destroy({ removeView: true }, { children: true });
    }
  }
}
