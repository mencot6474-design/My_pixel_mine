import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import {
  type ChibiAnimState,
  type ChibiDef,
  LEFT_FACING_ATTACK_IDS,
  LEFT_FACING_WALK_IDS,
} from '../game/ChibiCatalog';
import { getEnchantById } from '../game/GameData';
import { getSpriteFootAnchorY, loadCrispSpriteTexture } from './SpriteAssetBank';

export const ENCHANT_AURA_COLS = 4;
export const ENCHANT_AURA_ROWS = 2;
export const ENCHANT_AURA_FRAME_COUNT = ENCHANT_AURA_COLS * ENCHANT_AURA_ROWS;
export const ENCHANT_AURA_FPS = 14;
export const ENCHANT_AURA_SIZE_RATIO = 1.62;

const auraFramesCache = new Map<string, Texture[]>();
const auraFramesPromises = new Map<string, Promise<Texture[] | null>>();

/** Computes the active 4x2 atlas frame index at 14 FPS (Blazing loops steady frames 2..7). */
export function getEnchantAuraFrameIndex(
  enchantId: string | null,
  elapsedSec: number,
  phaseOffset = 0
): number {
  const startFrame = enchantId === 'blazing' ? 2 : 0;
  const loopLen = ENCHANT_AURA_FRAME_COUNT - startFrame;
  const step = Math.max(0, Math.floor((elapsedSec + phaseOffset * 0.4) * ENCHANT_AURA_FPS));
  return startFrame + (step % loopLen);
}

function loadEnchantAuraFrames(enchantId: string): Promise<Texture[] | null> {
  const cached = auraFramesCache.get(enchantId);
  if (cached) return Promise.resolve(cached);

  const pending = auraFramesPromises.get(enchantId);
  if (pending) return pending;

  const promise = loadCrispSpriteTexture(`/enchants/auras/${enchantId}.webp`, true)
    .then((tex) => {
      if (!tex?.source || tex.width < ENCHANT_AURA_COLS || tex.height < ENCHANT_AURA_ROWS) {
        return null;
      }
      const cellW = Math.floor(tex.width / ENCHANT_AURA_COLS);
      const cellH = Math.floor(tex.height / ENCHANT_AURA_ROWS);
      const frames: Texture[] = [];
      for (let row = 0; row < ENCHANT_AURA_ROWS; row++) {
        for (let col = 0; col < ENCHANT_AURA_COLS; col++) {
          frames.push(
            new Texture({
              source: tex.source,
              frame: new Rectangle(col * cellW, row * cellH, cellW, cellH),
            })
          );
        }
      }
      auraFramesCache.set(enchantId, frames);
      return frames;
    })
    .catch(() => null);

  auraFramesPromises.set(enchantId, promise);
  return promise;
}

export interface ChibiSprite2DOptions {
  targetHeight?: number;
  phaseOffset?: number;
  interactive?: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Crisp 2D PixiJS v8 character sprite anchored at the feet so idle breathing and weight shift
 * remain firmly planted in place on the podium with smooth dual-sprite cross-faded attack motion.
 */
export class ChibiSprite2D {
  public readonly root = new Container();
  private readonly stageGroup = new Container();
  private readonly auraSprite = new Sprite();
  private readonly animGroup = new Container();
  private readonly sprite = new Sprite();
  private readonly attackSprite = new Sprite();

  private readonly def: ChibiDef;
  private readonly targetHeight: number;
  private readonly phaseOffset: number;

  private animState: ChibiAnimState = 'idle';
  private facing: 1 | -1 = 1;
  private highlighted = false;
  private attackTimer = 0;
  private attackDuration = 0.35;
  private currentPoseBlend = 0;
  private attackPoseReady = false;
  private disposed = false;
  private idlePixelHeight: number | null = null;
  private enchantId: string | null = null;
  private auraFrames: Texture[] | null = null;
  private lastAuraFrameIdx = -1;
  private poseReadyPromise: Promise<void>;
  private auraReadyPromise: Promise<void> | null = null;

  constructor(def: ChibiDef, opts: ChibiSprite2DOptions = {}) {
    this.def = def;
    this.targetHeight = opts.targetHeight ?? 118;
    this.phaseOffset = opts.phaseOffset ?? 0;

    this.auraSprite.anchor.set(0.5, 0.94);
    this.auraSprite.visible = false;
    this.auraSprite.alpha = 0.92;

    this.sprite.anchor.set(0.5, 1.0);
    this.sprite.visible = false;

    this.attackSprite.anchor.set(0.5, 1.0);
    this.attackSprite.visible = false;
    this.attackSprite.alpha = 0;

    this.animGroup.addChild(this.sprite, this.attackSprite);
    this.stageGroup.addChild(this.auraSprite, this.animGroup);
    this.root.addChild(this.stageGroup);

    if (opts.interactive) {
      this.root.eventMode = 'static';
      this.root.cursor = 'pointer';
    }

    this.poseReadyPromise = Promise.allSettled([
      this.applyBasePose('idle'),
      this.preloadAttackPose(),
    ]).then(() => undefined);
  }

