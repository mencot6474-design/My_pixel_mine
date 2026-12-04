import { Container, Graphics, Sprite } from 'pixi.js';
import { getOresByWorld, type OreDef, type WorldId } from '../game/GameData';
import type { OverclockTier } from '../game/OverclockDomain';
import {
  applyNodeDamagePure,
  BASE_ORE_HP,
  METEOR_HP_MULT,
  type OreHitResult,
  pickWorldOreForVariant,
  resolvePriorityOreNodeId,
  resolveWorldIdFromPalette,
} from '../game/PitDomain';
import type { PitEventKind } from '../game/PitEventsDomain';
import type { OreHpScreen, SweetSpotScreen } from '../game/StageContract';
import type { WeatherId } from '../game/WeatherData';
import {
  type MineWorldPalette,
  type OreVariantDef,
  rollOreVariant,
} from '../game/WorldPalettes';
import { parseVfxColor } from './SkillVfx2D';
import { getCachedSpriteTexture, loadCrispSpriteTexture } from './SpriteAssetBank';

export interface OreAttackFx2DOptions {
  accentColor?: string;
  attackerX?: number;
  attackerY?: number;
  preferredNodeIndex?: number;
  isPerfect?: boolean;
  preventBreak?: boolean;
  beatIndex?: number;
}

interface OreNode2D {
  id: number;
  root: Container;
  sprite: Sprite;
  x: number;
  y: number;
  oreDef: OreDef;
  variant: OreVariantDef;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  isMeteor: boolean;
  meteorWeatherId: WeatherId | null;
  pitEventKind: PitEventKind | null;
  artKey: string;
  artSize: number;
}

export const PIT_CENTER_X = 855;
export const PIT_CENTER_Y = 385;
export const PIT_NODE_COUNT = 5;
const PIT_ORE_BASE_SIZE = 94;
const PIT_ORE_MAX_SIZE = 122;
const PIT_ORE_RESPAWN_SEC = 0.45;

/** Balanced 2-1-2 quincunx layout around pit center so all 5 ores & HP bars stay centered inside the basin. */
const PIT_NODE_OFFSETS: readonly { dx: number; dy: number }[] = [
  { dx: -68, dy: -16 },
  { dx: 68, dy: -16 },
  { dx: 0, dy: 22 },
  { dx: -70, dy: 56 },
  { dx: 70, dy: 56 },
];

/**
 * 2.5D Excavation Pit holding 5 simultaneous ore nodes on the right side of the idle diorama.
 * Breaking any ore queues an alternating world ore at its slot, while Weather Meteors temporarily take center stage.
 */
export class OrePit2D {
  public readonly root = new Container();
  private readonly pitShelfGfx = new Graphics();
  private readonly pitRingSigil = new Graphics();
  private readonly focusReticleGfx = new Graphics();
  private readonly nodesLayer = new Container();

  private readonly nodes: OreNode2D[] = [];
  private readonly meteorNode: OreNode2D;

  private activePalette: MineWorldPalette;
  private activeWorldId: WorldId;
  private hpScale = 1;
  private respawnSpeedMult = 1;
  private overclockTier: 0 | OverclockTier = 0;
  private focusActive = false;
  private focusedNodeId: number | null = null;
  private tutorialHighlightActive = false;
  private onNodeClick?: (nodeId: number, pitEventKind?: PitEventKind) => void;
  private pitCenterX = PIT_CENTER_X;
  private pitCenterY = PIT_CENTER_Y;
  private customBackdropActive = false;
  private lastSpawnedOreId: string | null = null;
  private lastReticleKey = '';
  private readonly pendingNodeArtPromises = new Map<number, Promise<void>>();

  constructor(palette: MineWorldPalette) {
    this.activePalette = palette;
    this.activeWorldId = resolveWorldIdFromPalette(palette);

    this.pitRingSigil.position.set(PIT_CENTER_X, PIT_CENTER_Y + 6);
    this.pitRingSigil.scale.set(1, 0.52);

    this.nodesLayer.sortableChildren = true;
    this.focusReticleGfx.zIndex = 9999;
    this.focusReticleGfx.visible = false;
    this.nodesLayer.addChild(this.focusReticleGfx);
    this.root.addChild(
      this.pitShelfGfx,
      this.pitRingSigil,
      this.nodesLayer
    );
    this.redrawPitDeck();

    for (let i = 0; i < PIT_NODE_COUNT; i++) {
      const node = this.createNode(i, false);
      this.nodes.push(node);
      this.nodesLayer.addChild(node.root);
    }

    this.meteorNode = this.createNode(999, true);
    this.meteorNode.alive = false;
    this.meteorNode.root.visible = false;
    this.nodesLayer.addChild(this.meteorNode.root);

    this.relayoutAndRespawnAll();
  }

