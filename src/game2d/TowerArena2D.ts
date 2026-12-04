import { Container, Graphics, Sprite } from 'pixi.js';
import { CHIBI_CATALOG, getChibiById } from '../game/ChibiCatalog';
import type {
  MineSceneCallbacks,
  PlotAnchorScreen,
  TowerOreBarScreen,
} from '../game/StageContract';
import { type TowerWaveOreState } from '../game/TowerData';
import { type ArenaFighterConfig2D, ArenaSquad2D, type ArenaSquadSlotPos } from './ArenaSquad2D';
import { ChibiSprite2D } from './ChibiSprite2D';
import { SkillVfx2D } from './SkillVfx2D';
import { loadCrispSpriteTexture } from './SpriteAssetBank';

interface WaveOreSlot2D {
  index: number;
  x: number;
  y: number;
  root: Container;
  sprite: Sprite;
  state: TowerWaveOreState | null;
}

/** 5 circular floor rune pads on the left side of `public/stages/tower_arena.jpg` (1280x720 space). */
const TOWER_SQUAD_POSITIONS: readonly ArenaSquadSlotPos[] = [
  { x: 207, y: 328, h: 86 },
  { x: 155, y: 475, h: 88 },
  { x: 353, y: 334, h: 88 },
  { x: 351, y: 476, h: 90 },
  { x: 499, y: 401, h: 94 },
];

/** 5 wave ore slots centered inside the glowing blue-gold rune circle on the right of `tower_arena.jpg`. */
const WAVE_ORE_POSITIONS: readonly { x: number; y: number }[] = [
  { x: 824, y: 368 },
  { x: 1050, y: 368 },
  { x: 937, y: 416 },
  { x: 816, y: 478 },
  { x: 1058, y: 478 },
];

const BOSS_POS = { x: 937, y: 418 };

const SHIELD_CENTER_Y = -86;
const SHIELD_RADIUS = 114;
const SHIELD_HEX_SIDES = 6;

/**
 * 2D PixiJS v8 Gem Tower Battle Arena ('tower') with Void/Eclipse cyber floor,
 * spotlight beam, 5-fighter left formation, and cratered wave ores or Boss Monolith.
 */
export class TowerArena2D {
  public readonly root = new Container();
  private readonly bgGfx = new Graphics();
  private readonly deckSprite = new Sprite();
  private readonly oresLayer = new Container();
  private readonly bossRoot = new Container();
  private readonly bossPadGfx = new Graphics();
  private readonly bossShieldGfx = new Graphics();
  private readonly squad = new ArenaSquad2D(TOWER_SQUAD_POSITIONS);
  private readonly vfx = new SkillVfx2D();

  private readonly waveSlots: WaveOreSlot2D[] = [];
  private bossSprite: ChibiSprite2D | null = null;
  private bossChibiId = 'void-asura';
  private isBossWave = false;
  private bossShieldActive = false;
  private paused = false;
  private shieldAnimElapsed = 0;
  private focusActive = false;
  private burstActive = false;
  private readonly pendingOrePromises = new Map<number, Promise<void>>();

  constructor(
    private readonly callbacks: MineSceneCallbacks,
    private readonly worldToScreen: (wx: number, wy: number) => { x: number; y: number }
  ) {
    this.deckSprite.position.set(80, 220);
    this.deckSprite.width = 1120;
    this.deckSprite.height = 315;

    this.oresLayer.sortableChildren = true;
    this.root.addChild(
      this.bgGfx,
      this.deckSprite,
      this.squad.root,
      this.oresLayer,
      this.bossRoot,
      this.vfx.root
    );

    this.buildWaveSlots();
    this.buildBossSlot();
    this.redrawBackdrop();
  }

  private buildWaveSlots(): void {
    for (let i = 0; i < WAVE_ORE_POSITIONS.length; i++) {
      const pos = WAVE_ORE_POSITIONS[i];
      const root = new Container();
      root.position.set(pos.x, pos.y);
      root.zIndex = pos.y;

      const sprite = new Sprite();
      sprite.anchor.set(0.5, 0.86);

      root.addChild(sprite);

      this.oresLayer.addChild(root);
      this.waveSlots.push({
        index: i,
        x: pos.x,
        y: pos.y,
        root,
        sprite,
        state: null,
      });
    }
  }

