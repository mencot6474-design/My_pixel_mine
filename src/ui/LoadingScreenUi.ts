import type { SceneMode } from '../game/StageContract';

/** Returns user-facing loading screen title & hint for each scene mode. */
export function getModeLoadingLabels(mode: SceneMode): { phase: string; tip: string } {
  switch (mode) {
    case 'shop':
      return { phase: 'Entering Cavern Plaza...', tip: 'Loading shop stalls, Omega pedestals & roaming Chibis...' };
    case 'altar':
      return { phase: 'Entering Enchant Altar...', tip: 'Loading celestial zodiac wheel & enchant medallions...' };
    case 'fusion':
      return { phase: 'Entering Synchro Chamber...', tip: 'Loading fusion conduits, crystal core & recipes...' };
    case 'tower':
      return { phase: 'Entering Gem Tower...', tip: 'Loading tower hall, deployed squad & wave ores...' };
    case 'omega':
      return { phase: 'Entering Omega Sanctum...', tip: 'Loading Omega Boss, combat squad & arena...' };
    case 'rift':
      return { phase: 'Entering Dimensional Rift...', tip: 'Loading Anomaly Boss, rift portal & combat squad...' };
    case 'mine':
    default:
      return { phase: 'Loading Mine Stage...', tip: 'Loading world backdrop, Chibi miners & ore pit...' };
  }
}

/** Clamps loading progress cleanly into [0, 1] without moving backwards. */
export function clampLoadingProgress(next01: number, prev01 = 0): number {
  const safePrev = Number.isFinite(prev01) ? Math.max(0, Math.min(1, prev01)) : 0;
  if (!Number.isFinite(next01)) return safePrev;
  return Math.max(safePrev, Math.max(0, Math.min(1, next01)));
}

/** Resolves once document fonts finish loading, bounded safely so offline fonts never stall boot. */
export async function waitForDocumentFonts(timeoutMs = 2500): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.ready) {
    return;
  }
  await Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/** Resolves once all currently mounted <img> elements inside a container have loaded and decoded. */
export async function waitForRenderedHudImages(
  root: ParentNode | null | undefined,
  timeoutMs = 4500
): Promise<void> {
  if (typeof document === 'undefined' || !root || typeof root.querySelectorAll !== 'function') {
    return;
  }
  const images = Array.from(root.querySelectorAll('img')) as HTMLImageElement[];
  if (images.length === 0) return;

  const waitOne = async (img: HTMLImageElement): Promise<void> => {
    if (!img.complete) {
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          img.removeEventListener('load', done);
          img.removeEventListener('error', done);
          resolve();
        };
        const timer = setTimeout(done, timeoutMs);
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    }
    if (img.naturalWidth > 0 && typeof img.decode === 'function') {
      await Promise.race([
        img.decode().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, Math.min(1500, timeoutMs))),
      ]);
    }
  };

  await Promise.race([
    Promise.allSettled(images.map((img) => waitOne(img))).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/** Waits for N browser animation frames so DOM styles and canvas compositing finish painting. */
export async function waitForAnimationFrames(count = 2, timeoutMs = 1000): Promise<void> {
  if (typeof requestAnimationFrame !== 'function') return;
  const target = Math.max(1, Math.round(count));
  await Promise.race([
    new Promise<void>((resolve) => {
      let left = target;
      const tick = () => {
        left -= 1;
        if (left <= 0) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Controls the pre-render HTML loading overlay (`#mamLoadingScreen`) until fonts,
 * PixiJS 2D stage, HUD icons, and initial live frames are completely rendered.
 */
export class LoadingScreenController {
  private readonly doc: Document | null;
  private readonly root: HTMLElement | null;
  private readonly fillEl: HTMLElement | null;
  private readonly pctEl: HTMLElement | null;
  private readonly phaseEl: HTMLElement | null;
  private readonly tipEl: HTMLElement | null;
  private progress01 = 0.06;
  private dismissed = false;
  private dismissToken = 0;
  private openedAtMs = Date.now();

  constructor(doc: Document | null = typeof document !== 'undefined' ? document : null) {
    this.doc = doc;
    this.root = doc?.getElementById('mamLoadingScreen') ?? null;
    this.fillEl = doc?.getElementById('mamLoadingBarFill') ?? null;
    this.pctEl = doc?.getElementById('mamLoadingPercent') ?? null;
    this.phaseEl = doc?.getElementById('mamLoadingPhase') ?? null;
    this.tipEl = doc?.getElementById('mamLoadingTip') ?? null;
  }

  public getProgress(): number {
    return this.progress01;
  }

  public isDismissed(): boolean {
    return this.dismissed;
  }

  /** Re-displays `#mamLoadingScreen` immediately during mode or world transitions until rendering finishes. */
  public reopen(phaseText = 'Loading scene...', tipText?: string): void {
    this.dismissToken += 1;
    this.dismissed = false;
    this.progress01 = 0.08;
    this.openedAtMs = Date.now();

    if (this.fillEl) {
      this.fillEl.style.width = '8%';
    }
    if (this.pctEl) {
      this.pctEl.textContent = '8%';
    }
    if (this.phaseEl) {
      this.phaseEl.textContent = phaseText;
    }
    if (tipText && this.tipEl) {
      this.tipEl.textContent = tipText;
    }
    if (this.root) {
      this.root.classList?.remove?.('is-done');
      if (this.doc?.body && typeof this.doc.body.appendChild === 'function' && !this.root.isConnected) {
        this.doc.body.appendChild(this.root);
      }
    }
  }

  public setProgress(next01: number, phaseText?: string): void {
    if (this.dismissed) return;
    const isStaleStep = Number.isFinite(next01) && next01 < this.progress01;
    this.progress01 = clampLoadingProgress(next01, this.progress01);
    const pct = Math.round(this.progress01 * 100);
    if (this.fillEl) {
      this.fillEl.style.width = `${pct}%`;
    }
    if (this.pctEl) {
      this.pctEl.textContent = `${pct}%`;
    }
    if (!isStaleStep && phaseText && this.phaseEl) {
      this.phaseEl.textContent = phaseText;
    }
  }

  public async completeAndDismiss(finalText = 'Ready!'): Promise<void> {
    if (this.dismissed) return;
    const myToken = this.dismissToken;
    this.setProgress(1, finalText);
    this.dismissed = true;

    const root = this.root;
    if (!root) return;

    const elapsedMs = Date.now() - this.openedAtMs;
    const holdMs = elapsedMs < 180 ? 45 : 90;
    await new Promise<void>((resolve) => setTimeout(resolve, holdMs));
    if (this.dismissToken !== myToken) return;

    root.classList.add('is-done');
    await new Promise<void>((resolve) => {
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        clearTimeout(timer);
        if (this.dismissToken === myToken) {
          root.remove();
        }
        resolve();
      };
      const timer = setTimeout(cleanup, 340);
      root.addEventListener('transitionend', cleanup, { once: true });
    });
  }
}
