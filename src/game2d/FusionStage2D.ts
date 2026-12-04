import { Container, Graphics, Sprite } from 'pixi.js';
import { getChibiById } from '../game/ChibiCatalog';
import type { FusionRecipeDef } from '../game/FusionData';
import { getOreById } from '../game/GameData';
import type { FusionIngredientAnchor } from '../game/StageContract';
import { ChibiSprite2D } from './ChibiSprite2D';
import { loadCrispSpriteTexture } from './SpriteAssetBank';

interface OrbitIngredientNode {
  id: string;
  label: string;
  countText: string;
  x: number;
  y: number;
  root: Container;
  ringGfx: Graphics;
  sprite: Sprite;
  ready: boolean;
}

/**
 * 2D PixiJS v8 Celestial Synchro Chamber ('fusion') backed by `/stages/altar_sanctuary.jpg`
 * with left-side glowing energy polygon conduits, holographic floor aura, and orbiting ingredients.
 */
export class FusionStage2D {
  public readonly root = new Container();
  private readonly conduitsGfx = new Graphics();
  private readonly ingredientsLayer = new Container();
  private readonly centerLayer = new Container();

  private readonly ingredientNodes: OrbitIngredientNode[] = [];
  private resultSprite: ChibiSprite2D | null = null;
  private currentRecipe: FusionRecipeDef | null = null;
  private animating = false;
  private revealHold = false;
  private animTimer = 0;
  private animDuration = 2.0;
  private animElapsed = 0;
  private onAnimComplete?: () => void;
  private readonly nodeLoadPromises: Promise<unknown>[] = [];

  private readonly centerX = 338;
  private readonly centerY = 398;

  constructor() {
    this.root.addChild(this.conduitsGfx, this.centerLayer, this.ingredientsLayer);
  }

  public syncRecipe(
    recipe: FusionRecipeDef,
    readyFlags: readonly boolean[],
    oreReadyFlags: readonly boolean[] = [],
    canFuse = false,
    ingredientLabels?: readonly { label: string; countText: string }[]
  ): void {
    this.currentRecipe = recipe;
    this.clearNodes();

    const resDef = getChibiById(recipe.resultChibiId);
    if (resDef) {
      this.resultSprite = new ChibiSprite2D(resDef, { targetHeight: 168 });
      this.resultSprite.root.position.set(this.centerX, this.centerY + 62);
      this.resultSprite.root.alpha = canFuse || this.revealHold ? 1 : 0.88;
      this.centerLayer.addChild(this.resultSprite.root);
    }

    const totalItems = recipe.requiredMiners.length + recipe.requiredOres.length;
    let idx = 0;

    recipe.requiredMiners.forEach((ing, mIdx) => {
      const def = getChibiById(ing.chibiId);
      const url = def?.poses.pose ?? `/chibi/${ing.chibiId}/pose.webp`;
      const meta = ingredientLabels?.[idx];
      this.addIngredientNode(
        idx++,
        Math.max(1, totalItems),
        url,
        Boolean(readyFlags[mIdx]),
        ing.chibiId,
        meta?.label ?? def?.name ?? ing.chibiId,
        meta?.countText ?? `0/${ing.count}`
      );
    });

    recipe.requiredOres.forEach((ore, oIdx) => {
      const oDef = getOreById(ore.oreId);
      const meta = ingredientLabels?.[idx];
      this.addIngredientNode(
        idx++,
        Math.max(1, totalItems),
        `/ores/${ore.oreId}.webp`,
        Boolean(oreReadyFlags[oIdx]),
        ore.oreId,
        meta?.label ?? oDef?.name ?? ore.oreId,
        meta?.countText ?? `0/${ore.count}`
      );
    });

    this.redrawConduits();
  }

  private redrawConduits(): void {
    this.conduitsGfx.clear();
    const count = this.ingredientNodes.length;
    if (count === 0) return;

    const pulse = 0.5 + 0.5 * Math.sin(this.animElapsed * 4.2);

    // Outer radiant cyan diamond / polygon beams connecting adjacent orbs
    if (count >= 2) {
      for (let i = 0; i < count; i++) {
        const a = this.ingredientNodes[i];
        const b = this.ingredientNodes[(i + 1) % count];
        const bothReady = a.ready && b.ready;
        const beamCol = bothReady ? 0x67e8f9 : 0x38bdf8;
        this.conduitsGfx
          .moveTo(a.root.position.x, a.root.position.y)
          .lineTo(b.root.position.x, b.root.position.y)
          .stroke({ color: beamCol, width: bothReady ? 10 : 7, alpha: (bothReady ? 0.24 : 0.14) + pulse * 0.08 })
          .moveTo(a.root.position.x, a.root.position.y)
          .lineTo(b.root.position.x, b.root.position.y)
          .stroke({ color: 0xe0f2fe, width: bothReady ? 3.2 : 2.2, alpha: (bothReady ? 0.88 : 0.58) + pulse * 0.12 });
      }
    }

    // Center convergence energy filaments
    for (const n of this.ingredientNodes) {
      this.conduitsGfx
        .moveTo(n.root.position.x, n.root.position.y)
        .lineTo(this.centerX, this.centerY + 18)
        .stroke({ color: n.ready ? 0x34d399 : 0x38bdf8, width: n.ready ? 2.4 : 1.5, alpha: n.ready ? 0.45 : 0.18 });
    }
  }