  private createNode(id: number, isMeteor: boolean): OreNode2D {
    const root = new Container();
    const sprite = new Sprite();
    sprite.anchor.set(0.5, 0.86);

    root.addChild(sprite);
    root.eventMode = 'static';
    root.cursor = 'pointer';

    const oreDef = pickWorldOreForVariant(this.activeWorldId, 'common');
    const variant = rollOreVariant(() => 0.2);
    const node: OreNode2D = {
      id,
      root,
      sprite,
      x: PIT_CENTER_X,
      y: PIT_CENTER_Y,
      oreDef,
      variant,
      hp: BASE_ORE_HP,
      maxHp: BASE_ORE_HP,
      alive: false,
      respawnTimer: 0,
      isMeteor,
      meteorWeatherId: null,
      pitEventKind: null,
      artKey: '',
      artSize: PIT_ORE_BASE_SIZE,
    };
    root.on('pointerdown', () => {
      if (!node.alive) return;
      this.onNodeClick?.(node.id, node.pitEventKind ?? undefined);
    });
    return node;
  }

  private redrawPitDeck(): void {
    const crystal = parseVfxColor(this.activePalette.crystalColor, 0x38bdf8);
    const floorCol = parseVfxColor(this.activePalette.pitFloorColor, 0x334155);
    const cliffCol = parseVfxColor(this.activePalette.cliffColor, 0x1e293b);
    const rimCol =
      this.overclockTier === 3
        ? 0x22d3ee
        : this.overclockTier === 2
          ? 0xfb7185
          : this.overclockTier === 1
            ? 0xf59e0b
            : crystal;

    this.pitRingSigil.position.set(this.pitCenterX, this.pitCenterY + 6);

    if (this.customBackdropActive) {
      this.pitShelfGfx.clear();
      this.pitRingSigil.visible = false;
      return;
    }

    this.pitRingSigil.visible = true;

    this.pitShelfGfx
      .clear()
      // Beveled circular astrolabe basin cutaway
      .ellipse(this.pitCenterX, this.pitCenterY + 18, 236, 126)
      .fill({ color: cliffCol, alpha: 0.94 })
      .ellipse(this.pitCenterX, this.pitCenterY + 6, 236, 124)
      .fill({ color: 0x070b17, alpha: 0.85 })
      .stroke({ color: rimCol, width: 4, alpha: 0.85 })
      .ellipse(this.pitCenterX, this.pitCenterY + 6, 206, 108)
      .fill({ color: floorCol, alpha: 0.36 })
      .stroke({ color: rimCol, width: 1.8, alpha: 0.45 })
      .ellipse(this.pitCenterX, this.pitCenterY + 6, 128, 66)
      .stroke({ color: rimCol, width: 1.4, alpha: 0.32 });

    // Rotating inner astrolabe gear/rune ring
    this.pitRingSigil.clear();
    this.pitRingSigil.circle(0, 0, 168).stroke({ color: rimCol, width: 1.8, alpha: 0.32 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.pitRingSigil
        .moveTo(Math.cos(a) * 136, Math.sin(a) * 136)
        .lineTo(Math.cos(a) * 168, Math.sin(a) * 168)
        .stroke({ color: rimCol, width: i % 3 === 0 ? 2.5 : 1.3, alpha: 0.42 });
    }
  }

  private applyNodeArt(node: OreNode2D, path: string, targetSize: number): void {
    node.artSize = targetSize;
    const nextKey = `${path}|${targetSize}`;
    if (node.artKey === nextKey && node.sprite.texture) return;
    const cached = getCachedSpriteTexture(path, true);
    if (cached) {
      this.pendingNodeArtPromises.delete(node.id);
      node.artKey = nextKey;
      node.sprite.texture = cached;
      const maxDim = Math.max(1, cached.width, cached.height);
      node.sprite.scale.set(targetSize / maxDim);
      return;
    }
    const task = loadCrispSpriteTexture(path, true)
      .then((tex) => {
        if (node.root.destroyed) return;
        node.artKey = nextKey;
        node.sprite.texture = tex;
        const maxDim = Math.max(1, tex.width, tex.height);
        node.sprite.scale.set(targetSize / maxDim);
      })
      .catch(() => {})
      .finally(() => {
        if (this.pendingNodeArtPromises.get(node.id) === task) {
          this.pendingNodeArtPromises.delete(node.id);
        }
      });
    this.pendingNodeArtPromises.set(node.id, task);
  }

  /** Resolves once current ore/meteor node textures and active world ore sprites are warm in GPU cache. */
  public async waitForLoadedArt(): Promise<void> {
    if (typeof document === 'undefined') return;
    const worldOrePreloads = getOresByWorld(this.activeWorldId).map((ore) =>
      loadCrispSpriteTexture(`/ores/${ore.id}.webp`, true)
    );
    await Promise.allSettled([
      ...this.pendingNodeArtPromises.values(),
      ...worldOrePreloads,
    ]);
  }

  private pickAlternatingWorldOre(variant: OreVariantDef, excludeId?: string, siblingIds?: Set<string>): OreDef {
    const worldOres = getOresByWorld(this.activeWorldId);
    const rolled = pickWorldOreForVariant(this.activeWorldId, variant.key);
    const blocked = new Set<string>();
    if (excludeId) blocked.add(excludeId);
    if (this.lastSpawnedOreId) blocked.add(this.lastSpawnedOreId);
    if (siblingIds) {
      for (const id of siblingIds) blocked.add(id);
    }
    if (worldOres.length <= 1 || !blocked.has(rolled.id)) {
      return rolled;
    }
    const fresh = worldOres.filter((ore) => !blocked.has(ore.id));
    if (fresh.length > 0) {
      return fresh[Math.floor(Math.random() * fresh.length)];
    }
    const diffPrev = worldOres.filter((ore) => ore.id !== excludeId);
    return diffPrev[Math.floor(Math.random() * diffPrev.length)] ?? rolled;
  }

  private computeNodeArtSize(variant: OreVariantDef): number {
    const visualScale = 0.88 + (variant.scale - 0.72) * 0.45;
    return Math.min(
      PIT_ORE_MAX_SIZE,
      Math.round(PIT_ORE_BASE_SIZE * visualScale * (this.customBackdropActive ? 0.96 : 1))
    );
  }

  private spawnNode(node: OreNode2D, forceCommon = false): void {
    const prevOreId = node.oreDef?.id;
    const siblingIds = new Set(
      this.nodes.filter((n) => n !== node && n.alive).map((n) => n.oreDef.id)
    );
    const variant = forceCommon
      ? { key: 'common' as const, weight: 1, hpMult: 0.55, scale: 0.85 }
      : rollOreVariant();
    const oreDef = this.pickAlternatingWorldOre(variant, prevOreId, siblingIds);
    const maxHp = Math.max(10, Math.round(BASE_ORE_HP * this.hpScale * variant.hpMult));

    this.lastSpawnedOreId = oreDef.id;
    node.variant = variant;
    node.oreDef = oreDef;
    node.maxHp = maxHp;
    node.hp = maxHp;
    node.alive = true;
    node.respawnTimer = 0;
    node.pitEventKind = null;
    node.root.visible = !this.meteorNode.alive;

    this.applyNodeArt(node, `/ores/${oreDef.id}.webp`, this.computeNodeArtSize(variant));
  }

  private relayoutPositionsOnly(): void {
    const spread = this.customBackdropActive ? 1 : 1.28;
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const off = PIT_NODE_OFFSETS[i % PIT_NODE_OFFSETS.length];
      node.x = Math.round(this.pitCenterX + off.dx * spread);
      node.y = Math.round(this.pitCenterY + off.dy * spread);
      node.root.position.set(node.x, node.y);
      node.root.zIndex = node.y;
    }
    if (this.meteorNode.alive) {
      this.meteorNode.x = this.pitCenterX;
      this.meteorNode.y = this.pitCenterY - 10;
      this.meteorNode.root.position.set(this.meteorNode.x, this.meteorNode.y);
    }
  }

