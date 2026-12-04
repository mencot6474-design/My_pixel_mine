import { audio } from '../audio/AudioManager';
import { assetUrl } from '../game/AssetUrl';
import { ChibiDef, getChibiById } from '../game/ChibiCatalog';
import { gameSettings } from '../game/GameSettings';
import { fmtInt, fmtShort } from '../game/NumberFormat';
import { getPremiumShopItemByChibiId, PREMIUM_SHOP_ITEMS, PremiumShopItemDef } from '../game/PremiumShopData';
import { CutsceneBackdrop2D } from './CutsceneBackdrop2D';
import { renderRarityBadgeHtml } from './HudShared';

export interface TwinSummonCutsceneState {
  chibiId: string;
  ownedCount: number;
  phase: 'animating' | 'confirm';
}

interface TwinCutscenePalette {
  colorA: string;
  colorB: string;
  ribbonClass: string;
}

const IMPACT_AT_SEC = 1.05;
const COLOR_POP_AT_SEC = 1.62;
const CONFIRM_AT_SEC = 2.7;

const TWIN_CUTSCENE_PALETTES: Record<string, TwinCutscenePalette> = {
  'yukikage-twins': { colorA: '#38bdf8', colorB: '#f472b6', ribbonClass: 'text-[#38bdf8]' },
  'halcyon-twins': { colorA: '#22d3ee', colorB: '#fde047', ribbonClass: 'text-[#22d3ee]' },
  'nocturne-twins': { colorA: '#a855f7', colorB: '#f8fafc', ribbonClass: 'text-[#c084fc]' },
  'lullaby-twins': { colorA: '#f472b6', colorB: '#a855f7', ribbonClass: 'text-[#f472b6]' },
  'clockwork-twins': { colorA: '#f59e0b', colorB: '#2dd4bf', ribbonClass: 'text-[#fbbf24]' },
  'paradox-twins': { colorA: '#fbbf24', colorB: '#ef4444', ribbonClass: 'text-[#fbbf24]' },
  'crimson-tarot-witch': { colorA: '#e11d48', colorB: '#f3d184', ribbonClass: 'text-[#fb7185]' },
  'gilded-chain-noble': { colorA: '#eab308', colorB: '#fef3c7', ribbonClass: 'text-[#fde047]' },
  'crimson-clock-marshal': { colorA: '#a855f7', colorB: '#f43f5e', ribbonClass: 'text-[#e879f9]' },
};

const DEFAULT_TWIN_PALETTE: TwinCutscenePalette = {
  colorA: '#38bdf8',
  colorB: '#f472b6',
  ribbonClass: 'text-[#38bdf8]',
};

export function getTwinCutscenePalette(chibiId: string): TwinCutscenePalette {
  return TWIN_CUTSCENE_PALETTES[chibiId] ?? DEFAULT_TWIN_PALETTE;
}

