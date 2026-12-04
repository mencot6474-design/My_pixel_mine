import { Container, Sprite, type Texture } from 'pixi.js';
import type { ChibiRarity } from '../game/ChibiCatalog';
import { getCachedSpriteSheetFrames, loadSpriteSheetFrames } from './SpriteAssetBank';

export type AttackVfxTier = 'basic' | 'arcane' | 'fusion' | 'twin' | 'novel' | 'anomaly' | 'omega';

export const ATTACK_VFX_COLS = 4;
export const ATTACK_VFX_ROWS = 2;
export const ATTACK_VFX_FRAME_COUNT = ATTACK_VFX_COLS * ATTACK_VFX_ROWS;
export const ATTACK_LASER_PATH = '/vfx/attacks/tier_lasers.webp';
export const ATTACK_LASER_ROWS = 7;
const LASER_ORIGIN_ANCHOR_X = 102 / 1024;
const LASER_BEAM_SPAN_PX = 871;
const LASER_IMPACT_DELAY_SEC = 0.035;
const MAX_ACTIVE_ATTACK_FX = 14;
const MAX_ACTIVE_LASER_FX = 14;

export interface AttackTierVfxSpec {
  path: string;
  baseSize: number;
  ultMult: number;
  fps: number;
  maxAngleRad: number;
  allowMirror: boolean;
  laserIndex: number;
  laserScaleY: number;
}

export const ATTACK_TIER_VFX_SPECS: Record<AttackVfxTier, AttackTierVfxSpec> = {
  basic: {
    path: '/vfx/attacks/basic_slash.webp',
    baseSize: 196,
    ultMult: 1.22,
    fps: 24,
    maxAngleRad: 0.28,
    allowMirror: true,
    laserIndex: 0,
    laserScaleY: 0.42,
  },
  arcane: {
    path: '/vfx/attacks/arcane_crystal.webp',
    baseSize: 218,
    ultMult: 1.22,
    fps: 23,
    maxAngleRad: 0.22,
    allowMirror: false,
    laserIndex: 1,
    laserScaleY: 0.48,
  },
  fusion: {
    path: '/vfx/attacks/fusion.webp',
    baseSize: 228,
    ultMult: 1.22,
    fps: 22,
    maxAngleRad: 0.08,
    allowMirror: false,
    laserIndex: 2,
    laserScaleY: 0.5,
  },
  twin: {
    path: '/vfx/attacks/twin.webp',
    baseSize: 234,
    ultMult: 1.22,
    fps: 22,
    maxAngleRad: 0.08,
    allowMirror: false,
    laserIndex: 3,
    laserScaleY: 0.52,
  },
  novel: {
    path: '/vfx/attacks/novel.webp',
    baseSize: 248,
    ultMult: 1.22,
    fps: 21,
    maxAngleRad: 0.06,
    allowMirror: false,
    laserIndex: 6,
    laserScaleY: 0.54,
  },
  anomaly: {
    path: '/vfx/attacks/anomaly.webp',
    baseSize: 252,
    ultMult: 1.22,
    fps: 22,
    maxAngleRad: 0.1,
    allowMirror: false,
    laserIndex: 5,
    laserScaleY: 0.54,
  },
  omega: {
    path: '/vfx/attacks/omega.webp',
    baseSize: 268,
    ultMult: 1.22,
    fps: 21,
    maxAngleRad: 0.08,
    allowMirror: false,
    laserIndex: 4,
    laserScaleY: 0.58,
  },
};

const RARITY_TO_ATTACK_TIER: Record<ChibiRarity, AttackVfxTier> = {
  common: 'basic',
  uncommon: 'basic',
  rare: 'basic',
  epic: 'basic',
  legendary: 'basic',
  rainbow: 'basic',
  mythic: 'basic',
  exotic: 'arcane',
  secret: 'arcane',
  fusion: 'fusion',
  limited: 'arcane',
  twin: 'twin',
  novel: 'novel',
  anomaly: 'anomaly',
  omega: 'omega',
};

