import { Container, Graphics } from 'pixi.js';
import { type AnomalyChibiId, getAnomalyChibiById } from '../game/AnomalyData';
import { CHIBI_CATALOG, getChibiById } from '../game/ChibiCatalog';
import { getOmegaBossById, OMEGA_BOSS_DEFS, type OmegaBossId } from '../game/OmegaData';
import type { PlotAnchorScreen } from '../game/StageContract';
import { type ArenaFighterConfig2D, ArenaSquad2D, type ArenaSquadSlotPos } from './ArenaSquad2D';
import { ChibiSprite2D } from './ChibiSprite2D';
import { parseVfxColor, SkillVfx2D } from './SkillVfx2D';

const OMEGA_BOSS_POS = { x: 936, y: 418 };
const RIFT_BOSS_POS = { x: 937, y: 418 };

/** 5 circular crimson floor rune pads on the left side of `public/stages/omega_arena.jpg` (1280x720 space). */
const OMEGA_SQUAD_POSITIONS: readonly ArenaSquadSlotPos[] = [
  { x: 216, y: 323, h: 86 },
  { x: 154, y: 475, h: 88 },
  { x: 358, y: 331, h: 88 },
  { x: 359, y: 474, h: 90 },
  { x: 492, y: 397, h: 94 },
];

/** 5 circular violet floor rune pads on the left side of `public/stages/rift_arena.jpg` (1280x720 space). */
const RIFT_SQUAD_POSITIONS: readonly ArenaSquadSlotPos[] = [
  { x: 217, y: 322, h: 86 },
  { x: 154, y: 474, h: 88 },
  { x: 359, y: 329, h: 88 },
  { x: 359, y: 472, h: 90 },
  { x: 495, y: 396, h: 94 },
];

/**
 * Shared 2D PixiJS v8 Boss Arena for both Omega Duel Sanctum ('omega')
 * and Dimensional Rift Boss ('rift') backed by illustrated 1280x720 backdrops.
 */
export class BossArena2D {
  public readonly root = new Container();
  private readonly bossRoot = new Container();
  private readonly bossPadGfx = new Graphics();
  private readonly squad: ArenaSquad2D;
  private readonly bossPos: { x: number; y: number };
  private readonly vfx = new SkillVfx2D();

  private bossSprite: ChibiSprite2D | null = null;
  private battleActive = false;
  private surgeActive = false;
  private focusActive = false;
  private burstActive = false;
  private accentColor = '#ef4444';

  constructor(
    private readonly kind: 'omega' | 'rift',
    private readonly hooks: {
      worldToScreen: (wx: number, wy: number) => { x: number; y: number };
      onFighterStrike: (
        slotIndex: number,
        attackInterval: number,
        isUltimate: boolean,
        beatIndex: number,
        isFinisher: boolean
      ) => { dmg: number; isCrit?: boolean } | void;
      onDamagePopup: (dmg: number, sx: number, sy: number, isClick: boolean, isCrit?: boolean) => void;
    }
  ) {
    this.squad = new ArenaSquad2D(this.kind === 'omega' ? OMEGA_SQUAD_POSITIONS : RIFT_SQUAD_POSITIONS);
    this.bossPos = this.kind === 'omega' ? OMEGA_BOSS_POS : RIFT_BOSS_POS;

    this.root.addChild(this.squad.root, this.bossRoot, this.vfx.root);
    this.bossRoot.position.set(this.bossPos.x, this.bossPos.y);
    this.bossRoot.addChild(this.bossPadGfx);

    this.redrawBackdrop();
  }

  private redrawBackdrop(): void {
    this.bossPadGfx.clear();
    if (this.kind === 'rift') {
      return;
    }
    this.bossPadGfx
      .ellipse(0, 6, 86, 20)
      .fill({ color: 0x050208, alpha: 0.52 });
    if (this.surgeActive) {
      const col = parseVfxColor(this.accentColor, 0xa855f7);
      this.bossPadGfx.stroke({ color: col, width: 2.5, alpha: 0.72 });
    }
  }

  private setBossChibi(chibiId: string, accent: string): void {
    this.accentColor = accent;
    this.redrawBackdrop();

    const def = getChibiById(chibiId) ?? CHIBI_CATALOG[0];
    if (this.bossSprite && this.bossSprite.getDef().id === def.id) return;
    if (this.bossSprite) {
      this.bossRoot.removeChild(this.bossSprite.root);
      this.bossSprite.destroy();
    }
    this.bossSprite = new ChibiSprite2D(def, { targetHeight: 215 });
    this.bossSprite.setFacing(-1);
    this.bossRoot.addChild(this.bossSprite.root);
  }

  public setOmegaBossId(bossId: OmegaBossId): void {
    const boss = getOmegaBossById(bossId) ?? OMEGA_BOSS_DEFS[0];
    this.setBossChibi(boss.chibiId, boss.accentColor);
  }

  public setRiftBossConfig(bossId: AnomalyChibiId, surgeActive: boolean): void {
    this.surgeActive = surgeActive;
    const def = getAnomalyChibiById(bossId);
    const chibi = getChibiById(bossId);
    this.setBossChibi(bossId, chibi?.accentColor ?? '#a855f7');
    if (def) this.redrawBackdrop();
  }

  public setBattleActive(active: boolean): void {
    this.battleActive = active;
    if (active) {
      this.squad.resetCooldowns();
    }
  }

  public setTacticalState(focusActive: boolean, burstActive: boolean): void {
    this.focusActive = focusActive;
    this.burstActive = burstActive;
  }

  public syncFighters(configs: readonly ArenaFighterConfig2D[]): void {
    this.squad.syncFighters(configs);
  }

  public triggerBossHit(_color?: string, _isCrit = false): void {
    this.bossSprite?.triggerAttackSwing(-18, 0, 0.22);
  }

  public triggerTierShockwave(_tier: number): void {}

  public update(dtSec: number, elapsed: number): void {
    this.bossSprite?.update(dtSec, elapsed);
    this.vfx.update(dtSec);

    this.squad.update(dtSec, elapsed, this.battleActive, (strike) => {
      const res = this.hooks.onFighterStrike(
        strike.slotIndex,
        strike.attackInterval,
        false,
        0,
        false
      );
      this.vfx.spawnTierAttack(this.bossPos.x, this.bossPos.y - 102, strike.rarity, {
        fromX: strike.x,
        fromY: strike.y,
        isCrit: Boolean(res?.isCrit) || this.burstActive,
        scaleMult: 1.15 * (this.burstActive ? 1.24 : this.focusActive ? 1.12 : 1),
      });
      if (res && res.dmg > 0) {
        const s = this.hooks.worldToScreen(this.bossPos.x, this.bossPos.y - 110);
        this.hooks.onDamagePopup(res.dmg, s.x, s.y, false, res.isCrit);
      }
      return { targetX: this.bossPos.x, targetY: this.bossPos.y - 95 };
    });
  }

  public getPlotAnchors(): PlotAnchorScreen[] {
    return this.squad.getPlotAnchors(this.hooks.worldToScreen);
  }

  /** Resolves once arena squad Chibis and Omega/Rift Boss sprite finish loading. */
  public async whenReady(): Promise<void> {
    await Promise.allSettled([
      this.squad.whenReady(),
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