/** Builds the fullscreen anime splash hero (silhouette -> color) + confirmation UI HTML for TWIN purchases. */
export function buildTwinFullscreenRevealDomHtml(
  cs: TwinSummonCutsceneState,
  item: PremiumShopItemDef,
  chibi: ChibiDef | undefined,
  effectiveBaseDps?: number
): string {
  const displayBaseDps = effectiveBaseDps ?? chibi?.baseDps ?? 0;
  const poseSrc = chibi ? assetUrl(chibi.poses.pose) : '';
  const chibiName = chibi?.name ?? item.chibiId;
  const isNovel = item.rarity === 'novel';
  const badgeHtml = renderRarityBadgeHtml(item.rarity, 'is-compact !ml-0');
  const costLabel =
    item.currency === 'gems'
      ? `${fmtInt(item.gemCost ?? 0)} Gems`
      : `${fmtInt(item.coinCost ?? 0)} Spire Coins`;

  const passiveTiles: { label: string; val: string; bg: string; text: string }[] = [];
  if (item.teamDmgPct > 0) {
    passiveTiles.push({
      label: 'TEAM DMG',
      val: `+${Math.round(item.teamDmgPct * 100)}%`,
      bg: 'bg-[#fee2e2]',
      text: 'text-[#b91c1c]',
    });
  }
  if (item.oreDropPct > 0) {
    passiveTiles.push({
      label: 'DROP ORE',
      val: `+${Math.round(item.oreDropPct * 100)}%`,
      bg: 'bg-[#e0f2fe]',
      text: 'text-[#0369a1]',
    });
  }
  if (item.oreSellPct > 0) {
    passiveTiles.push({
      label: 'SELL ORE',
      val: `+${Math.round(item.oreSellPct * 100)}%`,
      bg: 'bg-[#dcfce7]',
      text: 'text-[#15803d]',
    });
  }
  passiveTiles.push({
    label: 'OWNED',
    val: `×${fmtInt(cs.ownedCount)}`,
    bg: 'bg-[#fae8ff]',
    text: 'text-[#a21caf]',
  });

  const passiveChips = passiveTiles
    .map(
      (p) => `
        <div class="px-2.5 py-1.5 rounded-xl border-2 border-[#14111d] ${p.bg} flex flex-col items-center">
          <span class="text-[9.5px] font-black tracking-wider text-[#475569]">${p.label}</span>
          <span class="text-[14px] font-black tabular-nums ${p.text}">${p.val}</span>
        </div>
      `
    )
    .join('');

  return `
    <div class="relative z-10 w-full h-full flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      <div class="pointer-events-none hidden fixed inset-0 z-20 bg-[#e0f2fe] mam-omega-flash-veil" data-twin-fs-flash="true"></div>

      <div class="w-full flex items-center justify-between gap-2 relative z-30">
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border-2 border-[#38bdf8]/70 bg-[#0b1026]/85 text-[#7dd3fc] text-[11px] font-black tracking-[0.14em] uppercase">
          <span class="w-2 h-2 rounded-full bg-[#f472b6] animate-ping"></span>
          <span>${isNovel ? 'NOVEL EDITION // PREMIUM SUMMON' : 'TWIN RESONANCE // PREMIUM SUMMON'}</span>
        </div>
        <button
          type="button"
          class="pointer-events-auto px-3.5 py-1.5 rounded-xl border-2 border-[#14111d] bg-[#f0f9ff] hover:bg-[#bae6fd] text-[#14111d] text-[12px] font-black cursor-pointer transition-transform hover:scale-95 ${
            cs.phase === 'confirm' ? 'hidden' : ''
          }"
          data-twin-cutscene-skip="true"
        >SKIP &gt;&gt;</button>
      </div>

      <div class="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 overflow-y-auto mam-no-scrollbar py-2 relative z-[25]">
        <div class="hidden flex-col items-center gap-2.5" data-twin-fs-hero="true">
          ${
            poseSrc
              ? `<div class="mam-omega-hero-slam relative w-[200px] h-[200px] sm:w-[250px] sm:h-[250px] flex items-center justify-center">
                  <img
                    src="${poseSrc}"
                    alt=""
                    aria-hidden="true"
                    data-twin-fs-sil="true"
                    class="absolute inset-0 w-full h-full object-contain brightness-0 invert-[0.06] drop-shadow-[0_0_26px_rgba(56,189,248,0.95)]"
                  />
                  <img
                    src="${poseSrc}"
                    alt="${chibiName}"
                    data-twin-fs-color="true"
                    class="hidden relative w-full h-full object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)]"
                  />
                </div>`
              : ''
          }
          <div class="hidden mam-omega-banner-sweep px-6 py-2 rounded-2xl border-[3px] border-[#14111d] bg-[#f0f9ff] items-center gap-3 flex-wrap justify-center" data-twin-fs-banner="true">
            ${badgeHtml}
            <span class="text-[22px] sm:text-[28px] font-black italic tracking-tight uppercase text-[#14111d] leading-none">${chibiName}</span>
            <span class="px-2.5 py-0.5 rounded-lg border-2 border-[#14111d] bg-gradient-to-r from-[#38bdf8] to-[#f472b6] text-white text-[12px] font-black tracking-wider">
              ${cs.ownedCount <= 1 ? (isNovel ? 'NEW EDITION!' : 'NEW DUO!') : `OWNED ×${fmtInt(cs.ownedCount)}`}
            </span>
          </div>
        </div>

        <div
          class="${
            cs.phase === 'confirm' ? 'flex' : 'hidden'
          } mam-omega-confirm-rise pointer-events-auto w-[min(470px,100%)] rounded-2xl border-[3.5px] border-[#14111d] bg-[#f0f9ff] p-4 flex-col items-center text-center gap-2.5"
          data-twin-confirm="true"
          role="dialog"
          aria-label="Twin Summon Confirmation"
        >
          <div class="flex items-center gap-2 flex-wrap justify-center">
            <span class="mam-pill rounded-full bg-[#e0f2fe] text-[#0369a1] tracking-wider uppercase">
              ✦ ${item.titleTag} ✦
            </span>
            ${chibi ? `<span class="mam-pill-xs bg-white text-[#b45309] border-[1.5px] border-[#14111d]">⚡ ${fmtShort(displayBaseDps)}/s Base</span>` : ''}
          </div>
          <div class="w-full grid grid-cols-3 gap-2">${passiveChips}</div>
          <div class="text-[11.5px] font-black text-[#0369a1] leading-snug">
            Added to your Hotbar &amp; Inventory! Equip on a Mine Plot to activate Dual Passives.
          </div>
          <button
            type="button"
            class="mam-sheen-hover relative overflow-hidden w-full py-2.5 px-5 rounded-xl border-[2.5px] border-[#14111d] bg-[#2ee59d] hover:bg-[#4ade80] text-[#14111d] text-[14.5px] font-black uppercase tracking-wider cursor-pointer transition-transform duration-150 hover:scale-[0.98] active:scale-[0.95]"
            data-twin-confirm-close="true"
          >
            Confirm &amp; Collect
          </button>
        </div>
      </div>

      <div class="text-center text-[11px] font-black tracking-[0.16em] uppercase text-[#bae6fd]/75 relative z-[25]" data-twin-fs-caption="true">
        ${
          cs.phase === 'confirm'
            ? `${chibiName} Ready for Deployment`
            : `Synchronizing ${costLabel} Resonance...`
        }
      </div>
    </div>
  `;
}