  private buildBossSlot(): void {
    this.bossRoot.position.set(BOSS_POS.x, BOSS_POS.y);
    this.bossRoot.addChild(this.bossPadGfx, this.bossShieldGfx);
    this.ensureBossSprite(this.bossChibiId);
  }

  private ensureBossSprite(chibiId: string): void {
    const def = getChibiById(chibiId) ?? CHIBI_CATALOG[0];
    if (this.bossSprite && this.bossSprite.getDef().id === def.id) return;
    if (this.bossSprite) {
      this.bossRoot.removeChild(this.bossSprite.root);
      this.bossSprite.destroy();
    }
    this.bossChibiId = def.id;
    this.bossSprite = new ChibiSprite2D(def, { targetHeight: 190 });
    this.bossSprite.setFacing(-1);
    this.bossRoot.addChildAt(this.bossSprite.root, 1);
  }

  private redrawBackdrop(): void {
    // Illustrated backdrop (`public/stages/tower_arena.jpg`) supplies the astral tower hall, 5 left pads & rune circle.
    this.bgGfx.clear();
    this.bgGfx.visible = false;
    this.deckSprite.visible = false;

    this.bossPadGfx
      .clear()
      .ellipse(0, 4, 72, 18)
      .fill({ color: 0x050814, alpha: 0.45 });
  }

  public syncFighters(configs: readonly ArenaFighterConfig2D[]): void {
    this.squad.syncFighters(configs);
  }

  public setFloorVisual(
    isBoss: boolean,
    _anomalyColorHex: string,
    _equippedMinerCount: number,
    _floorNumber = 1,
    paused = false
  ): void {
    this.isBossWave = isBoss;
    this.paused = paused;
    this.redrawBackdrop();
    this.oresLayer.visible = !isBoss;
    this.bossRoot.visible = isBoss;
  }