  /** Resolves when initial idle/attack textures and any active enchant aura have finished loading. */
  public async whenReady(): Promise<void> {
    await Promise.allSettled([
      this.poseReadyPromise,
      this.auraReadyPromise ?? Promise.resolve(),
    ]);
  }

  private getPoseUrl(state: ChibiAnimState): string {
    if (state === 'dash') return this.def.poses.walk;
    if (state === 'attack') return this.def.poses.attack;
    if (state === 'aura') return this.def.poses.pose;
    return this.def.poses.idle;
  }

  private async preloadAttackPose(): Promise<void> {
    const smooth = Boolean(this.def.smoothFilter);
    const url = this.def.poses.attack;
    try {
      const [atkTex, idleTex] = await Promise.all([
        loadCrispSpriteTexture(url, smooth),
        this.idlePixelHeight !== null
          ? Promise.resolve(null)
          : loadCrispSpriteTexture(this.def.poses.idle, smooth),
      ]);
      if (this.disposed) return;
      if (idleTex && this.idlePixelHeight === null) {
        this.idlePixelHeight = Math.max(1, idleTex.height);
      }
      const refHeight = this.idlePixelHeight ?? Math.max(1, atkTex.height);
      const poseRatio = Math.max(0.55, Math.min(1.85, atkTex.height / refHeight));
      const scale = (this.targetHeight * poseRatio * (this.def.poseScale ?? 1)) / Math.max(1, atkTex.height);
      const footAnchorY = getSpriteFootAnchorY(url, atkTex);
      const flipX = LEFT_FACING_ATTACK_IDS.has(this.def.id) ? -1 : 1;

      this.attackSprite.texture = atkTex;
      this.attackSprite.anchor.set(0.5, footAnchorY);
      this.attackSprite.scale.set(scale * flipX, scale);
      this.attackPoseReady = true;
    } catch {
      // Safe no-op in headless/test environments without DOM/canvas assets
    }
  }

  private async applyBasePose(state: ChibiAnimState): Promise<void> {
    if (state === 'attack') return;
    const smooth = Boolean(this.def.smoothFilter);
    const url = this.getPoseUrl(state);
    try {
      const [tex, idleTex] = await Promise.all([
        loadCrispSpriteTexture(url, smooth),
        this.idlePixelHeight !== null
          ? Promise.resolve(null)
          : loadCrispSpriteTexture(this.def.poses.idle, smooth),
      ]);
      if (this.disposed || this.animState !== state) return;
      if (idleTex && this.idlePixelHeight === null) {
        this.idlePixelHeight = Math.max(1, idleTex.height);
      }
      const refHeight = this.idlePixelHeight ?? Math.max(1, tex.height);
      const poseRatio = Math.max(0.55, Math.min(1.85, tex.height / refHeight));
      const scale = (this.targetHeight * poseRatio * (this.def.poseScale ?? 1)) / Math.max(1, tex.height);
      const footAnchorY = getSpriteFootAnchorY(url, tex);
      const walkFlip =
        state === 'dash' && (this.def.walkFacesLeft || LEFT_FACING_WALK_IDS.has(this.def.id)) ? -1 : 1;

      this.sprite.texture = tex;
      this.sprite.anchor.set(0.5, footAnchorY);
      this.sprite.scale.set(scale * walkFlip, scale);
      this.sprite.visible = true;
    } catch {
      // Safe no-op in headless/test environments without DOM/canvas assets
    }
  }

  public setState(state: ChibiAnimState): void {
    if (this.animState === state) return;
    this.animState = state;
    if (state !== 'attack') {
      void this.applyBasePose(state);
    }
  }

  public setFacing(dir: 1 | -1): void {
    this.facing = dir;
  }

  public setHighlighted(highlighted: boolean): void {
    this.highlighted = highlighted;
  }

  private applyAuraFrames(frames: Texture[]): void {
    if (this.disposed || frames.length < ENCHANT_AURA_FRAME_COUNT) return;
    this.auraFrames = frames;
    const cellH = Math.max(1, frames[0].height);
    const scale = (this.targetHeight * ENCHANT_AURA_SIZE_RATIO) / cellH;
    this.auraSprite.scale.set(scale);
    const initialIdx = getEnchantAuraFrameIndex(this.enchantId, 0, this.phaseOffset);
    this.lastAuraFrameIdx = initialIdx;
    this.auraSprite.texture = frames[initialIdx];
    this.auraSprite.visible = true;
  }

  public setEnchant(enchantId: string | null): void {
    const nextId = enchantId && getEnchantById(enchantId) ? enchantId : null;
    if (nextId === this.enchantId) return;

    this.enchantId = nextId;
    this.auraFrames = null;
    this.lastAuraFrameIdx = -1;
    this.auraSprite.visible = false;

    if (!nextId) return;

    const cached = auraFramesCache.get(nextId);
    if (cached) {
      this.applyAuraFrames(cached);
      return;
    }

    this.auraReadyPromise = loadEnchantAuraFrames(nextId).then((frames) => {
      if (!frames || this.disposed || this.enchantId !== nextId) return;
      this.applyAuraFrames(frames);
    });
  }