/**
 * Owns the full-viewport (`fixed inset-0`) Three.js GLSL Cyber-Prism / Binary Star cutscene
 * played when purchasing a TWIN duo from the Premium Shop.
 */
export class TwinSummonCutsceneController {
  private layerEl: HTMLElement | null = null;
  private state: TwinSummonCutsceneState | null = null;
  private rafId = 0;
  private elapsedSec = 0;
  private lastFrameMs = 0;
  private orbitCueFired = false;
  private impactCueFired = false;
  private colorCueFired = false;
  private onConfirmHandler: (() => void) | null = null;
  private effectiveBaseDps: number | undefined;

  private backdrop2d: CutsceneBackdrop2D | null = null;

  public getState(): TwinSummonCutsceneState | null {
    return this.state;
  }

  public start(
    chibiId: string,
    ownedCount: number,
    onConfirm: () => void,
    effectiveBaseDps?: number
  ): void {
    this.clear();
    const item = getPremiumShopItemByChibiId(chibiId) ?? PREMIUM_SHOP_ITEMS[0];
    if (!item) {
      onConfirm();
      return;
    }
    this.state = { chibiId: item.chibiId, ownedCount, phase: 'animating' };
    this.onConfirmHandler = onConfirm;
    this.effectiveBaseDps = effectiveBaseDps;
    this.elapsedSec = 0;
    this.lastFrameMs = 0;
    this.orbitCueFired = false;
    this.impactCueFired = false;
    this.colorCueFired = false;

    audio.playSfx('ui-open');
    this.mountFullscreenDom(item);
    this.startLoop();
  }

  public skipToConfirm(): void {
    if (!this.state) return;
    if (this.state.phase !== 'confirm') {
      this.state = { ...this.state, phase: 'confirm' };
      this.elapsedSec = Math.max(this.elapsedSec, CONFIRM_AT_SEC);
      audio.playCrystalChord('perfect');
      this.syncSilhouettePhase(true);
      this.syncConfirmDom();
    }
  }

  public clear(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.backdrop2d?.dispose();
    this.backdrop2d = null;

    if (this.layerEl) {
      this.layerEl.remove();
      this.layerEl = null;
    }
    if (typeof document !== 'undefined' && document.body?.dataset.fullscreenCutscene) {
      delete document.body.dataset.fullscreenCutscene;
    }
    this.state = null;
    this.onConfirmHandler = null;
    this.effectiveBaseDps = undefined;
  }