  public setStageLayout(
    opts: {
      centerX: number;
      centerY: number;
      ringScale: number;
      craterScale: number;
      hasCustomBackdrop: boolean;
    } | null
  ): void {
    this.pitCenterX = opts?.centerX ?? PIT_CENTER_X;
    this.pitCenterY = opts?.centerY ?? PIT_CENTER_Y;
    this.customBackdropActive = Boolean(opts?.hasCustomBackdrop);
    this.redrawPitDeck();
    this.relayoutPositionsOnly();
    for (const node of this.nodes) {
      if (node.alive) {
        this.applyNodeArt(node, `/ores/${node.oreDef.id}.webp`, this.computeNodeArtSize(node.variant));
      }
    }
  }

  private relayoutAndRespawnAll(): void {
    this.relayoutPositionsOnly();
    for (const node of this.nodes) {
      this.spawnNode(node);
    }
  }

  public setPalette(palette: MineWorldPalette, respawnAll = false): void {
    this.activePalette = palette;
    this.activeWorldId = resolveWorldIdFromPalette(palette);
    this.lastSpawnedOreId = null;
    this.redrawPitDeck();
    if (respawnAll) {
      this.relayoutAndRespawnAll();
    }
  }

  public setHpScale(hpScale: number): void {
    this.hpScale = Math.max(0.1, hpScale);
  }

