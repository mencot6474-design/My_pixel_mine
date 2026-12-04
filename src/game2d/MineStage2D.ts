import { Container, Graphics, Rectangle, Sprite, type Texture } from 'pixi.js';
import { ASCENSION_SPLASH_DMG_RATIO } from '../game/AscensionDomain';
import type { AnomalyChibiId } from '../game/AnomalyData';
import { assetUrl } from '../game/AssetUrl';
import { type ChibiDef, getChibiById } from '../game/ChibiCatalog';
import type { FusionRecipeDef } from '../game/FusionData';
import type { WorldId } from '../game/GameData';
import type { FpsCap, GraphicsQuality } from '../game/GameSettings';
import type { OmegaBossId } from '../game/OmegaData';
import type { OverclockTier } from '../game/OverclockDomain';
import { resolveWorldIdFromPalette } from '../game/PitDomain';
import type { PitEventKind } from '../game/PitEventsDomain';
import type {
  IMineStage,
  MineSceneCallbacks,
  PlotAnchorScreen,
  PlotLabelInfo,
  SceneMode,
  TacticalStageState,
  TutorialFocusTarget,
} from '../game/StageContract';
import type { TowerWaveOreState } from '../game/TowerData';
import type { WeatherId } from '../game/WeatherData';
import {
  DEFAULT_WORLD_PALETTE,
  type MineWorldPalette,
  STAGE_PEDESTAL_COUNT,
} from '../game/WorldPalettes';
import type { ArenaFighterConfig2D } from './ArenaSquad2D';
import { BossArena2D } from './BossArena2D';
import { ChibiSprite2D } from './ChibiSprite2D';
import { FusionStage2D } from './FusionStage2D';
import { OrePit2D } from './OrePit2D';
import { PixiAppHost, VIRTUAL_STAGE_H, VIRTUAL_STAGE_W } from './PixiAppHost';
import {
  getRiftPortalGateTexture,
  getStoneDeckTexture,
  getWorldSkyTexture,
} from './ProceduralTextures2D';
import { ShopAltarStage2D } from './ShopAltarStage2D';
import {
  CHIBI_ATTACK_INTERVAL_SEC,
  computeInitialAttackDelay,
  computeStaggeredAttackInterval,
  parseVfxColor,
  preloadTierAttackVfx,
  SkillVfx2D,
} from './SkillVfx2D';
import {
  getCachedSpriteSheetFrames,
  loadCrispSpriteTexture,
  loadSpriteSheetFrames,
} from './SpriteAssetBank';
import { TowerArena2D } from './TowerArena2D';
import { WeatherFx2D } from './WeatherFx2D';

interface PedestalSlot2D {
  index: number;
  x: number;
  y: number;
  root: Container;
  padGfx: Graphics;
  chibi: ChibiSprite2D | null;
  def: ChibiDef | null;
  enchantId: string | null;
  dmg: number;
  speed: number;
  miningMult: number;
  critChance: number;
  critMult: number;
  attackCooldown: number;
  hovered: boolean;
}

/**
 * Symmetrical 2-2-1 tactical wedge formation on the left half facing right toward the Ore Basin.
 * Equal 145px column steps (225 -> 370 -> 515) centered cleanly around y = 356.
 */
const PEDESTAL_POSITIONS: readonly { x: number; y: number; h: number }[] = [
  // Back 2 (Column 1: x = 225)
  { x: 225, y: 268, h: 86 },
  { x: 225, y: 444, h: 86 },
  // Mid 2 (Column 2: x = 370)
  { x: 370, y: 282, h: 88 },
  { x: 370, y: 430, h: 88 },
  // Front 1 Vanguard (Column 3: x = 515)
  { x: 515, y: 356, h: 94 },
];

const CHEST_POS = { x: 128, y: 505 };
const RIFT_POS = { x: 632, y: 224 };
/**
 * Custom illustrated Rift Portal sprite path (e.g. '/hud/rift_portal.webp').
 * Keep null to display the procedural Portal Gate placeholder with identical anchor & hitbox.
 */
const RIFT_PORTAL_ILLUSTRATION_PATH: string | null = null;
const RIFT_PORTAL_TARGET_HEIGHT = 120;
const RIFT_PORTAL_ACTIVE_PATH = '/hud/rift_portal_active.webp';
const RIFT_PORTAL_INACTIVE_PATH = '/hud/rift_portal_inactive.webp';
export const RIFT_PORTAL_COLS = 4;
export const RIFT_PORTAL_ROWS = 2;
export const RIFT_PORTAL_FRAME_COUNT = RIFT_PORTAL_COLS * RIFT_PORTAL_ROWS;
export const RIFT_PORTAL_ACTIVE_FPS = 12;
export const RIFT_PORTAL_INACTIVE_FPS = 6;
const RIFT_PORTAL_ARCH_SPRITE_HEIGHT = 76;
const RIFT_PORTAL_PROC_SPRITE_HEIGHT = 74;

/** Computes the active 4x2 Rift Portal sprite sheet frame index for open vs closed state. */
export function getRiftPortalFrameIndex(isOpen: boolean, elapsedSec: number): number {
  const fps = isOpen ? RIFT_PORTAL_ACTIVE_FPS : RIFT_PORTAL_INACTIVE_FPS;
  const step = Math.max(0, Math.floor(elapsedSec * fps));
  return step % RIFT_PORTAL_FRAME_COUNT;
}

interface StageWorldLayout {
  backdropPath: string;
  pedestals: readonly { x: number; y: number; h: number }[];
  chestPos: { x: number; y: number };
  riftPos: { x: number; y: number };
  pit: { centerX: number; centerY: number; ringScale: number; craterScale: number };
}