  private getCutsceneDpr(): number {
    const q = gameSettings.get().graphicsQuality;
    const cap = q === 'low' ? 1.0 : q === 'medium' ? 1.5 : 2.0;
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  private mountFullscreenDom(item: PremiumShopItemDef): void {
    if (typeof document === 'undefined' || !this.state) return;
    document.body.dataset.fullscreenCutscene = 'true';
    const chibi = getChibiById(item.chibiId);
    const layer = document.createElement('div');
    layer.id = 'twinCutsceneLayer';
    layer.className = 'fixed inset-0 z-[70] bg-[#070b1a] overflow-hidden select-none pointer-events-auto';
    layer.setAttribute('data-twin-summon-cutscene', 'true');

    const palette = getTwinCutscenePalette(item.chibiId);
    this.backdrop2d = new CutsceneBackdrop2D(layer, {
      colorA: palette.colorA,
      colorB: palette.colorB,
      bgColor: '#070b1a',
      impactAtSec: IMPACT_AT_SEC,
      colorPopAtSec: COLOR_POP_AT_SEC,
      dpr: this.getCutsceneDpr(),
    });

    const uiWrap = document.createElement('div');
    uiWrap.className = 'relative z-10 w-full h-full';
    uiWrap.innerHTML = buildTwinFullscreenRevealDomHtml(this.state, item, chibi, this.effectiveBaseDps);
    layer.appendChild(uiWrap);

    document.body.appendChild(layer);
    this.layerEl = layer;

    layer.querySelector<HTMLElement>('[data-twin-cutscene-skip]')?.addEventListener('click', () => {
      this.skipToConfirm();
    });
    layer.querySelector<HTMLElement>('[data-twin-confirm-close]')?.addEventListener('click', () => {
      const cb = this.onConfirmHandler;
      this.clear();
      cb?.();
    });
  }

  private syncSilhouettePhase(showFullColor: boolean): void {
    if (!this.layerEl) return;
    const heroEl = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-hero]');
    if (heroEl) {
      heroEl.classList.remove('hidden');
      heroEl.classList.add('flex');
    }
    const silEl = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-sil]');
    const colEl = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-color]');
    const bannerEl = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-banner]');
    const flashEl = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-flash]');

    if (showFullColor) {
      silEl?.classList.add('hidden');
      if (colEl) {
        colEl.classList.remove('hidden');
        colEl.classList.add('mam-omega-hero-color-pop');
      }
      if (bannerEl) {
        bannerEl.classList.remove('hidden');
        bannerEl.classList.add('flex');
      }
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reducedMotion && this.state?.phase !== 'confirm') {
        flashEl?.classList.remove('hidden');
      }
    }
  }

  private syncConfirmDom(): void {
    if (!this.layerEl || !this.state) return;
    const skipBtn = this.layerEl.querySelector<HTMLElement>('[data-twin-cutscene-skip]');
    if (skipBtn && this.state.phase === 'confirm') {
      skipBtn.classList.add('hidden');
    }
    const flashEl = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-flash]');
    if (flashEl && this.state.phase === 'confirm') {
      flashEl.classList.add('hidden');
    }
    const confirmCard = this.layerEl.querySelector<HTMLElement>('[data-twin-confirm]');
    if (confirmCard && this.state.phase === 'confirm') {
      confirmCard.classList.remove('hidden');
      confirmCard.classList.add('flex');
    }
    const cap = this.layerEl.querySelector<HTMLElement>('[data-twin-fs-caption]');
    if (cap && this.state.phase === 'confirm') {
      const chibi = getChibiById(this.state.chibiId);
      cap.textContent = `${chibi?.name ?? this.state.chibiId} Ready for Deployment`;
    }
  }

  private startLoop(): void {
    if (typeof window === 'undefined') return;
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number): void => {
      if (!this.state || !this.layerEl) return;
      this.rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.25, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;
      this.elapsedSec += dt;

      try {
        if (this.state.phase === 'animating') {
          if (!this.orbitCueFired && this.elapsedSec >= 0.22) {
            this.orbitCueFired = true;
            audio.playSfx('ui-tab');
          }
          if (!this.impactCueFired && this.elapsedSec >= IMPACT_AT_SEC) {
            this.impactCueFired = true;
            audio.playCrystalChord('perfect');
            audio.playSfx('coin-alt');
            this.syncSilhouettePhase(false);
          }
          if (!this.colorCueFired && this.elapsedSec >= COLOR_POP_AT_SEC) {
            this.colorCueFired = true;
            audio.playSfx('rare-fanfare', { volume: 0.72 });
            audio.playCrystalChord('perfect');
            this.syncSilhouettePhase(true);
          }
          if (this.elapsedSec >= CONFIRM_AT_SEC) {
            this.state = { ...this.state, phase: 'confirm' };
            this.syncConfirmDom();
          }
        }
      } catch {
        // Keep confirm flow alive even if audio/DOM hook fails on restricted device
        if (this.elapsedSec >= CONFIRM_AT_SEC && this.state.phase !== 'confirm') {
          this.state = { ...this.state, phase: 'confirm' };
          this.syncConfirmDom();
        }
      }

      if (this.backdrop2d) {
        this.backdrop2d.resizeIfNeeded(this.getCutsceneDpr());
        this.backdrop2d.render(this.elapsedSec);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