/** Resolves the 4x2 attack sprite sheet tier for a Chibi rarity. */
export function resolveAttackVfxTier(rarity?: ChibiRarity): AttackVfxTier {
  if (!rarity) return 'basic';
  return RARITY_TO_ATTACK_TIER[rarity] ?? 'basic';
}

export function parseVfxColor(hex: string | undefined, fallback = 0x38bdf8): number {
  if (!hex) return fallback;
  const val = Number.parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(val) ? val : fallback;
}

export const CHIBI_ATTACK_INTERVAL_SEC = 0.5;
export const CHIBI_ATTACK_STAGGER_STEP_SEC = 0.1;

/** Returns the fixed 0.5s attack cadence shared by all Chibis. */
export function computeStaggeredAttackInterval(
  _slotIndex: number,
  _miningMult = 1,
  _rng: () => number = Math.random
): number {
  return CHIBI_ATTACK_INTERVAL_SEC;
}

/** Returns evenly spaced initial delays (`0.05s..0.45s`) so equipped Chibis never strike together. */
export function computeInitialAttackDelay(slotIndex: number, _rng: () => number = Math.random): number {
  return Math.round((0.05 + (Math.abs(slotIndex) % 5) * CHIBI_ATTACK_STAGGER_STEP_SEC) * 100) / 100;
}

interface ActiveAttackSpriteFx {
  sprite: Sprite;
  frames: Texture[];
  elapsed: number;
  delay: number;
  fps: number;
  lastFrameIdx: number;
}

interface ActiveLaserBeamFx {
  sprite: Sprite;
  elapsed: number;
  duration: number;
  targetScaleX: number;
  baseScaleY: number;
}

export interface TierAttackSpawnOptions {
  fromX?: number;
  fromY?: number;
  isUlt?: boolean;
  isCrit?: boolean;
  scatterPx?: number;
  scaleMult?: number;
}

let preloadPromise: Promise<void> | null = null;

/** Preloads all 7 tier attack sprite sheets and the 7-row laser atlas once in browser environments. */
export function preloadTierAttackVfx(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  if (preloadPromise) return preloadPromise;
  const tasks: Promise<unknown>[] = [
    loadSpriteSheetFrames(ATTACK_LASER_PATH, 1, ATTACK_LASER_ROWS, true),
    ...Object.values(ATTACK_TIER_VFX_SPECS).map((spec) =>
      loadSpriteSheetFrames(spec.path, ATTACK_VFX_COLS, ATTACK_VFX_ROWS, true)
    ),
  ];
  preloadPromise = Promise.allSettled(tasks).then(() => undefined);
  return preloadPromise;
}

/**
 * Pooled PixiJS v8 tier-matched mini laser + 4x2 animated impact sprite VFX manager.
 */
export class SkillVfx2D {
  public readonly root = new Container();
  private readonly fxLayer = new Container();
  private readonly laserLayer = new Container();
  private readonly impactLayer = new Container();
  private readonly active: ActiveAttackSpriteFx[] = [];
  private readonly activeLasers: ActiveLaserBeamFx[] = [];
  private readonly pool: Sprite[] = [];
  private readonly laserPool: Sprite[] = [];
  private destroyed = false;

  constructor() {
    this.root.eventMode = 'none';
    this.fxLayer.eventMode = 'none';
    this.laserLayer.eventMode = 'none';
    this.impactLayer.eventMode = 'none';
    this.fxLayer.addChild(this.laserLayer, this.impactLayer);
    this.root.addChild(this.fxLayer);
    preloadTierAttackVfx();
  }

  private acquireImpactSprite(): Sprite {
    const reused = this.pool.pop();
    if (reused) {
      reused.visible = true;
      return reused;
    }
    const sprite = new Sprite();
    sprite.anchor.set(0.5, 0.5);
    sprite.eventMode = 'none';
    this.impactLayer.addChild(sprite);
    return sprite;
  }