  public setActiveNodeCount(_count: number): void {
    // Pit maintains 5 simultaneous ore nodes across the excavation basin.
  }

  public setRespawnSpeedMult(mult: number): void {
    this.respawnSpeedMult = Math.max(0.25, mult);
  }

  public setOverclockTier(tier: 0 | OverclockTier): void {
    if (this.overclockTier === tier) return;
    this.overclockTier = tier;
    this.redrawPitDeck();
  }

  public spawnWeatherMeteor(weatherId: WeatherId, hpScale: number, minBossHp = 0): void {
    const maxHp = Math.max(minBossHp, Math.round(BASE_ORE_HP * hpScale * METEOR_HP_MULT));
    this.meteorNode.x = this.pitCenterX;
    this.meteorNode.y = this.pitCenterY - 10;
    this.meteorNode.root.position.set(this.meteorNode.x, this.meteorNode.y);
    this.meteorNode.root.zIndex = this.meteorNode.y + 80;
    this.meteorNode.maxHp = maxHp;
    this.meteorNode.hp = maxHp;
    this.meteorNode.alive = true;
    this.meteorNode.meteorWeatherId = weatherId;
    this.meteorNode.root.visible = true;
    for (const node of this.nodes) {
      node.root.visible = false;
    }

    this.applyNodeArt(this.meteorNode, `/meteors/${weatherId}.webp`, 164);
  }

  public clearWeatherMeteor(): void {
    this.meteorNode.alive = false;
    this.meteorNode.meteorWeatherId = null;
    this.meteorNode.root.visible = false;
    for (const node of this.nodes) {
      node.root.visible = node.alive;
    }
  }

  public hasAliveMeteor(): boolean {
    return this.meteorNode.alive;
  }

  public activatePitEvent(kind: PitEventKind, keepExisting = false): OreNode2D | null {
    if (!keepExisting) {
      this.clearPitEvent();
    }
    if (this.meteorNode.alive) return null;
    if (keepExisting && this.nodes.some((n) => n.alive && n.pitEventKind === kind)) {
      return null;
    }
    const centerNode = this.nodes[2] ?? this.nodes[0];
    if (!centerNode) return null;
    const candidatePool = keepExisting
      ? this.nodes.filter((n) => !n.pitEventKind)
      : this.nodes;
    const target =
      candidatePool.find((n) => n.id === centerNode.id && n.alive) ??
      candidatePool.find((n) => n.alive) ??
      candidatePool[0];
    if (!target) return null;
    if (!target.alive) {
      this.spawnNode(target);
    }
    target.pitEventKind = kind;
    return target;
  }

  public setNodeClickHandler(handler: ((nodeId: number, pitEventKind?: PitEventKind) => void) | undefined): void {
    this.onNodeClick = handler;
  }

  public setTacticalFocusState(focusActive: boolean, focusedNodeId: number | null): void {
    this.focusActive = focusActive;
    this.focusedNodeId = focusedNodeId;
  }