  public getEnchantId(): string | null {
    return this.enchantId;
  }

  public triggerAttackSwing(targetDx = 0, _targetDy = 0, duration = 0.35): void {
    this.attackDuration = Math.max(0.28, Math.min(0.36, duration * 1.15));
    this.attackTimer = this.attackDuration;
    if (Math.abs(targetDx) > 4) {
      this.facing = targetDx >= 0 ? 1 : -1;
    }
  }

  public update(dtSec: number, elapsed: number): void {
    if (this.disposed) return;

    // Continuous planted-foot idle breathing baseline (used as blend endpoint for seamless transitions)
    const idleTime = elapsed * 2.1 + this.phaseOffset;
    const breath = Math.sin(idleTime) * 0.55 + Math.sin(idleTime * 2.0 + 0.5) * 0.18;
    const sway = Math.sin(elapsed * 1.35 + this.phaseOffset * 1.3);
    const idleSy = 1 + breath * 0.032;
    const idleSx = 1 - breath * 0.014;
    const idleSkewX = sway * 0.028;

    let sx = idleSx;
    let sy = idleSy;
    let rot = 0;
    let skewX = idleSkewX;
    let targetPoseBlend = 0;

    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dtSec);
      const t = 1 - this.attackTimer / this.attackDuration;

      // Smooth dual-sprite cross-fade target: ramp quickly into attack, hold strike, ease cleanly back to idle
      targetPoseBlend = t < 0.52 ? smoothstep(0.0, 0.24, t) : 1 - smoothstep(0.52, 1.0, t);

      // In-place grounded motion envelope (wind-up squash -> forward upper-body lean -> smooth settle)
      const windup = t < 0.24 ? Math.sin((t / 0.24) * Math.PI) : 0;
      const strikeEnv = t >= 0.18 ? Math.sin(clamp01((t - 0.18) / 0.82) * Math.PI) * (1 - clamp01((t - 0.18) / 0.82) * 0.2) : 0;

      const atkSx = 1 + windup * 0.06 + strikeEnv * 0.06;
      const atkSy = 1 - windup * 0.07 + strikeEnv * 0.05;
      const atkSkewX = -windup * 0.07 + strikeEnv * 0.11;
      const atkRot = strikeEnv * 0.06;

      const motionMix = smoothstep(0, 0.1, t) * (1 - smoothstep(0.82, 1.0, t));
      sx = lerp(idleSx, atkSx, motionMix);
      sy = lerp(idleSy, atkSy, motionMix);
      skewX = lerp(idleSkewX, atkSkewX, motionMix);
      rot = lerp(0, atkRot, motionMix);
    }

    // Frame-rate-independent exponential smoothing prevents pose snap if attack re-triggers early
    const blendRate = targetPoseBlend > this.currentPoseBlend ? 22 : 16;
    const alphaStep = 1 - Math.exp(-blendRate * Math.max(0, dtSec));
    this.currentPoseBlend = clamp01(lerp(this.currentPoseBlend, targetPoseBlend, alphaStep));
    const poseBlend = this.currentPoseBlend;

    if (this.attackPoseReady && this.animState === 'idle') {
      this.sprite.visible = poseBlend < 0.999;
      this.sprite.alpha = 1 - poseBlend;
      this.attackSprite.visible = poseBlend > 0.001;
      this.attackSprite.alpha = poseBlend;
    } else {
      this.sprite.visible = true;
      this.sprite.alpha = 1;
      this.attackSprite.visible = false;
      this.attackSprite.alpha = 0;
    }

    const oy = this.highlighted ? -4 : 0;
    const hlScale = this.highlighted ? 1.1 : 1;
    if (this.auraFrames && this.auraFrames.length >= ENCHANT_AURA_FRAME_COUNT) {
      const frameIdx = getEnchantAuraFrameIndex(this.enchantId, elapsed, this.phaseOffset);
      if (frameIdx !== this.lastAuraFrameIdx) {
        this.lastAuraFrameIdx = frameIdx;
        this.auraSprite.texture = this.auraFrames[frameIdx];
      }
      this.auraSprite.position.set(0, oy);
      const cellH = Math.max(1, this.auraFrames[0].height);
      const auraScale = ((this.targetHeight * ENCHANT_AURA_SIZE_RATIO) / cellH) * hlScale;
      this.auraSprite.scale.set(auraScale);
      this.auraSprite.visible = true;
    } else {
      this.auraSprite.visible = false;
    }

    this.animGroup.position.set(0, oy);
    this.animGroup.rotation = this.facing * rot;
    this.animGroup.skew.set(this.facing * skewX, 0);
    this.animGroup.scale.set(this.facing * sx * hlScale, sy * hlScale);
  }

  public getDef(): ChibiDef {
    return this.def;
  }

  public destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.destroy({ children: true });
  }
}