  public syncWaveState(opts: {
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
    this.isBossWave = opts.isBossWave;
    this.paused = opts.paused;
    this.bossShieldActive = Boolean(opts.bossShieldActive);
    if (opts.bossChibiId) {
      this.ensureBossSprite(opts.bossChibiId);
    }

    this.redrawBackdrop();
    this.oresLayer.visible = !opts.isBossWave;
    this.bossRoot.visible = opts.isBossWave;

    for (let i = 0; i < this.waveSlots.length; i++) {
      const slot = this.waveSlots[i];
      const next = opts.waveOres[i] ?? null;
      const prevOreId = slot.state?.oreId;
      slot.state = next ? { ...next } : null;
      slot.root.visible = !opts.isBossWave && Boolean(next && next.alive);
      if (next && next.alive) {
        if (prevOreId !== next.oreId) {
          const task = loadCrispSpriteTexture(`/ores/${next.oreId}.webp`, true)
            .then((tex) => {
              if (slot.root.destroyed) return;
              slot.sprite.texture = tex;
              slot.sprite.scale.set(88 / Math.max(1, tex.width, tex.height));
            })
            .catch(() => {})
            .finally(() => {
              if (this.pendingOrePromises.get(slot.index) === task) {
                this.pendingOrePromises.delete(slot.index);
              }
            });
          this.pendingOrePromises.set(slot.index, task);
        }
      }
    }

    this.redrawBossShield();
  }

  public setBossShieldActive(active: boolean): void {
    this.bossShieldActive = active;
    this.redrawBossShield();
  }

  public setTacticalState(focusActive: boolean, burstActive: boolean): void {
    this.focusActive = focusActive;
    this.burstActive = burstActive;
  }

  private redrawBossShield(): void {
    this.bossShieldGfx.clear();
    if (!this.isBossWave || !this.bossShieldActive) return;

    const r = SHIELD_RADIUS + Math.sin(this.shieldAnimElapsed * 4.2) * 2.2;
    const primaryCol = 0x38bdf8;
    const accentCol = 0x7dd3fc;

    // Soft barrier field & double outer crystalline rim
    this.bossShieldGfx
      .circle(0, SHIELD_CENTER_Y, r)
      .fill({ color: primaryCol, alpha: 0.13 })
      .stroke({ color: accentCol, width: 3.2, alpha: 0.94 })
      .circle(0, SHIELD_CENTER_Y, r * 0.84)
      .stroke({ color: primaryCol, width: 1.6, alpha: 0.36 });

    // Rotating 6-sided Aegis crystal cage
    const rot = this.shieldAnimElapsed * 0.55;
    const hexR = r * 0.94;
    for (let i = 0; i < SHIELD_HEX_SIDES; i++) {
      const a0 = rot + (i * Math.PI * 2) / SHIELD_HEX_SIDES;
      const a1 = rot + ((i + 1) * Math.PI * 2) / SHIELD_HEX_SIDES;
      const x0 = Math.cos(a0) * hexR;
      const y0 = SHIELD_CENTER_Y + Math.sin(a0) * hexR;
      const x1 = Math.cos(a1) * hexR;
      const y1 = SHIELD_CENTER_Y + Math.sin(a1) * hexR;
      this.bossShieldGfx
        .moveTo(x0, y0)
        .lineTo(x1, y1)
        .stroke({ color: accentCol, width: 1.8, alpha: 0.42 })
        .circle(x0, y0, 3)
        .fill({ color: accentCol, alpha: 0.92 });
    }

    // Counter-rotating 4 orbital energy arcs
    const arcRot = -this.shieldAnimElapsed * 1.15;
    const arcR = r + 7;
    for (let i = 0; i < 4; i++) {
      const start = arcRot + i * (Math.PI * 0.5) + 0.18;
      const end = start + 0.62;
      this.bossShieldGfx
        .arc(0, SHIELD_CENTER_Y, arcR, start, end)
        .stroke({ color: primaryCol, width: 2.8, alpha: 0.55 });
    }
  }

  public update(dtSec: number, elapsed: number): void {
    this.bossSprite?.update(dtSec, elapsed);
    this.vfx.update(dtSec);
    this.shieldAnimElapsed = elapsed;

    this.redrawBossShield();

    const hasTargets = this.isBossWave || this.waveSlots.some((s) => s.state?.alive);
    this.squad.update(dtSec, elapsed, !this.paused && hasTargets, (strike) => {
      const targetSlot = this.isBossWave
        ? null
        : this.waveSlots.find((s) => s.state?.alive) ?? null;
      const targetIndex = this.isBossWave ? null : (targetSlot?.index ?? null);
      if (!this.isBossWave && targetIndex === null) return;

      const res = this.callbacks.onTowerFighterStrike?.(
        strike.slotIndex,
        targetIndex,
        strike.attackInterval,
        0,
        false
      );
      const tx = targetSlot ? targetSlot.x : BOSS_POS.x;
      const ty = targetSlot ? targetSlot.y - 32 : BOSS_POS.y - 95;
      this.vfx.spawnTierAttack(tx, ty, strike.rarity, {
        fromX: strike.x,
        fromY: strike.y,
        isCrit: Boolean(res?.isCrit) || this.burstActive,
        scaleMult: (this.isBossWave ? 1.12 : 0.88) * (this.burstActive ? 1.24 : this.focusActive ? 1.12 : 1),
      });

      if (res && res.dmg > 0) {
        const s = this.worldToScreen(tx, ty);
        this.callbacks.onOreDamage?.(res.dmg, s.x, s.y, false, res.isCrit, undefined, false, false, 0, false);
      }
      return { targetX: tx, targetY: ty };
    });
  }

  public getOreBars(): TowerOreBarScreen[] {
    if (this.isBossWave) return [];
    const out: TowerOreBarScreen[] = [];
    for (const slot of this.waveSlots) {
      if (!slot.state?.alive) continue;
      const p = this.worldToScreen(slot.x, slot.y - 86);
      out.push({
        index: slot.index,
        name: slot.state.name,
        color: slot.state.color,
        x: p.x,
        y: p.y,
        hp: slot.state.hp,
        maxHp: slot.state.maxHp,
        variantKey: slot.state.variantKey,
      });
    }
    return out;
  }

  public getPlotAnchors(): PlotAnchorScreen[] {
    return this.squad.getPlotAnchors(this.worldToScreen);
  }

  /** Resolves once tower squad Chibis, wave ores, and boss sprite finish loading. */
  public async whenReady(): Promise<void> {
    await Promise.allSettled([
      this.squad.whenReady(),
      ...this.pendingOrePromises.values(),
      this.bossSprite ? this.bossSprite.whenReady() : Promise.resolve(),
    ]);
  }

  public destroy(): void {
    this.squad.destroy();
    this.bossSprite?.destroy();
    this.vfx.destroy();
    this.root.destroy({ children: true });
  }
}
