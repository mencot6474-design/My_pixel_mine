import { Container } from 'pixi.js';
import type { ChibiDef, ChibiRarity } from '../game/ChibiCatalog';
import type { PlotAnchorScreen } from '../game/StageContract';
import { ChibiSprite2D } from './ChibiSprite2D';
import { computeInitialAttackDelay, computeStaggeredAttackInterval } from './SkillVfx2D';

export interface ArenaFighterConfig2D {
  slotIndex: number;
  def: ChibiDef;
  enchantId: string | null;
  dmg: number;
  speed: number;
  miningMult: number;
}

interface ArenaFighterEntry2D {
  slotIndex: number;
  x: number;
  y: number;
  h: number;
  config: ArenaFighterConfig2D;
  root: Container;
  sprite: ChibiSprite2D;
  attackCooldown: number;
}

export interface ArenaSquadSlotPos {
  x: number;
  y: number;
  h: number;
}

/** Symmetrical 2-2-1 tactical wedge combat formation on the left side facing right. */
const ARENA_SQUAD_POSITIONS: readonly ArenaSquadSlotPos[] = [
  // Back 2 (Column 1)
  { x: 215, y: 268, h: 86 },
  { x: 215, y: 444, h: 86 },
  // Mid 2 (Column 2)
  { x: 360, y: 282, h: 88 },
  { x: 360, y: 430, h: 88 },
  // Front 1 Vanguard (Column 3)
  { x: 505, y: 356, h: 94 },
];

/**
 * Shared 2D arena squad manager for Tower, Omega, and Rift modes.
 * Drives staggered 0.5s fighter strikes across the squad.
 */
export class ArenaSquad2D {
  public readonly root = new Container();
  private readonly entries = new Map<number, ArenaFighterEntry2D>();
  private readonly positions: readonly ArenaSquadSlotPos[];

  constructor(positions: readonly ArenaSquadSlotPos[] = ARENA_SQUAD_POSITIONS) {
    this.positions = positions;
    this.root.sortableChildren = true;
  }

  public syncFighters(configs: readonly ArenaFighterConfig2D[]): void {
    const nextIds = new Set(configs.map((c) => c.slotIndex));
    for (const [slotIdx, entry] of this.entries) {
      if (!nextIds.has(slotIdx)) {
        this.root.removeChild(entry.root);
        entry.sprite.destroy();
        entry.root.destroy({ children: true });
        this.entries.delete(slotIdx);
      }
    }

    configs.forEach((cfg, orderIdx) => {
      const pos = this.positions[orderIdx % this.positions.length];
      const existing = this.entries.get(cfg.slotIndex);
      if (existing && existing.config.def.id === cfg.def.id) {
        existing.config = cfg;
        existing.x = pos.x;
        existing.y = pos.y;
        existing.h = pos.h;
        existing.root.position.set(pos.x, pos.y);
        existing.root.zIndex = pos.y;
        existing.sprite.setEnchant(cfg.enchantId);
        return;
      }

      if (existing) {
        this.root.removeChild(existing.root);
        existing.sprite.destroy();
        existing.root.destroy({ children: true });
      }

      const root = new Container();
      root.position.set(pos.x, pos.y);
      root.zIndex = pos.y;

      const sprite = new ChibiSprite2D(cfg.def, { targetHeight: pos.h, phaseOffset: orderIdx * 0.7 });
      sprite.setFacing(1);
      sprite.setEnchant(cfg.enchantId);

      root.addChild(sprite.root);
      this.root.addChild(root);

      this.entries.set(cfg.slotIndex, {
        slotIndex: cfg.slotIndex,
        x: pos.x,
        y: pos.y,
        h: pos.h,
        config: cfg,
        root,
        sprite,
        attackCooldown: computeInitialAttackDelay(orderIdx),
      });
    });
  }

  public resetCooldowns(): void {
    let idx = 0;
    for (const entry of this.entries.values()) {
      entry.attackCooldown = computeInitialAttackDelay(idx);
      idx++;
    }
  }

  public update(
    dtSec: number,
    elapsed: number,
    active: boolean,
    onStrike: (info: {
      slotIndex: number;
      x: number;
      y: number;
      accentColor: string;
      rarity: ChibiRarity;
      attackInterval: number;
    }) => { targetX: number; targetY: number } | void
  ): void {
    for (const entry of this.entries.values()) {
      entry.sprite.update(dtSec, elapsed);
      if (!active) continue;

      entry.attackCooldown -= dtSec;
      if (entry.attackCooldown > 0) continue;

      const interval = computeStaggeredAttackInterval(entry.slotIndex, entry.config.miningMult);
      entry.attackCooldown = Math.max(0.05, entry.attackCooldown + interval);

      const target = onStrike({
        slotIndex: entry.slotIndex,
        x: entry.x,
        y: entry.y - Math.round(entry.h * 0.5),
        accentColor: entry.config.def.accentColor,
        rarity: entry.config.def.rarity,
        attackInterval: interval,
      });

      const dx = target ? target.targetX - entry.x : 220;
      const dy = target ? target.targetY - entry.y : 0;
      entry.sprite.triggerAttackSwing(dx, dy, 0.28);
      entry.sprite.setFacing(1);
    }
  }

  public getPlotAnchors(worldToScreen: (wx: number, wy: number) => { x: number; y: number }): PlotAnchorScreen[] {
    const out: PlotAnchorScreen[] = [];
    for (const entry of this.entries.values()) {
      const lp = worldToScreen(entry.x, entry.y - 98);
      const bp = worldToScreen(entry.x, entry.y + 24);
      out.push({
        slotIndex: entry.slotIndex,
        labelX: lp.x,
        labelY: lp.y,
        btnX: bp.x,
        btnY: bp.y,
        visible: true,
        rarity: entry.config.def.rarity,
      });
    }
    return out;
  }

  public getCount(): number {
    return this.entries.size;
  }

  /** Resolves when all currently deployed arena fighter Chibi sprites & enchant auras finish loading. */
  public async whenReady(): Promise<void> {
    const tasks: Promise<void>[] = [];
    for (const entry of this.entries.values()) {
      tasks.push(entry.sprite.whenReady());
    }
    await Promise.allSettled(tasks);
  }

  public destroy(): void {
    for (const entry of this.entries.values()) {
      entry.sprite.destroy();
    }
    this.entries.clear();
    this.root.destroy({ children: true });
  }
}