  private acquireLaserSprite(): Sprite {
    const reused = this.laserPool.pop();
    if (reused) {
      reused.visible = true;
      return reused;
    }
    const sprite = new Sprite();
    sprite.anchor.set(LASER_ORIGIN_ANCHOR_X, 0.5);
    sprite.eventMode = 'none';
    this.laserLayer.addChild(sprite);
    return sprite;
  }

  private recycleImpact(entry: ActiveAttackSpriteFx): void {
    entry.sprite.visible = false;
    this.pool.push(entry.sprite);
  }

  private recycleLaser(entry: ActiveLaserBeamFx): void {
    entry.sprite.visible = false;
    this.laserPool.push(entry.sprite);
  }

  private spawnTierLaser(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    spec: AttackTierVfxSpec,
    opts: TierAttackSpawnOptions
  ): boolean {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dist = Math.hypot(dx, dy);
    if (dist < 16) return false;

    const laserFrames = getCachedSpriteSheetFrames(ATTACK_LASER_PATH, 1, ATTACK_LASER_ROWS, true);
    const tex = laserFrames?.[spec.laserIndex];
    if (!tex) {
      if (typeof document !== 'undefined') {
        void loadSpriteSheetFrames(ATTACK_LASER_PATH, 1, ATTACK_LASER_ROWS, true);
      }
      return false;
    }

    if (this.activeLasers.length >= MAX_ACTIVE_LASER_FX) {
      const oldest = this.activeLasers.shift();
      if (oldest) this.recycleLaser(oldest);
    }

    const sprite = this.acquireLaserSprite();
    const targetScaleX = dist / LASER_BEAM_SPAN_PX;
    const thicknessMult = opts.isUlt ? 1.28 : opts.isCrit ? 1.12 : 1;
    const baseScaleY = spec.laserScaleY * thicknessMult * (opts.scaleMult ?? 1);

    sprite.texture = tex;
    sprite.position.set(fromX, fromY);
    sprite.rotation = Math.atan2(dy, dx);
    sprite.scale.set(targetScaleX * 0.24, baseScaleY * 0.85);
    sprite.alpha = 1;
    sprite.tint = 0xffffff;

    this.activeLasers.push({
      sprite,
      elapsed: 0,
      duration: opts.isUlt ? 0.24 : 0.19,
      targetScaleX,
      baseScaleY,
    });
    return true;
  }

  /**
   * Spawns a tier-matched mini laser (when `fromX, fromY` are provided) followed by the
   * 4x2 animated impact sprite centered at `(x, y)`.
   */
  public spawnTierAttack(
    x: number,
    y: number,
    rarity?: ChibiRarity,
    opts: TierAttackSpawnOptions = {}
  ): void {
    if (this.destroyed) return;
    const tier = resolveAttackVfxTier(rarity);
    const spec = ATTACK_TIER_VFX_SPECS[tier];

    const scatter = opts.scatterPx ?? 0;
    const ox = scatter > 0 ? (Math.random() * 2 - 1) * scatter : 0;
    const oy = scatter > 0 ? (Math.random() * 2 - 1) * (scatter * 0.72) : 0;
    const targetX = x + ox;
    const targetY = y + oy;

    let firedLaser = false;
    if (opts.fromX !== undefined && opts.fromY !== undefined) {
      firedLaser = this.spawnTierLaser(opts.fromX, opts.fromY, targetX, targetY, spec, opts);
    }

    const frames = getCachedSpriteSheetFrames(spec.path, ATTACK_VFX_COLS, ATTACK_VFX_ROWS, true);
    if (!frames || frames.length < ATTACK_VFX_FRAME_COUNT) {
      if (typeof document !== 'undefined') {
        void loadSpriteSheetFrames(spec.path, ATTACK_VFX_COLS, ATTACK_VFX_ROWS, true);
      }
      return;
    }

    if (this.active.length >= MAX_ACTIVE_ATTACK_FX) {
      const oldest = this.active.shift();
      if (oldest) this.recycleImpact(oldest);
    }

    const sprite = this.acquireImpactSprite();
    const tierMult = opts.isUlt ? spec.ultMult : opts.isCrit ? 1.1 : 1;
    const targetH = spec.baseSize * tierMult * (opts.scaleMult ?? 1);
    const scale = targetH / Math.max(1, frames[0].height);
    const flipX = spec.allowMirror && Math.random() < 0.5 ? -1 : 1;
    const delay = firedLaser ? LASER_IMPACT_DELAY_SEC : 0;

    sprite.position.set(targetX, targetY);
    sprite.rotation = (Math.random() * 2 - 1) * spec.maxAngleRad;
    sprite.scale.set(scale * flipX, scale);
    sprite.alpha = 1;
    sprite.tint = 0xffffff;
    sprite.texture = frames[0];
    sprite.visible = delay === 0;

    this.active.push({
      sprite,
      frames,
      elapsed: 0,
      delay,
      fps: opts.isUlt ? spec.fps * 0.88 : spec.fps,
      lastFrameIdx: 0,
    });
  }