  public getActiveFocusNodeId(): number | null {
    return resolvePriorityOreNodeId(this.nodes, this.meteorNode.alive, this.focusedNodeId);
  }

  public clearPitEvent(): void {
    for (const n of this.nodes) {
      if (n.pitEventKind) {
        n.pitEventKind = null;
      }
    }
  }

  public spawnTutorialCenterOre(hp: number): void {
    const center = this.nodes[2] ?? this.nodes[0];
    if (!center) return;
    this.relayoutPositionsOnly();
    this.spawnNode(center, true);
    center.maxHp = Math.max(20, Math.round(hp));
    center.hp = center.maxHp;
  }

  /** Enables or clears the PixiJS 2D tutorial highlight ring around the pit center ore. */
  public setTutorialHighlight(active: boolean): void {
    this.tutorialHighlightActive = active;
  }

  /** Returns virtual 1280x720 coordinates above the active tutorial target ore in the pit. */
  public getTutorialCenterWorldPos(): { x: number; y: number } {
    const center =
      (this.nodes[2]?.alive ? this.nodes[2] : null) ??
      this.getAliveNodes()[0] ??
      this.nodes[2] ??
      this.nodes[0];
    if (!center) {
      return { x: this.pitCenterX, y: this.pitCenterY - 46 };
    }
    const yOff = Math.round(Math.max(58, center.artSize * 0.68));
    return { x: center.x, y: center.y - yOff };
  }

  public getAliveNodes(): readonly OreNode2D[] {
    if (this.meteorNode.alive) return [this.meteorNode];
    return this.nodes.filter((n) => n.alive);
  }

  public getNodeById(nodeId: number): OreNode2D | null {
    if (nodeId === 999) return this.meteorNode.alive ? this.meteorNode : null;
    const n = this.nodes[nodeId];
    return n && n.alive ? n : null;
  }

  public applyHitToNode(
    nodeId: number,
    dmg: number,
    _isTap = false,
    opts?: OreAttackFx2DOptions
  ): (OreHitResult & { wx: number; wy: number }) | null {
    const node = this.getNodeById(nodeId);
    if (!node) return null;

    const finalDmg = Math.max(1, Math.round(dmg));
    const isPerfect = Boolean(opts?.isPerfect);

    const res = applyNodeDamagePure(node, finalDmg, opts?.preventBreak, opts?.beatIndex);
    if (!res) return null;

    const centerY = Math.round(node.y - 0.36 * node.artSize);

    if (res.broken) {
      node.root.visible = false;
      if (node.isMeteor) {
        const weatherId = node.meteorWeatherId ?? undefined;
        node.meteorWeatherId = null;
        for (const n of this.nodes) {
          n.root.visible = n.alive;
        }
        return {
          broken: true,
          variantKey: 'geode',
          dmgDealt: res.dmgDealt,
          isMeteor: true,
          meteorWeatherId: weatherId,
          isPerfect,
          wx: node.x,
          wy: centerY,
        };
      }
      const eventKind = node.pitEventKind ?? undefined;
      node.pitEventKind = null;
      node.respawnTimer = Math.max(0.18, PIT_ORE_RESPAWN_SEC / this.respawnSpeedMult);
      return {
        broken: true,
        variantKey: node.variant.key,
        dmgDealt: res.dmgDealt,
        excessDmg: Math.max(0, finalDmg - res.dmgDealt),
        pitEventKind: eventKind,
        isPerfect,
        wx: node.x,
        wy: centerY,
      };
    }

    return {
      broken: false,
      variantKey: node.isMeteor ? 'geode' : node.variant.key,
      dmgDealt: res.dmgDealt,
      isMeteor: node.isMeteor,
      meteorWeatherId: node.meteorWeatherId ?? undefined,
      pitEventKind: node.pitEventKind ?? undefined,
      isPerfect,
      wx: node.x,
      wy: centerY,
    };
  }