  private addIngredientNode(
    index: number,
    total: number,
    url: string,
    ready: boolean,
    id: string,
    label: string,
    countText: string
  ): void {
    const ang = (index / total) * Math.PI * 2 - Math.PI * 0.5;
    const x = Math.round(this.centerX + Math.cos(ang) * 204);
    const y = Math.round(this.centerY - 12 + Math.sin(ang) * 192);

    const nodeRoot = new Container();
    nodeRoot.position.set(x, y);
    const ringGfx = new Graphics();
    const borderCol = ready ? 0x4ade80 : 0xf87171;
    const innerCol = ready ? 0x064e3b : 0x450a0a;
    ringGfx
      .circle(0, 0, 44)
      .fill({ color: borderCol, alpha: 0.24 })
      .circle(0, 0, 38)
      .fill({ color: innerCol, alpha: 0.94 })
      .stroke({ color: borderCol, width: 3.5, alpha: 0.96 })
      .circle(0, 0, 33)
      .stroke({ color: 0xffffff, width: 1.4, alpha: 0.55 });

    const sprite = new Sprite();
    sprite.anchor.set(0.5, 0.5);
    nodeRoot.addChild(ringGfx, sprite);
    this.ingredientsLayer.addChild(nodeRoot);

    this.nodeLoadPromises.push(
      loadCrispSpriteTexture(url, true)
        .then((tex) => {
          if (nodeRoot.destroyed) return;
          sprite.texture = tex;
          sprite.scale.set(54 / Math.max(1, tex.width, tex.height));
        })
        .catch(() => {})
    );

    this.ingredientNodes.push({ id, label, countText, x, y, root: nodeRoot, ringGfx, sprite, ready });
  }

  private clearNodes(): void {
    this.nodeLoadPromises.length = 0;
    for (const n of this.ingredientNodes) {
      n.root.destroy({ children: true });
    }
    this.ingredientNodes.length = 0;
    this.conduitsGfx.clear();
    if (this.resultSprite) {
      this.resultSprite.destroy();
      this.resultSprite = null;
    }
  }

  public triggerFusionAnimation(recipe: FusionRecipeDef, onComplete: () => void): void {
    if (this.currentRecipe?.id !== recipe.id) {
      this.syncRecipe(recipe, recipe.requiredMiners.map(() => true), recipe.requiredOres.map(() => true), true);
    }
    this.animating = true;
    this.animTimer = 0;
    this.onAnimComplete = onComplete;
  }

  public setFusionRevealHold(active: boolean): void {
    this.revealHold = active;
    if (this.resultSprite) {
      this.resultSprite.root.alpha = active ? 1 : 0.88;
    }
  }

  public isAnimating(): boolean {
    return this.animating;
  }

  public update(dtSec: number, elapsed: number): void {
    this.animElapsed = elapsed;
    this.resultSprite?.update(dtSec, elapsed);

    if (!this.animating) {
      this.ingredientNodes.forEach((n, i) => {
        n.root.position.set(n.x, n.y + Math.sin(elapsed * 2.2 + i * 1.1) * 3.5);
      });
      this.redrawConduits();
      return;
    }

    this.animTimer += dtSec;
    const p = Math.min(1, this.animTimer / this.animDuration);
    const pull = p * p;
    for (const n of this.ingredientNodes) {
      const cx = n.x + (this.centerX - n.x) * pull;
      const cy = n.y + (this.centerY - n.y) * pull;
      n.root.position.set(cx, cy);
      n.root.alpha = 1 - pull * 0.85;
    }
    this.redrawConduits();
    if (this.resultSprite) {
      this.resultSprite.root.alpha = Math.min(1, 0.5 + p * 0.7);
      this.resultSprite.root.scale.set(1 + Math.sin(p * Math.PI) * 0.25);
    }
    if (p >= 1) {
      this.animating = false;
      if (this.resultSprite) this.resultSprite.root.scale.set(1);
      const cb = this.onAnimComplete;
      this.onAnimComplete = undefined;
      cb?.();
    }
  }

  public getFusionAnchors(
    worldToScreen: (wx: number, wy: number) => { x: number; y: number }
  ): FusionIngredientAnchor[] {
    if (this.animating) return [];
    return this.ingredientNodes.map((n, i) => {
      const p = worldToScreen(n.root.position.x, n.root.position.y + 42);
      return {
        id: `${i}:${n.id}`,
        name: n.label,
        countText: n.countText,
        x: p.x,
        y: p.y,
        ready: n.ready,
      };
    });
  }

  /** Resolves once fusion result Chibi and ingredient textures finish loading. */
  public async whenReady(): Promise<void> {
    await Promise.allSettled([
      ...this.nodeLoadPromises,
      this.resultSprite ? this.resultSprite.whenReady() : Promise.resolve(),
    ]);
  }

  public destroy(): void {
    this.clearNodes();
    this.root.destroy({ children: true });
  }
}