  public spawnSlash(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    _colorHex?: string,
    isUlt = false,
    rarity?: ChibiRarity
  ): void {
    this.spawnTierAttack(x2, y2, rarity, { fromX: x1, fromY: y1, isUlt });
  }

  public spawnRing(
    _x: number,
    _y: number,
    _startR: number,
    _endR: number,
    _colorHex?: string,
    _maxLife = 0.42,
    _lineWidth = 4
  ): void {}

  public spawnSparks(_x: number, _y: number, _colorHex?: string, _count = 8): void {}

  public update(dtSec: number): void {
    if (this.destroyed) return;

    for (let i = this.activeLasers.length - 1; i >= 0; i--) {
      const beam = this.activeLasers[i];
      beam.elapsed += dtSec;
      const p = beam.elapsed / beam.duration;
      if (p >= 1) {
        this.activeLasers.splice(i, 1);
        this.recycleLaser(beam);
        continue;
      }

      const extendT = Math.min(1, p / 0.24);
      const easeExtend = 1 - (1 - extendT) * (1 - extendT);
      const lenFrac = 0.24 + 0.78 * easeExtend;
      const fadeFrac = p <= 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      const thickFrac = p <= 0.55 ? 0.85 + 0.25 * extendT : 1.1 - 0.5 * ((p - 0.55) / 0.45);

      beam.sprite.scale.set(beam.targetScaleX * lenFrac, beam.baseScaleY * thickFrac);
      beam.sprite.alpha = Math.max(0, Math.min(1, fadeFrac));
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const entry = this.active[i];
      if (entry.delay > 0) {
        entry.delay -= dtSec;
        if (entry.delay > 0) continue;
        entry.sprite.visible = true;
        entry.elapsed = -entry.delay;
        entry.delay = 0;
      } else {
        entry.elapsed += dtSec;
      }

      const framePos = entry.elapsed * entry.fps;
      const frameIdx = Math.floor(framePos);

      if (frameIdx >= ATTACK_VFX_FRAME_COUNT) {
        this.active.splice(i, 1);
        this.recycleImpact(entry);
        continue;
      }

      if (frameIdx !== entry.lastFrameIdx) {
        entry.lastFrameIdx = frameIdx;
        entry.sprite.texture = entry.frames[frameIdx];
      }

      if (frameIdx === ATTACK_VFX_FRAME_COUNT - 1) {
        const tailFrac = Math.max(0, Math.min(1, framePos - (ATTACK_VFX_FRAME_COUNT - 1)));
        entry.sprite.alpha = 1 - tailFrac * 0.7;
      }
    }
  }

  public clear(): void {
    while (this.activeLasers.length > 0) {
      const beam = this.activeLasers.pop();
      if (beam) this.recycleLaser(beam);
    }
    while (this.active.length > 0) {
      const entry = this.active.pop();
      if (entry) this.recycleImpact(entry);
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clear();
    this.pool.length = 0;
    this.laserPool.length = 0;
    this.root.destroy({ children: true });
  }
}