/** Per-world 2D illustrated stage backdrops & calibrated interactive coordinates. */
const WORLD_STAGE_LAYOUTS: Partial<Record<WorldId, StageWorldLayout>> = {
  underground: {
    backdropPath: '/stages/w1_underground.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 261, y: 453, h: 88 },
      { x: 392, y: 291, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 523, y: 365, h: 94 },
    ],
    chestPos: { x: 178, y: 522 },
    riftPos: { x: 638, y: 228 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.56, craterScale: 0.52 },
  },
  crystal: {
    backdropPath: '/stages/w2_crystal.webp',
    pedestals: [
      { x: 266, y: 279, h: 86 },
      { x: 259, y: 454, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 397, y: 438, h: 90 },
      { x: 523, y: 363, h: 94 },
    ],
    chestPos: { x: 186, y: 516 },
    riftPos: { x: 638, y: 232 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.58, craterScale: 0.54 },
  },
  magma: {
    backdropPath: '/stages/w3_magma.webp',
    pedestals: [
      { x: 264, y: 278, h: 86 },
      { x: 261, y: 453, h: 88 },
      { x: 393, y: 290, h: 88 },
      { x: 393, y: 437, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 232 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.58, craterScale: 0.54 },
  },
  ruins: {
    backdropPath: '/stages/w4_ruins.webp',
    pedestals: [
      { x: 264, y: 278, h: 86 },
      { x: 260, y: 452, h: 88 },
      { x: 391, y: 289, h: 88 },
      { x: 391, y: 437, h: 90 },
      { x: 525, y: 362, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.58, craterScale: 0.54 },
  },
  astral: {
    backdropPath: '/stages/w5_astral.webp',
    pedestals: [
      { x: 264, y: 279, h: 86 },
      { x: 260, y: 453, h: 88 },
      { x: 393, y: 290, h: 88 },
      { x: 393, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.58, craterScale: 0.54 },
  },
  starwell: {
    backdropPath: '/stages/w6_starwell.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.58, craterScale: 0.54 },
  },
  abyssal: {
    backdropPath: '/stages/w7_abyssal.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.58, craterScale: 0.54 },
  },
  chrono: {
    backdropPath: '/stages/w8_chrono.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.56, craterScale: 0.52 },
  },
  solaris: {
    backdropPath: '/stages/w9_solaris.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.56, craterScale: 0.52 },
  },
  elysium: {
    backdropPath: '/stages/w10_elysium.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.56, craterScale: 0.52 },
  },
  nightmare: {
    backdropPath: '/stages/w11_nightmare.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.56, craterScale: 0.52 },
  },
  singularity: {
    backdropPath: '/stages/w12_singularity.webp',
    pedestals: [
      { x: 262, y: 278, h: 86 },
      { x: 259, y: 453, h: 88 },
      { x: 393, y: 289, h: 88 },
      { x: 391, y: 438, h: 90 },
      { x: 526, y: 363, h: 94 },
    ],
    chestPos: { x: 180, y: 504 },
    riftPos: { x: 638, y: 233 },
    pit: { centerX: 837, centerY: 396, ringScale: 0.56, craterScale: 0.52 },
  },
};

/**
 * PixiJS v8 2D Idle Diorama Stage implementing IMineStage across all 7 modes.
 * Features left-to-right idle RPG composition, procedural textured cavern floor,
 * layered parallax silhouettes, volumetric god-rays, and crescent combat VFX.
 */
export class MineStage2D implements IMineStage {
  private readonly host: PixiAppHost;
  private readonly callbacks: MineSceneCallbacks;
  private readonly skySprite = new Sprite();
  private readonly silhouetteGfx = new Graphics();
  private readonly islandCliffGfx = new Graphics();
  private readonly deckSprite = new Sprite();
  private readonly fgFrameGfx = new Graphics();

  private readonly weatherFx = new WeatherFx2D();
  private readonly pit: OrePit2D;
  private readonly vfx = new SkillVfx2D();
  private readonly pedestals: PedestalSlot2D[] = [];

  private readonly chestRoot = new Container();
  private readonly chestPadGfx = new Graphics();
  private readonly chestSprite = new Sprite();
  private readonly riftRoot = new Container();
  private readonly riftPadGfx = new Graphics();
  private readonly riftArchPortalGfx = new Graphics();
  private readonly riftVortexGfx = new Graphics();
  private readonly riftSprite = new Sprite();
  private readonly riftPortalSprite = new Sprite();
  private riftHasCustomIllustration = false;
  private riftActiveFrames: Texture[] | null = null;
  private riftInactiveFrames: Texture[] | null = null;
  private riftLastFrameKey = '';
  private riftPortalBaseScale = 1;
  private activeWorldId: WorldId = 'underground';

  private shopAltarStage: ShopAltarStage2D | null = null;
  private fusionStage: FusionStage2D | null = null;
  private towerArena: TowerArena2D | null = null;
  private omegaArena: BossArena2D | null = null;
  private riftArena: BossArena2D | null = null;
  private lastSyncedMinerIds: (string | null)[] = Array(STAGE_PEDESTAL_COUNT).fill(null);

  private mode: SceneMode = 'mine';
  private activePalette: MineWorldPalette = DEFAULT_WORLD_PALETTE;
  private graphicsQuality: GraphicsQuality = 'high';
  private modalThrottled = false;
  private transitionPaused = false;
  private riftIsOpen = false;
  private focusedPlotIndex: number | null = null;
  private tutorialFocus: TutorialFocusTarget = 'none';
  private overkillSplashEnabled = false;
  private dualPitEventEnabled = false;
  private tacticalState: TacticalStageState = {
    focusActive: false,
    burstActive: false,
    focusedNodeId: null,
    focusMineDmgMult: 1,
    burstCritChanceBonus: 0,
    burstCritDmgBonus: 0,
  };

  private elapsed = 0;
  private overlayAccum = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private destroyed = false;
  private readonly startupAssetPromises: Promise<unknown>[] = [];

  constructor(private readonly mountEl: HTMLElement, callbacks: MineSceneCallbacks = {}) {
    this.callbacks = callbacks;
    this.host = new PixiAppHost(mountEl);

    this.buildBackdropLayers();
    this.pit = new OrePit2D(this.activePalette);
    this.pit.setNodeClickHandler((nodeId, pitEventKind) => {
      this.callbacks.onOreNodeClick?.(nodeId, pitEventKind);
    });
    this.host.pitLayer.addChild(this.pit.root);
    this.host.vfxLayer.addChild(this.vfx.root);

    this.activeWorldId = resolveWorldIdFromPalette(this.activePalette);
    this.buildInteractiveProps();
    this.buildPedestals();
    this.applyStageLayout();
    this.redrawDioramaEnvironment();

    void this.host.init((dt) => this.step(dt), this.graphicsQuality).catch(() => {});
  }

  private readonly w2s = (wx: number, wy: number): { x: number; y: number } => this.host.worldToScreen(wx, wy);

  private buildBackdropLayers(): void {
    // Oversized full-bleed sky sprite so ultrawide & portrait ratios never show black bars
    this.skySprite.position.set(-960, -640);
    this.skySprite.width = VIRTUAL_STAGE_W + 1920;
    this.skySprite.height = VIRTUAL_STAGE_H + 1280;

    this.deckSprite.position.set(70, 215);
    this.deckSprite.width = 1140;
    this.deckSprite.height = 335;

    this.host.bgLayer.addChild(
      this.skySprite,
      this.silhouetteGfx,
      this.islandCliffGfx,
      this.deckSprite
    );

    // Keep animated weather particles outside static bgLayer RenderGroup so background cache stays intact
    this.host.propLayer.addChildAt(this.weatherFx.root, 0);

    // Subtle foreground framing silhouette on procedural stages
    this.fgFrameGfx
      .moveTo(-120, VIRTUAL_STAGE_H + 100)
      .lineTo(-120, 565)
      .lineTo(95, 625)
      .lineTo(190, VIRTUAL_STAGE_H + 100)
      .closePath()
      .fill({ color: 0x050814, alpha: 0.75 })
      .moveTo(VIRTUAL_STAGE_W + 120, VIRTUAL_STAGE_H + 100)
      .lineTo(VIRTUAL_STAGE_W + 120, 545)
      .lineTo(1160, 620)
      .lineTo(1060, VIRTUAL_STAGE_H + 100)
      .closePath()
      .fill({ color: 0x050814, alpha: 0.75 });

    this.host.worldLayer.addChild(this.fgFrameGfx);
  }

  private getActiveStageLayout(): StageWorldLayout | null {
    return WORLD_STAGE_LAYOUTS[this.activeWorldId] ?? null;
  }

  private getActivePedestalPos(index: number): { x: number; y: number; h: number } {
    return this.getActiveStageLayout()?.pedestals[index] ?? PEDESTAL_POSITIONS[index];
  }

  private getActiveChestPos(): { x: number; y: number } {
    return this.getActiveStageLayout()?.chestPos ?? CHEST_POS;
  }

  private getActiveRiftPos(): { x: number; y: number } {
    return this.getActiveStageLayout()?.riftPos ?? RIFT_POS;
  }

  private applyStageLayout(): void {
    const layout = this.getActiveStageLayout();
    const chestPos = this.getActiveChestPos();
    const riftPos = this.getActiveRiftPos();

    this.chestRoot.position.set(chestPos.x, chestPos.y);
    this.redrawChestPad();

    this.riftRoot.position.set(riftPos.x, riftPos.y);
    this.redrawRiftGate();

    for (const slot of this.pedestals) {
      const pos = this.getActivePedestalPos(slot.index);
      slot.x = pos.x;
      slot.y = pos.y;
      slot.root.position.set(pos.x, pos.y);
      slot.root.zIndex = pos.y;
      this.redrawPedestalPad(slot);
    }

    this.pit.setStageLayout(
      layout
        ? {
            centerX: layout.pit.centerX,
            centerY: layout.pit.centerY,
            ringScale: layout.pit.ringScale,
            craterScale: layout.pit.craterScale,
            hasCustomBackdrop: true,
          }
        : null
    );
  }

  private redrawChestPad(): void {
    const customBackdrop = Boolean(this.getActiveStageLayout());
    this.chestPadGfx.clear();
    if (customBackdrop) {
      this.chestPadGfx.ellipse(0, 2, 42, 12).fill({ color: 0x050814, alpha: 0.48 });
      return;
    }
    this.chestPadGfx
      .roundRect(-52, -4, 104, 24, 10)
      .fill({ color: 0x1e293b })
      .stroke({ color: 0xfacc15, width: 2.5, alpha: 0.85 })
      .ellipse(0, 2, 46, 12)
      .fill({ color: 0x090d1a, alpha: 0.75 });
  }

  private redrawDioramaEnvironment(): void {
    const layout = this.getActiveStageLayout();
    const isMine = this.mode === 'mine';
    if (
      this.mode === 'shop' ||
      this.mode === 'altar' ||
      this.mode === 'fusion' ||
      this.mode === 'tower' ||
      this.mode === 'omega' ||
      this.mode === 'rift'
    ) {
      const path =
        this.mode === 'shop'
          ? '/stages/shop_plaza.jpg'
          : this.mode === 'altar' || this.mode === 'fusion'
            ? '/stages/altar_sanctuary.jpg'
            : this.mode === 'tower'
              ? '/stages/tower_arena.jpg'
              : this.mode === 'omega'
                ? '/stages/omega_arena.jpg'
                : '/stages/rift_arena.jpg';
      this.host.setBackdropImage(assetUrl(path), true);
      this.host.bgLayer.visible = false;
      this.fgFrameGfx.visible = false;
      return;
    }
    if (layout) {
      // Static 2D illustrated stage renders on a GPU-composited DOM img behind transparent canvas (zero WebGL fill cost)
      this.host.setBackdropImage(assetUrl(layout.backdropPath), isMine);
      this.host.bgLayer.visible = false;
      this.fgFrameGfx.visible = false;
      return;
    }

    this.host.setBackdropImage(null, false);
    this.host.bgLayer.visible = isMine;
    this.fgFrameGfx.visible = isMine;

    const p = this.activePalette;
    this.skySprite.texture = getWorldSkyTexture(p);
    this.deckSprite.texture = getStoneDeckTexture(p);

    const cliff = parseVfxColor(p.cliffColor, 0x1e293b);
    const terrain = parseVfxColor(p.terrainColor, 0x334155);
    const crystal = parseVfxColor(p.crystalColor, 0x38bdf8);

    this.skySprite.visible = true;
    this.silhouetteGfx.visible = true;
    this.islandCliffGfx.visible = true;
    this.deckSprite.visible = true;

    // 2-layer distant cavern / mountain ridges (low-contrast desaturated depth)
    this.silhouetteGfx
      .clear()
      .moveTo(-400, 360)
      .lineTo(-100, 210)
      .lineTo(220, 275)
      .lineTo(480, 175)
      .lineTo(760, 255)
      .lineTo(1020, 165)
      .lineTo(1320, 250)
      .lineTo(1680, 190)
      .lineTo(1680, 900)
      .lineTo(-400, 900)
      .closePath()
      .fill({ color: cliff, alpha: 0.52 })
      // Mid-ground stalagmite / crystal spires behind the stage shelf
      .moveTo(110, 260)
      .lineTo(148, 130)
      .lineTo(192, 260)
      .closePath()
      .fill({ color: crystal, alpha: 0.35 })
      .moveTo(575, 230)
      .lineTo(615, 115)
      .lineTo(652, 230)
      .closePath()
      .fill({ color: crystal, alpha: 0.28 })
      .moveTo(1090, 255)
      .lineTo(1140, 120)
      .lineTo(1190, 255)
      .closePath()
      .fill({ color: crystal, alpha: 0.38 });

    // Diorama floating-island / excavation shelf cutaway thickness
    this.islandCliffGfx
      .clear()
      // Deep rock cutaway wall below deck
      .roundRect(68, 214, 1144, 366, 42)
      .fill({ color: 0x070b17 })
      .roundRect(70, 208, 1140, 352, 40)
      .fill({ color: cliff })
      // Top bevel trim lip
      .roundRect(68, 202, 1144, 338, 38)
      .fill({ color: terrain, alpha: 0.32 })
      .stroke({ color: crystal, width: 3, alpha: 0.72 });
  }

  private ensureShopAltarStage(): ShopAltarStage2D {
    if (!this.shopAltarStage) {
      this.shopAltarStage = new ShopAltarStage2D((station) => this.callbacks.onShopStationClick?.(station));
      this.shopAltarStage.syncPlazaMiners(this.lastSyncedMinerIds);
      this.shopAltarStage.setTutorialSellHighlight(this.tutorialFocus === 'sell-shop');
      this.shopAltarStage.shopRoot.visible = this.mode === 'shop';
      this.shopAltarStage.altarRoot.visible = this.mode === 'altar';
      this.host.worldLayer.addChildAt(this.shopAltarStage.shopRoot, 1);
      this.host.worldLayer.addChildAt(this.shopAltarStage.altarRoot, 1);
    }
    return this.shopAltarStage;
  }

  private ensureFusionStage(): FusionStage2D {
    if (!this.fusionStage) {
      this.fusionStage = new FusionStage2D();
      this.fusionStage.root.visible = this.mode === 'fusion';
      this.host.worldLayer.addChildAt(this.fusionStage.root, 1);
    }
    return this.fusionStage;
  }

  private ensureTowerArena(): TowerArena2D {
    if (!this.towerArena) {
      this.towerArena = new TowerArena2D(this.callbacks, this.w2s);
      this.towerArena.root.visible = this.mode === 'tower';
      this.host.worldLayer.addChildAt(this.towerArena.root, 1);
      this.syncArenaFighters();
    }
    return this.towerArena;
  }

  private ensureOmegaArena(): BossArena2D {
    if (!this.omegaArena) {
      this.omegaArena = new BossArena2D('omega', {
        worldToScreen: this.w2s,
        onFighterStrike: (slot, interval, isUlt, beat, fin) =>
          this.callbacks.onOmegaFighterStrike?.(slot, interval, isUlt, beat, fin),
        onDamagePopup: (dmg, sx, sy, isClick, isCrit) =>
          this.callbacks.onOreDamage?.(dmg, sx, sy, isClick, isCrit),
      });
      this.omegaArena.root.visible = this.mode === 'omega';
      this.host.worldLayer.addChildAt(this.omegaArena.root, 1);
      this.syncArenaFighters();
    }
    return this.omegaArena;
  }

  private ensureRiftArena(): BossArena2D {
    if (!this.riftArena) {
      this.riftArena = new BossArena2D('rift', {
        worldToScreen: this.w2s,
        onFighterStrike: (slot, interval, isUlt, beat, fin) =>
          this.callbacks.onRiftFighterStrike?.(slot, interval, isUlt, beat, fin),
        onDamagePopup: (dmg, sx, sy, isClick, isCrit) =>
          this.callbacks.onOreDamage?.(dmg, sx, sy, isClick, isCrit),
      });
      this.riftArena.root.visible = this.mode === 'rift';
      this.host.worldLayer.addChildAt(this.riftArena.root, 1);
      this.syncArenaFighters();
    }
    return this.riftArena;
  }

  private syncArenaFighters(): void {
    if (!this.towerArena && !this.omegaArena && !this.riftArena) return;
    const configs: ArenaFighterConfig2D[] = [];
    for (const slot of this.pedestals) {
      if (!slot.def) continue;
      configs.push({
        slotIndex: slot.index,
        def: slot.def,
        enchantId: slot.enchantId,
        dmg: slot.dmg,
        speed: slot.speed,
        miningMult: slot.miningMult,
      });
    }
    this.towerArena?.syncFighters(configs);
    this.omegaArena?.syncFighters(configs);
    this.riftArena?.syncFighters(configs);
  }

  private buildInteractiveProps(): void {
    // Cargo Supply Dock (lower left flank near squad)
    this.chestRoot.position.set(CHEST_POS.x, CHEST_POS.y);
    this.chestPadGfx
      .roundRect(-52, -4, 104, 24, 10)
      .fill({ color: 0x1e293b })
      .stroke({ color: 0xfacc15, width: 2.5, alpha: 0.85 })
      .ellipse(0, 2, 46, 12)
      .fill({ color: 0x090d1a, alpha: 0.75 });
    this.chestSprite.anchor.set(0.5, 0.9);
    this.chestRoot.addChild(this.chestPadGfx, this.chestSprite);
    this.chestRoot.eventMode = 'static';
    this.chestRoot.cursor = 'pointer';
    this.chestRoot.on('pointerdown', (ev) => {
      ev.stopPropagation();
      this.callbacks.onChestClick?.();
    });
    this.startupAssetPromises.push(
      loadCrispSpriteTexture('/hud/chest.webp', true)
        .then((tex) => {
          if (this.destroyed) return;
          this.chestSprite.texture = tex;
          this.chestSprite.scale.set(82 / Math.max(1, tex.width, tex.height));
        })
        .catch(() => {})
    );

    // Dimensional Rift Portal Gate (upper center cavern threshold, clean 1-file illustration slot)
    this.riftRoot.position.set(RIFT_POS.x, RIFT_POS.y);
    this.riftPadGfx
      .ellipse(0, 6, 62, 18)
      .fill({ color: 0x05030d, alpha: 0.72 })
      .stroke({ color: 0x64748b, width: 2, alpha: 0.55 });

    this.riftSprite.anchor.set(0.5, 0.92);
    this.riftPortalSprite.anchor.set(0.5, 0.5);
    this.riftPortalSprite.visible = false;
    this.riftVortexGfx.position.set(0, -54);

    this.riftRoot.addChild(
      this.riftPadGfx,
      this.riftArchPortalGfx,
      this.riftSprite,
      this.riftPortalSprite,
      this.riftVortexGfx
    );
    this.riftRoot.eventMode = 'static';
    this.riftRoot.cursor = 'pointer';
    this.riftRoot.hitArea = new Rectangle(-58, -114, 116, 124);
    this.riftRoot.on('pointerover', () => {
      this.riftRoot.scale.set(1.04);
    });
    this.riftRoot.on('pointerout', () => {
      this.riftRoot.scale.set(1);
    });
    this.riftRoot.on('pointerdown', (ev) => {
      ev.stopPropagation();
      this.callbacks.onRiftGateClick?.();
    });

    if (RIFT_PORTAL_ILLUSTRATION_PATH) {
      this.startupAssetPromises.push(
        loadCrispSpriteTexture(RIFT_PORTAL_ILLUSTRATION_PATH, true)
          .then((tex) => {
            if (this.destroyed || !tex || tex.width <= 1) return;
            this.riftHasCustomIllustration = true;
            this.riftSprite.texture = tex;
            this.riftSprite.scale.set(RIFT_PORTAL_TARGET_HEIGHT / Math.max(1, tex.width, tex.height));
            this.redrawRiftGate();
          })
          .catch(() => {})
      );
    }

    this.riftActiveFrames = getCachedSpriteSheetFrames(
      RIFT_PORTAL_ACTIVE_PATH,
      RIFT_PORTAL_COLS,
      RIFT_PORTAL_ROWS,
      true
    );
    this.riftInactiveFrames = getCachedSpriteSheetFrames(
      RIFT_PORTAL_INACTIVE_PATH,
      RIFT_PORTAL_COLS,
      RIFT_PORTAL_ROWS,
      true
    );
    if (!this.riftActiveFrames) {
      this.startupAssetPromises.push(
        loadSpriteSheetFrames(RIFT_PORTAL_ACTIVE_PATH, RIFT_PORTAL_COLS, RIFT_PORTAL_ROWS, true)
          .then((frames) => {
            if (this.destroyed || !frames) return;
            this.riftActiveFrames = frames;
            this.redrawRiftGate();
          })
          .catch(() => {})
      );
    }
    if (!this.riftInactiveFrames) {
      this.startupAssetPromises.push(
        loadSpriteSheetFrames(RIFT_PORTAL_INACTIVE_PATH, RIFT_PORTAL_COLS, RIFT_PORTAL_ROWS, true)
          .then((frames) => {
            if (this.destroyed || !frames) return;
            this.riftInactiveFrames = frames;
            this.redrawRiftGate();
          })
          .catch(() => {})
      );
    }

    this.redrawRiftGate();
    this.host.propLayer.addChild(this.riftRoot, this.chestRoot);
  }

  private getActiveRiftPortalFrames(): Texture[] | null {
    const frames = this.riftIsOpen ? this.riftActiveFrames : this.riftInactiveFrames;
    return frames && frames.length >= RIFT_PORTAL_FRAME_COUNT ? frames : null;
  }

  private syncRiftPortalAnimation(forceFrameUpdate: boolean): void {
    const frames = this.getActiveRiftPortalFrames();
    if (!frames || !this.riftPortalSprite.visible) return;

    const frameIdx = getRiftPortalFrameIndex(this.riftIsOpen, this.elapsed);
    const frameKey = `${this.riftIsOpen ? 'open' : 'closed'}|${frameIdx}`;
    if (forceFrameUpdate || frameKey !== this.riftLastFrameKey) {
      this.riftLastFrameKey = frameKey;
      this.riftPortalSprite.texture = frames[frameIdx];
    }

    const pulse = this.riftIsOpen ? 1 + Math.sin(this.elapsed * 3.4) * 0.03 : 1;
    this.riftPortalSprite.scale.set(this.riftPortalBaseScale * pulse);
  }

  private redrawRiftGate(): void {
    const col = this.riftIsOpen ? 0xc084fc : 0x64748b;
    const runeCol = this.riftIsOpen ? 0x67e8f9 : 0x475569;
    const hasCustomBackdrop = Boolean(this.getActiveStageLayout());
    const activeFrames = this.getActiveRiftPortalFrames();

    if (hasCustomBackdrop) {
      // Illustrated backdrop already depicts the stone archway: fill inner doorway cleanly
      this.riftPadGfx.visible = false;
      this.riftSprite.visible = false;
      this.riftArchPortalGfx.visible = true;
      this.riftVortexGfx.position.set(0, -34);
      this.riftRoot.hitArea = new Rectangle(-46, -82, 92, 90);
      if (activeFrames) {
        // Dark void backing prevents bright world backdrops from bleeding behind semi-transparent portal edges
        this.riftArchPortalGfx
          .clear()
          .ellipse(0, -34, 22, 30)
          .fill({ color: 0x05020d, alpha: 0.85 });
        this.riftPortalSprite.visible = true;
        this.riftPortalSprite.position.set(0, -34);
        this.riftPortalBaseScale = RIFT_PORTAL_ARCH_SPRITE_HEIGHT / Math.max(1, activeFrames[0].height);
        this.riftVortexGfx.visible = false;
        this.syncRiftPortalAnimation(true);
      } else {
        this.riftPortalSprite.visible = false;
        this.riftVortexGfx.visible = true;
        this.riftArchPortalGfx
          .clear()
          .ellipse(0, -34, 24, 33)
          .fill({ color: this.riftIsOpen ? 0x4c1d95 : 0x1e1b4b, alpha: this.riftIsOpen ? 0.88 : 0.72 })
          .stroke({ color: col, width: 2.5, alpha: this.riftIsOpen ? 0.95 : 0.5 })
          .ellipse(0, -34, 15, 22)
          .fill({ color: this.riftIsOpen ? 0xa855f7 : 0x312e81, alpha: this.riftIsOpen ? 0.72 : 0.38 });
      }
    } else {
      this.riftPadGfx.visible = true;
      this.riftSprite.visible = true;
      this.riftArchPortalGfx.visible = false;
      this.riftVortexGfx.position.set(0, -54);
      this.riftRoot.hitArea = new Rectangle(-58, -114, 116, 124);

      this.riftPadGfx
        .clear()
        .ellipse(0, 6, 62, 18)
        .fill({ color: 0x05030d, alpha: 0.72 })
        .stroke({ color: col, width: 2, alpha: this.riftIsOpen ? 0.85 : 0.4 });

      if (!this.riftHasCustomIllustration) {
        const portalTex = getRiftPortalGateTexture(this.riftIsOpen);
        this.riftSprite.texture = portalTex;
        this.riftSprite.scale.set(RIFT_PORTAL_TARGET_HEIGHT / Math.max(1, portalTex.height));
        this.riftSprite.tint = 0xffffff;
      } else {
        this.riftSprite.tint = this.riftIsOpen ? 0xffffff : 0x94a3b8;
      }

      if (activeFrames) {
        this.riftPortalSprite.visible = true;
        this.riftPortalSprite.position.set(0, -48);
        this.riftPortalBaseScale = RIFT_PORTAL_PROC_SPRITE_HEIGHT / Math.max(1, activeFrames[0].height);
        this.riftVortexGfx.visible = false;
        this.syncRiftPortalAnimation(true);
      } else {
        this.riftPortalSprite.visible = false;
        this.riftVortexGfx.visible = true;
      }
    }

    this.riftVortexGfx
      .clear()
      .circle(0, 0, hasCustomBackdrop ? 14 : 17)
      .stroke({ color: runeCol, width: 1.8, alpha: this.riftIsOpen ? 0.85 : 0.25 })
      .moveTo(-11, 0)
      .lineTo(11, 0)
      .moveTo(0, -11)
      .lineTo(0, 11)
      .stroke({ color: col, width: 1.4, alpha: this.riftIsOpen ? 0.65 : 0.16 });
  }

  private buildPedestals(): void {
    for (let i = 0; i < STAGE_PEDESTAL_COUNT; i++) {
      const pos = PEDESTAL_POSITIONS[i];
      const root = new Container();
      root.position.set(pos.x, pos.y);
      root.zIndex = pos.y;
      root.eventMode = 'static';
      root.cursor = 'pointer';
      root.hitArea = new Rectangle(-56, -108, 112, 126);

      const padGfx = new Graphics();
      root.addChild(padGfx);

      const slot: PedestalSlot2D = {
        index: i,
        x: pos.x,
        y: pos.y,
        root,
        padGfx,
        chibi: null,
        def: null,
        enchantId: null,
        dmg: 10,
        speed: 10,
        miningMult: 1,
        critChance: 0.05,
        critMult: 2.25,
        attackCooldown: computeInitialAttackDelay(i),
        hovered: false,
      };
      this.redrawPedestalPad(slot);

      root.on('pointerdown', (ev) => {
        ev.stopPropagation();
        this.callbacks.onPedestalClick?.(i);
      });

      this.pedestals.push(slot);
      this.host.pedestalLayer.addChild(root);
    }
  }

  private redrawPedestalPad(slot: PedestalSlot2D): void {
    const baseCol = parseVfxColor(this.activePalette.crystalColor, 0x38bdf8);
    const rimCol = slot.hovered ? 0xfde047 : slot.def ? parseVfxColor(slot.def.accentColor, baseCol) : baseCol;
    const hasCustomBackdrop = Boolean(this.getActiveStageLayout());

    slot.padGfx.clear();
    if (hasCustomBackdrop) {
      // Illustrated stage already draws each pedestal; keep zero extra rings on podiums
      return;
    }

    // 2.5D procedural stone platform without concentric rings
    slot.padGfx
      .ellipse(0, 12, 50, 15)
      .fill({ color: 0x090d1a, alpha: 0.92 })
      .ellipse(0, 6, 50, 15)
      .fill({ color: 0x162038, alpha: 0.95 })
      .stroke({ color: rimCol, width: slot.hovered ? 3.5 : 2.2, alpha: slot.hovered || slot.def ? 0.85 : 0.45 });
  }

  private step(dtSec: number): void {
    if (this.destroyed) return;
    this.elapsed += dtSec;

    this.fpsFrames++;
    this.fpsTimer += dtSec;
    if (this.fpsTimer >= 0.5) {
      this.callbacks.onFpsUpdate?.(Math.round(this.fpsFrames / this.fpsTimer));
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (this.modalThrottled && Math.floor(this.elapsed * 60) % 2 === 1) {
      return;
    }

    if (this.transitionPaused) {
      this.emitHudAnchors();
      return;
    }

    this.weatherFx.update(dtSec);

    if (this.mode === 'mine') {
      this.pit.update(dtSec, this.elapsed);
      this.stepPedestalsAndCombat(dtSec);
      this.chestSprite.position.y = Math.sin(this.elapsed * 2.2) * 3;
      this.syncRiftPortalAnimation(false);
      if (this.riftVortexGfx.visible) {
        this.riftVortexGfx.rotation = this.elapsed * (this.riftIsOpen ? 1.15 : 0.2);
      }
    } else if (this.mode === 'shop' || this.mode === 'altar') {
      this.shopAltarStage?.update(dtSec, this.elapsed, this.mode);
    } else if (this.mode === 'fusion') {
      this.fusionStage?.update(dtSec, this.elapsed);
    } else if (this.mode === 'tower') {
      this.towerArena?.update(dtSec, this.elapsed);
    } else if (this.mode === 'omega') {
      this.omegaArena?.update(dtSec, this.elapsed);
    } else if (this.mode === 'rift') {
      this.riftArena?.update(dtSec, this.elapsed);
    }

    this.vfx.update(dtSec);

    this.overlayAccum += dtSec;
    if (this.overlayAccum >= 0.05) {
      this.overlayAccum = 0;
      this.emitHudAnchors();
    }
  }

  private stepPedestalsAndCombat(dtSec: number): void {
    for (const slot of this.pedestals) {
      slot.chibi?.update(dtSec, this.elapsed);
      if (!slot.def || !slot.chibi) continue;

      slot.attackCooldown -= dtSec;
      if (slot.attackCooldown > 0) continue;

      const interval = computeStaggeredAttackInterval(slot.index, slot.miningMult);
      slot.attackCooldown = Math.max(0.05, slot.attackCooldown + interval);

      const baseStrikeDmg = Math.max(1, Math.round(slot.dmg * interval));
      const focusDmgMult = this.tacticalState.focusActive ? this.tacticalState.focusMineDmgMult : 1;
      const strikeDmg = Math.max(1, Math.round(baseStrikeDmg * focusDmgMult));
      const effCritChance = Math.min(
        0.95,
        slot.critChance + (this.tacticalState.burstActive ? this.tacticalState.burstCritChanceBonus : 0)
      );
      const effCritMult =
        slot.critMult + (this.tacticalState.burstActive ? this.tacticalState.burstCritDmgBonus : 0);
      const isCrit = Math.random() < effCritChance;
      const finalDmg = isCrit ? Math.round(strikeDmg * effCritMult) : strikeDmg;

      const hit = this.pit.hitNearestOrRandomNode(finalDmg, { preferredNodeIndex: slot.index });
      if (!hit) continue;

      slot.chibi.triggerAttackSwing(hit.wx - slot.x, hit.wy - slot.y, 0.3);
      slot.chibi.setFacing(1);
      const spriteH = this.getActivePedestalPos(slot.index)?.h ?? 90;
      this.vfx.spawnTierAttack(hit.wx, hit.wy, slot.def.rarity, {
        fromX: slot.x,
        fromY: slot.y - Math.round(spriteH * 0.5),
        isCrit: isCrit || this.tacticalState.burstActive,
        scaleMult: (hit.isMeteor ? 1.1 : 0.9) * (this.tacticalState.burstActive ? 1.24 : this.tacticalState.focusActive ? 1.1 : 1),
      });

      const screen = this.w2s(hit.wx, hit.wy);
      this.callbacks.onOreDamage?.(
        hit.dmgDealt,
        screen.x,
        screen.y,
        false,
        isCrit,
        hit.pitEventKind,
        hit.isMeteor,
        false
      );
      if (hit.broken) {
        this.callbacks.onOreBroken?.(hit.variantKey, hit.meteorWeatherId, hit.pitEventKind, screen);
        const splashDmg = Math.round((hit.excessDmg ?? 0) * ASCENSION_SPLASH_DMG_RATIO);
        if (this.overkillSplashEnabled && !hit.isMeteor && splashDmg > 0) {
          const splashHit = this.pit.hitNearestOrRandomNode(splashDmg);
          if (splashHit) {
            this.vfx.spawnTierAttack(splashHit.wx, splashHit.wy, 'twin', {
              fromX: hit.wx,
              fromY: hit.wy,
              isCrit: true,
              scaleMult: 0.72,
            });
            const splashScreen = this.w2s(splashHit.wx, splashHit.wy);
            this.callbacks.onOreDamage?.(
              splashHit.dmgDealt,
              splashScreen.x,
              splashScreen.y,
              false,
              false,
              splashHit.pitEventKind,
              false,
              true
            );
            if (splashHit.broken) {
              this.callbacks.onOreBroken?.(
                splashHit.variantKey,
                splashHit.meteorWeatherId,
                splashHit.pitEventKind,
                splashScreen
              );
            }
          }
        }
      }
    }
  }

  private emitHudAnchors(): void {
    if (this.mode === 'mine') {
      const anchors: PlotAnchorScreen[] = this.pedestals.map((slot) => {
        const spriteH = this.getActivePedestalPos(slot.index)?.h ?? 94;
        const labelPos = this.w2s(slot.x, slot.y - spriteH - 6);
        const btnPos = this.w2s(slot.x, slot.y + 24);
        return {
          slotIndex: slot.index,
          labelX: labelPos.x,
          labelY: labelPos.y,
          btnX: btnPos.x,
          btnY: btnPos.y,
          visible: this.focusedPlotIndex === null || this.focusedPlotIndex === slot.index,
          rarity: slot.def?.rarity,
        };
      });
      this.callbacks.onPlotAnchors?.(anchors);
      const chestPos = this.getActiveChestPos();
      const chestScreen = this.w2s(chestPos.x, chestPos.y - 84);
      this.callbacks.onChestAnchor?.({ x: chestScreen.x, y: chestScreen.y, visible: true });
      const pitCenter = this.pit.getTutorialCenterWorldPos();
      const pitScreen = this.w2s(pitCenter.x, pitCenter.y);
      this.callbacks.onPitAnchor?.({ x: pitScreen.x, y: pitScreen.y, visible: true });
      this.callbacks.onOreBars?.(this.pit.getAliveOreBars(this.w2s));
      this.callbacks.onShopAnchors?.([]);
      this.callbacks.onShopChibiBubbles?.([]);
      this.callbacks.onAltarAnchors?.([]);
      this.callbacks.onFusionAnchors?.([]);
      this.callbacks.onTowerOreBars?.([]);
      return;
    }

    this.callbacks.onOreBars?.([]);
    this.callbacks.onChestAnchor?.({ x: 0, y: 0, visible: false });
    this.callbacks.onPitAnchor?.({ x: 0, y: 0, visible: false });

    if (this.mode === 'shop') {
      const sa = this.ensureShopAltarStage();
      this.callbacks.onPlotAnchors?.([]);
      this.callbacks.onAltarAnchors?.([]);
      this.callbacks.onFusionAnchors?.([]);
      this.callbacks.onTowerOreBars?.([]);
      this.callbacks.onShopAnchors?.(sa.getShopAnchors(this.w2s));
      this.callbacks.onShopChibiBubbles?.(sa.getShopBubbleAnchors(this.w2s));
    } else if (this.mode === 'altar') {
      const sa = this.ensureShopAltarStage();
      this.callbacks.onPlotAnchors?.([]);
      this.callbacks.onShopAnchors?.([]);
      this.callbacks.onShopChibiBubbles?.([]);
      this.callbacks.onFusionAnchors?.([]);
      this.callbacks.onTowerOreBars?.([]);
      this.callbacks.onAltarAnchors?.(sa.getAltarAnchors(this.w2s));
    } else if (this.mode === 'fusion') {
      const fs = this.ensureFusionStage();
      this.callbacks.onPlotAnchors?.([]);
      this.callbacks.onShopAnchors?.([]);
      this.callbacks.onShopChibiBubbles?.([]);
      this.callbacks.onAltarAnchors?.([]);
      this.callbacks.onTowerOreBars?.([]);
      this.callbacks.onFusionAnchors?.(fs.getFusionAnchors(this.w2s));
    } else if (this.mode === 'tower') {
      const ta = this.ensureTowerArena();
      this.callbacks.onShopAnchors?.([]);
      this.callbacks.onShopChibiBubbles?.([]);
      this.callbacks.onAltarAnchors?.([]);
      this.callbacks.onFusionAnchors?.([]);
      this.callbacks.onPlotAnchors?.(ta.getPlotAnchors());
      this.callbacks.onTowerOreBars?.(ta.getOreBars());
    } else if (this.mode === 'omega') {
      const oa = this.ensureOmegaArena();
      this.callbacks.onShopAnchors?.([]);
      this.callbacks.onShopChibiBubbles?.([]);
      this.callbacks.onAltarAnchors?.([]);
      this.callbacks.onFusionAnchors?.([]);
      this.callbacks.onTowerOreBars?.([]);
      this.callbacks.onPlotAnchors?.(oa.getPlotAnchors());
    } else if (this.mode === 'rift') {
      const ra = this.ensureRiftArena();
      this.callbacks.onShopAnchors?.([]);
      this.callbacks.onShopChibiBubbles?.([]);
      this.callbacks.onAltarAnchors?.([]);
      this.callbacks.onFusionAnchors?.([]);
      this.callbacks.onTowerOreBars?.([]);
      this.callbacks.onPlotAnchors?.(ra.getPlotAnchors());
    }
  }

  public getPedestalAtClientPos(clientX: number, clientY: number): number | null {
    const rect = this.mountEl.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const vp = this.host.getViewport();
    const wx = (localX - vp.offsetX) / Math.max(0.001, vp.scale);
    const wy = (localY - vp.offsetY) / Math.max(0.001, vp.scale);

    for (const slot of this.pedestals) {
      if (Math.hypot(wx - slot.x, wy - (slot.y - 36)) <= 68) {
        return slot.index;
      }
    }
    return null;
  }

  public setDragHoveredPedestal(slotIndex: number | null): void {
    for (const slot of this.pedestals) {
      const next = slot.index === slotIndex;
      if (slot.hovered !== next) {
        slot.hovered = next;
        slot.chibi?.setHighlighted(next);
        this.redrawPedestalPad(slot);
      }
    }
  }

  public pulsePedestal(slotIndex: number): void {
    this.pedestals[slotIndex]?.chibi?.triggerAttackSwing(20, -16, 0.35);
  }

  public setMode(mode: SceneMode): void {
    this.mode = mode;
    const isMine = mode === 'mine';
    const isShop = mode === 'shop';
    const isAltar = mode === 'altar';
    const isTower = mode === 'tower';
    const isOmega = mode === 'omega';
    const isRift = mode === 'rift';
    const layout = this.getActiveStageLayout();
    if (isShop) {
      this.host.setBackdropImage(assetUrl('/stages/shop_plaza.jpg'), true);
    } else if (isAltar || mode === 'fusion') {
      this.host.setBackdropImage(assetUrl('/stages/altar_sanctuary.jpg'), true);
    } else if (isTower) {
      this.host.setBackdropImage(assetUrl('/stages/tower_arena.jpg'), true);
    } else if (isOmega) {
      this.host.setBackdropImage(assetUrl('/stages/omega_arena.jpg'), true);
    } else if (isRift) {
      this.host.setBackdropImage(assetUrl('/stages/rift_arena.jpg'), true);
    } else {
      this.host.setBackdropImage(layout ? assetUrl(layout.backdropPath) : null, isMine && Boolean(layout));
    }
    this.host.bgLayer.visible = isMine && !layout;
    this.fgFrameGfx.visible = isMine && !layout;
    this.host.propLayer.visible = isMine;
    this.host.pedestalLayer.visible = isMine;
    this.host.pitLayer.visible = isMine;

    if (mode === 'shop' || mode === 'altar') {
      const sa = this.ensureShopAltarStage();
      sa.shopRoot.visible = mode === 'shop';
      sa.altarRoot.visible = mode === 'altar';
    } else if (this.shopAltarStage) {
      this.shopAltarStage.shopRoot.visible = false;
      this.shopAltarStage.altarRoot.visible = false;
    }

    if (mode === 'fusion') {
      this.ensureFusionStage().root.visible = true;
    } else if (this.fusionStage) {
      this.fusionStage.root.visible = false;
    }

    if (mode === 'tower') {
      this.ensureTowerArena().root.visible = true;
    } else if (this.towerArena) {
      this.towerArena.root.visible = false;
    }

    if (mode === 'omega') {
      this.ensureOmegaArena().root.visible = true;
    } else if (this.omegaArena) {
      this.omegaArena.root.visible = false;
    }

    if (mode === 'rift') {
      this.ensureRiftArena().root.visible = true;
    } else if (this.riftArena) {
      this.riftArena.root.visible = false;
    }

    this.vfx.clear();
    this.emitHudAnchors();
  }

  public getMode(): SceneMode {
    return this.mode;
  }

  public setWeather(weatherId: WeatherId): void {
    this.weatherFx.setWeather(weatherId);
    this.redrawDioramaEnvironment();
  }

  public spawnWeatherMeteor(weatherId: WeatherId, hpScale: number, minBossHp = 0): void {
    this.pit.spawnWeatherMeteor(weatherId, hpScale, minBossHp);
  }

  public clearWeatherMeteor(): void {
    this.pit.clearWeatherMeteor();
  }

  public hasAliveMeteor(): boolean {
    return this.pit.hasAliveMeteor();
  }

  public setWorldState(
    palette: MineWorldPalette,
    hpScale: number,
    activeOreNodes: number,
    respawnSpeedMult: number
  ): void {
    this.pit.setHpScale(hpScale);
    this.pit.setActiveNodeCount(activeOreNodes);
    this.pit.setRespawnSpeedMult(respawnSpeedMult);
    if (this.activePalette !== palette) {
      this.activePalette = palette;
      this.activeWorldId = resolveWorldIdFromPalette(palette);
      this.pit.setPalette(palette, true);
      this.applyStageLayout();
      this.redrawDioramaEnvironment();
      this.callbacks.onOreBars?.([]);
    }
  }

  public setRespawnSpeedMult(mult: number): void {
    this.pit.setRespawnSpeedMult(mult);
  }

  public spawnPitEvent(kind: PitEventKind, keepExisting = false): boolean {
    if (this.pit.hasAliveMeteor()) return false;
    return this.pit.activatePitEvent(kind, keepExisting || this.dualPitEventEnabled) !== null;
  }

  public clearPitEvent(): void {
    this.pit.clearPitEvent();
  }

  public setTowerVisual(
    isBoss: boolean,
    anomalyColorHex: string,
    equippedMinerCount: number,
    floorNumber = 1,
    paused = false
  ): void {
    this.ensureTowerArena().setFloorVisual(isBoss, anomalyColorHex, equippedMinerCount, floorNumber, paused);
  }

  public syncTowerWave(opts: {
    floor: number;
    wave: number;
    isBossWave: boolean;
    waveOres: readonly TowerWaveOreState[];
    anomalyColorHex: string;
    equippedMinerCount: number;
    paused: boolean;
    bossShieldActive?: boolean;
    bossChibiId?: string;
  }): void {
    this.ensureTowerArena().syncWaveState(opts);
    if (this.mode === 'tower' && this.towerArena) {
      this.callbacks.onTowerOreBars?.(this.towerArena.getOreBars());
    }
  }

  public setTowerBossShieldActive(active: boolean): void {
    this.towerArena?.setBossShieldActive(active);
  }

  public setOmegaBossConfig(bossId: OmegaBossId): void {
    this.ensureOmegaArena().setOmegaBossId(bossId);
  }

  public setOmegaBattleActive(active: boolean): void {
    this.ensureOmegaArena().setBattleActive(active);
  }

  public triggerOmegaBossHit(color?: string, isCrit = false): void {
    this.omegaArena?.triggerBossHit(color, isCrit);
  }

  public triggerOmegaTierShockwave(tier: number): void {
    this.omegaArena?.triggerTierShockwave(tier);
  }

  public setRiftBossConfig(bossId: AnomalyChibiId, surgeActive = false): void {
    this.ensureRiftArena().setRiftBossConfig(bossId, surgeActive);
  }

  public setRiftBattleActive(active: boolean): void {
    this.ensureRiftArena().setBattleActive(active);
  }

  public triggerRiftBossHit(color?: string, isCrit = false): void {
    this.riftArena?.triggerBossHit(color, isCrit);
  }

  public triggerRiftTierShockwave(tier: number): void {
    this.riftArena?.triggerTierShockwave(tier);
  }

  public triggerEnchantSpin(targetEnchantId: string, onComplete?: () => void): void {
    this.ensureShopAltarStage().triggerSpin(targetEnchantId, onComplete);
  }

  public isEnchantSpinning(): boolean {
    return this.shopAltarStage?.isSpinning() ?? false;
  }

  public syncFusionRecipe(
    recipe: FusionRecipeDef,
    readyFlags: readonly boolean[],
    oreReadyFlags?: readonly boolean[],
    canFuse?: boolean,
    ingredientLabels?: readonly { label: string; countText: string }[]
  ): void {
    this.ensureFusionStage().syncRecipe(recipe, readyFlags, oreReadyFlags, canFuse, ingredientLabels);
    if (this.mode === 'fusion' && this.fusionStage) {
      this.callbacks.onFusionAnchors?.(this.fusionStage.getFusionAnchors(this.w2s));
    }
  }

  public triggerFusionAnimation(recipe: FusionRecipeDef, onComplete: () => void): void {
    this.ensureFusionStage().triggerFusionAnimation(recipe, onComplete);
  }

  public setFusionRevealHold(active: boolean): void {
    this.fusionStage?.setFusionRevealHold(active);
  }

  public isFusionAnimating(): boolean {
    return this.fusionStage?.isAnimating() ?? false;
  }

  public focusPlot(slotIndex: number | null): void {
    this.focusedPlotIndex = slotIndex;
  }

  public syncPlotLabel(_slotIndex: number, _info: PlotLabelInfo | null): void {}

  public setTutorialPitZoom(zoomed: boolean): void {
    if (zoomed) {
      const teamDps = Math.max(10, this.pedestals.reduce((sum, s) => sum + (s.def ? s.dmg : 0), 0));
      this.pit.spawnTutorialCenterOre(Math.max(25, Math.round(teamDps * 2.2)));
      for (const s of this.pedestals) {
        if (s.def) {
          s.attackCooldown = Math.min(s.attackCooldown, 0.25);
        }
      }
      this.setTutorialFocusTarget('pit');
      this.emitHudAnchors();
    } else if (this.tutorialFocus === 'pit') {
      this.setTutorialFocusTarget('none');
    } else {
      this.pit.setTutorialHighlight(false);
    }
  }

  public setTutorialChestZoom(zoomed = false): void {
    if (zoomed) {
      this.setTutorialFocusTarget('chest');
      this.emitHudAnchors();
    } else if (this.tutorialFocus === 'chest') {
      this.setTutorialFocusTarget('none');
    }
  }

  public setTutorialSellShopZoom(zoomed = false): void {
    if (zoomed) {
      this.setTutorialFocusTarget('sell-shop');
    } else if (this.tutorialFocus === 'sell-shop') {
      this.setTutorialFocusTarget('none');
    } else {
      this.shopAltarStage?.setTutorialSellHighlight(false);
    }
  }

  /** Syncs PixiJS 2D tutorial stage focus state cleanly without drawing pulsing rings. */
  public setTutorialFocusTarget(target: TutorialFocusTarget): void {
    this.tutorialFocus = target;
    this.pit.setTutorialHighlight(target === 'pit');
    this.shopAltarStage?.setTutorialSellHighlight(target === 'sell-shop');
  }

  public syncPlotUnitStats(
    slotIndex: number,
    dmg: number,
    speed: number,
    miningMult: number,
    critChance = 0.05,
    critMult = 2.25
  ): void {
    const slot = this.pedestals[slotIndex];
    if (!slot) return;
    slot.dmg = dmg;
    slot.speed = speed;
    slot.miningMult = miningMult;
    slot.critChance = critChance;
    slot.critMult = critMult;
    this.syncArenaFighters();
  }

  public syncPlotEnchant(slotIndex: number, enchantId: string | null): void {
    const slot = this.pedestals[slotIndex];
    if (!slot) return;
    slot.enchantId = enchantId;
    slot.chibi?.setEnchant(slot.def ? enchantId : null);
    this.syncArenaFighters();
  }

  public syncPlotMiners(chibiIds: (string | null)[]): void {
    this.lastSyncedMinerIds = [...chibiIds];
    for (let i = 0; i < this.pedestals.length; i++) {
      const nextId = chibiIds[i] ?? null;
      if ((this.pedestals[i].def?.id ?? null) !== nextId) {
        this.setPlotChibi(i, nextId);
      }
    }
    this.shopAltarStage?.syncPlazaMiners(chibiIds);
  }

  public setPlotChibi(slotIndex: number, chibiId: string | null): void {
    const slot = this.pedestals[slotIndex];
    if (!slot) return;
    const def = chibiId ? getChibiById(chibiId) ?? null : null;
    if (slot.chibi) {
      slot.root.removeChild(slot.chibi.root);
      slot.chibi.destroy();
      slot.chibi = null;
    }
    slot.def = def;
    const targetPhase = computeInitialAttackDelay(slotIndex);
    const phaseOffset =
      (targetPhase - (this.elapsed % CHIBI_ATTACK_INTERVAL_SEC) + CHIBI_ATTACK_INTERVAL_SEC) %
      CHIBI_ATTACK_INTERVAL_SEC;
    slot.attackCooldown = phaseOffset < 0.04 ? phaseOffset + CHIBI_ATTACK_INTERVAL_SEC : phaseOffset;
    if (def) {
      const targetH = this.getActivePedestalPos(slotIndex)?.h ?? 94;
      const sprite = new ChibiSprite2D(def, { targetHeight: targetH, phaseOffset: slotIndex * 0.85 });
      sprite.setFacing(1);
      sprite.setEnchant(slot.enchantId);
      slot.chibi = sprite;
      slot.root.addChild(sprite.root);
    }
    this.redrawPedestalPad(slot);
    this.syncArenaFighters();
  }

  public getPlotChibi(slotIndex: number): ChibiDef | null {
    return this.pedestals[slotIndex]?.def ?? null;
  }

  public setOverclockActive(active: boolean, tier: 0 | OverclockTier = active ? 1 : 0): void {
    const nextTier: 0 | OverclockTier = active ? (tier === 2 || tier === 3 ? tier : 1) : 0;
    this.weatherFx.setFeverTier(nextTier);
    this.pit.setOverclockTier(nextTier);
  }

  public setTacticalState(next: TacticalStageState): void {
    if (
      this.tacticalState.focusActive === next.focusActive &&
      this.tacticalState.burstActive === next.burstActive &&
      this.tacticalState.focusedNodeId === next.focusedNodeId &&
      this.tacticalState.focusMineDmgMult === next.focusMineDmgMult &&
      this.tacticalState.burstCritChanceBonus === next.burstCritChanceBonus &&
      this.tacticalState.burstCritDmgBonus === next.burstCritDmgBonus
    ) {
      return;
    }
    this.tacticalState = { ...next };
    this.pit.setTacticalFocusState(next.focusActive, next.focusedNodeId);
    this.towerArena?.setTacticalState(next.focusActive, next.burstActive);
    this.omegaArena?.setTacticalState(next.focusActive, next.burstActive);
    this.riftArena?.setTacticalState(next.focusActive, next.burstActive);
  }

  public setAscensionPerks(opts: { overkillSplash: boolean; dualPitEvent: boolean }): void {
    this.overkillSplashEnabled = opts.overkillSplash;
    this.dualPitEventEnabled = opts.dualPitEvent;
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    this.host.setQuality(quality);
    this.weatherFx.setQualityScale(quality === 'low' ? 0 : quality === 'medium' ? 0.5 : 1);
  }

  public setModalBackdropThrottled(throttled: boolean): void {
    this.modalThrottled = throttled;
  }

  public setAdPaused(paused: boolean): void {
    this.host.setAdPaused(paused);
  }

  public setTransitionPaused(paused: boolean): void {
    this.transitionPaused = paused;
  }

  public setPageHidden(hidden: boolean): void {
    this.host.setPageHidden(hidden);
  }

  public setFpsCap(cap: FpsCap): void {
    this.host.setFpsCap(cap);
  }

  public setRiftGateStatus(isOpen: boolean, _labelText: string): void {
    if (this.riftIsOpen === isOpen) return;
    this.riftIsOpen = isOpen;
    this.redrawRiftGate();
  }

  /** Awaits PixiJS renderer setup, active mode backdrop, all mode sprites/arenas, and initial rendered frames. */
  public async waitUntilReady(onProgress?: (progress01: number, phase: string) => void): Promise<void> {
    await this.waitUntilModeReady(this.mode, onProgress);
  }

  /** Awaits full readiness and 2 rendered frames for any SceneMode (`mine`, `shop`, `altar`, `fusion`, `tower`, `omega`, `rift`). */
  public async waitUntilModeReady(
    mode: SceneMode,
    onProgress?: (progress01: number, phase: string) => void
  ): Promise<void> {
    if (this.destroyed) return;

    onProgress?.(0.15, 'Initializing 2D canvas...');
    await this.host.whenInitialized();
    if (this.destroyed) return;

    onProgress?.(0.4, 'Loading stage backdrop...');
    const stageTasks: Promise<unknown>[] = [this.host.waitForBackdropReady(6000)];
    if (mode === 'mine') {
      stageTasks.push(...this.startupAssetPromises);
    }
    await Promise.allSettled(stageTasks);
    if (this.destroyed) return;

    onProgress?.(0.68, 'Loading Chibis, props & targets...');
    if (mode === 'shop' || mode === 'altar') {
      await this.shopAltarStage?.whenReady();
    } else if (mode === 'fusion') {
      await this.fusionStage?.whenReady();
    } else if (mode === 'tower') {
      await this.towerArena?.whenReady();
    } else if (mode === 'omega') {
      await this.omegaArena?.whenReady();
    } else if (mode === 'rift') {
      await this.riftArena?.whenReady();
    } else {
      const chibiTasks = this.pedestals
        .map((slot) => slot.chibi?.whenReady())
        .filter((p): p is Promise<void> => Boolean(p));
      await Promise.allSettled([...chibiTasks, this.pit.waitForLoadedArt()]);
    }
    if (this.destroyed) return;

    onProgress?.(0.82, 'Preparing combat VFX...');
    await preloadTierAttackVfx();
    if (this.destroyed) return;

    this.host.syncViewportLayout();
    if (mode === 'mine') {
      this.redrawRiftGate();
    }
    this.emitHudAnchors();

    onProgress?.(0.92, 'Rendering scene frame...');
    await this.host.waitForFrames(2, 2500);
    if (this.destroyed) return;

    this.emitHudAnchors();
    onProgress?.(1, 'Scene rendered!');
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.pedestals.forEach((s) => s.chibi?.destroy());
    this.pit.destroy();
    this.vfx.destroy();
    this.weatherFx.destroy();
    this.shopAltarStage?.destroy();
    this.fusionStage?.destroy();
    this.towerArena?.destroy();
    this.omegaArena?.destroy();
    this.riftArena?.destroy();
    this.host.destroy();
  }
}