  public hitNearestOrRandomNode(
    dmg: number,
    opts?: OreAttackFx2DOptions
  ): (OreHitResult & { wx: number; wy: number }) | null {
    if (this.meteorNode.alive) {
      return this.applyHitToNode(this.meteorNode.id, dmg, false, opts);
    }
    if (this.tutorialHighlightActive) {
      const tutorialTarget = this.nodes[2] ?? this.nodes[0];
      if (tutorialTarget && tutorialTarget.alive) {
        return this.applyHitToNode(tutorialTarget.id, dmg, false, opts);
      }
    }
    if (this.focusActive) {
      const targetId = this.getActiveFocusNodeId();
      if (targetId !== null) {
        const hit = this.applyHitToNode(targetId, dmg, false, opts);
        if (hit) return hit;
      }
    }
    if (opts?.preferredNodeIndex !== undefined) {
      const pref = this.nodes[opts.preferredNodeIndex];
      if (pref && pref.alive) {
        return this.applyHitToNode(pref.id, dmg, false, opts);
      }
    }
    const alive = this.nodes.filter((n) => n.alive);
    if (alive.length === 0) return null;
    const picked = alive[Math.floor(Math.random() * alive.length)];
    return this.applyHitToNode(picked.id, dmg, false, opts);
  }

  public update(dtSec: number, elapsed: number): void {
    this.pitRingSigil.rotation = elapsed * 0.14;
    if (!this.meteorNode.alive) {
      for (const node of this.nodes) {
        if (!node.alive) {
          node.respawnTimer -= dtSec;
          if (node.respawnTimer <= 0) {
            this.spawnNode(node);
          }
        }
      }
    }
    this.redrawFocusAndEventReticles(elapsed);
  }

  private redrawFocusAndEventReticles(elapsed: number): void {
    const targetId = this.focusActive ? this.getActiveFocusNodeId() : null;
    const target = targetId !== null ? this.getNodeById(targetId) : null;

    let key = '';
    for (const node of this.nodes) {
      if (node.alive && node.pitEventKind) {
        key += `${node.id}:${node.pitEventKind}:${node.x},${node.y};`;
      }
    }
    if (target) {
      key += `F:${target.id}:${target.x},${target.y}`;
    }

    if (!key) {
      if (this.lastReticleKey !== '') {
        this.lastReticleKey = '';
        this.focusReticleGfx.clear();
        this.focusReticleGfx.visible = false;
      }
      return;
    }

    this.focusReticleGfx.visible = true;
    this.focusReticleGfx.alpha = 0.8 + Math.sin(elapsed * 7) * 0.18;

    if (key === this.lastReticleKey) {
      return;
    }
    this.lastReticleKey = key;
    this.focusReticleGfx.clear();

    for (const node of this.nodes) {
      if (!node.alive || !node.pitEventKind) continue;
      const evCol = node.pitEventKind === 'golden_vein' ? 0xfbbf24 : 0x22d3ee;
      const cy = node.y - Math.round(node.artSize * 0.34);
      const r = Math.round(node.artSize * 0.54);
      this.focusReticleGfx.circle(node.x, cy, r).stroke({ color: evCol, width: 2.6, alpha: 0.72 });
    }
    if (target) {
      const cy = target.y - Math.round(target.artSize * 0.36);
      const r = Math.round(target.artSize * 0.56);
      this.focusReticleGfx
        .circle(target.x, cy, r)
        .stroke({ color: 0xff3b5c, width: 3.2, alpha: 0.92 })
        .circle(target.x, cy, r + 6)
        .stroke({ color: 0xfde047, width: 1.8, alpha: 0.75 });
    }
  }

  public getAliveOreBars(worldToScreen: (wx: number, wy: number) => { x: number; y: number }): OreHpScreen[] {
    const bars: OreHpScreen[] = [];
    for (const node of this.getAliveNodes()) {
      const yOffset = node.isMeteor ? 118 : Math.round(Math.max(76, node.artSize * 0.86));
      const p = worldToScreen(node.x, node.y - yOffset);
      bars.push({
        id: node.id,
        x: p.x,
        y: p.y,
        hp: node.hp,
        maxHp: node.maxHp,
        variantKey: node.isMeteor ? 'geode' : node.variant.key,
        isMeteor: node.isMeteor || undefined,
        meteorWeatherId: node.meteorWeatherId ?? undefined,
        pitEventKind: node.pitEventKind ?? undefined,
        focused: this.focusActive && this.getActiveFocusNodeId() === node.id,
      });
    }
    return bars;
  }

  public getSweetSpotScreen(_worldToScreen?: (wx: number, wy: number) => { x: number; y: number }): SweetSpotScreen | null {
    return null;
  }

  public destroy(): void {
    this.root.destroy({ children: true });
  }
}
