import { Container, Graphics, Rectangle, Sprite } from 'pixi.js';
import { getChibiById } from '../game/ChibiCatalog';
import { ENCHANTS } from '../game/GameData';
import type {
  AltarPedestalAnchor,
  ShopChibiBubbleAnchor,
  ShopStationAnchor,
  ShopStationId,
} from '../game/StageContract';
import { ChibiSprite2D } from './ChibiSprite2D';
import { parseVfxColor } from './SkillVfx2D';
import { loadCrispSpriteTexture } from './SpriteAssetBank';

interface StationDef2D {
  id: ShopStationId;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  signY: number;
  hitW: number;
  hitH: number;
  hitOffY: number;
  showSprite: boolean;
  spriteHeight?: number;
  color: number;
  iconUrl: string;
}

interface StationNode2D extends StationDef2D {
  root: Container;
  padGfx: Graphics;
  sprite: Sprite;
}

interface AltarSlot2D {
  id: string;
  name: string;
  chancePct: number;
  color: string;
  x: number;
  y: number;
  angle: number;
  baseScale: number;
  root: Container;
  ringGfx: Graphics;
  sprite: Sprite;
}

const ALTAR_WHEEL_HEIGHT = 492;
const ALTAR_NEEDLE_HEIGHT = 310;
const ALTAR_ORB_SIZE = 52;
const ALTAR_WHEEL_HUB_ANCHOR_X = 491.5 / 984;
const ALTAR_WHEEL_HUB_ANCHOR_Y = 494.5 / 996;

/** Exact pixel-measured center offsets (normalized by wheel height 996) of each gold socket on `altar_wheel.webp`. */
const ALTAR_WHEEL_SOCKET_OFFSETS: Record<string, { dxRatio: number; dyRatio: number }> = {
  blazing: { dxRatio: 0.0, dyRatio: -0.4182 },
  glacial: { dxRatio: 0.2545, dyRatio: -0.3434 },
  quaking: { dxRatio: 0.4142, dyRatio: -0.134 },
  surging: { dxRatio: 0.4137, dyRatio: 0.131 },
  radiant: { dxRatio: 0.255, dyRatio: 0.3439 },
  thundering: { dxRatio: 0.0, dyRatio: 0.4232 },
  cataclysmic: { dxRatio: -0.255, dyRatio: 0.3439 },
  sundering: { dxRatio: -0.4137, dyRatio: 0.131 },
  timeless: { dxRatio: -0.4142, dyRatio: -0.134 },
  spellbound: { dxRatio: -0.254, dyRatio: -0.3434 },
};

interface PlazaWalker2D {
  id: string;
  name: string;
  accentColor: string;
  sprite: ChibiSprite2D;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  pauseTimer: number;
  bubbleText: string | null;
  bubbleTimer: number;
  bubbleDuration: number;
  lastQuote: string | null;
  cooldown: number;
}

/** Illustrated Cavern Sanctuary Plaza (`public/stages/shop_plaza.jpg`) station layout in 1280x720 virtual space. */
const SHOP_STATIONS: readonly StationDef2D[] = [
  // Upper Balcony (Omega Left Rune Pad, Center Crystal Dais, Omega Right Rune Pad)
  {
    id: 'omega-left',
    title: 'Crimson Ronin',
    subtitle: 'Omega Boss • Left Pad',
    x: 218,
    y: 186,
    signY: 252,
    hitW: 136,
    hitH: 124,
    hitOffY: -46,
    showSprite: true,
    spriteHeight: 90,
    color: 0xef4444,
    iconUrl: '/chibi/crimson-ronin/pose.webp',
  },
  {
    id: 'tower',
    title: 'Gem Tower',
    subtitle: 'Grind Gems & Dice',
    x: 640,
    y: 150,
    signY: 222,
    hitW: 216,
    hitH: 164,
    hitOffY: -22,
    showSprite: false,
    color: 0xa855f7,
    iconUrl: '/hud/tower.webp',
  },
  {
    id: 'omega-right',
    title: 'Obsidian Sovereign',
    subtitle: 'Omega Boss • Right Pad',
    x: 1062,
    y: 186,
    signY: 252,
    hitW: 136,
    hitH: 124,
    hitOffY: -46,
    showSprite: true,
    spriteHeight: 90,
    color: 0xc084fc,
    iconUrl: '/chibi/obsidian-sovereign/pose.webp',
  },
  // Middle Row (Sell Stall, Enchant Rune Crystal, Gem Potion Stall)
  {
    id: 'sell',
    title: 'Sell Items!',
    subtitle: 'Sell Ores & Chibi',
    x: 410,
    y: 365,
    signY: 320,
    hitW: 178,
    hitH: 156,
    hitOffY: -10,
    showSprite: false,
    color: 0x4ade80,
    iconUrl: '/hud/shopBasket.webp',
  },
  {
    id: 'altar',
    title: 'Enchant Altar',
    subtitle: 'Spin Enchants',
    x: 640,
    y: 365,
    signY: 324,
    hitW: 172,
    hitH: 174,
    hitOffY: -4,
    showSprite: false,
    color: 0xfde047,
    iconUrl: '/hud/enchant.webp',
  },
  {
    id: 'gems',
    title: 'Gem Shop!',
    subtitle: 'Elixirs & Potions',
    x: 870,
    y: 365,
    signY: 320,
    hitW: 178,
    hitH: 156,
    hitOffY: -10,
    showSprite: false,
    color: 0xf472b6,
    iconUrl: '/hud/gem.webp',
  },
  // Foreground Row (Pickaxe Stall, Relic Forge Smithy)
  {
    id: 'pickaxe',
    title: 'Pickaxes!',
    subtitle: 'Buy Pickaxes',
    x: 212,
    y: 475,
    signY: 392,
    hitW: 236,
    hitH: 184,
    hitOffY: -10,
    showSprite: false,
    color: 0x38bdf8,
    iconUrl: '/pickaxes/sunwheel.webp',
  },
  {
    id: 'forge',
    title: 'Relic Forge',
    subtitle: 'Craft & Equip Relics',
    x: 1068,
    y: 475,
    signY: 392,
    hitW: 236,
    hitH: 184,
    hitOffY: -10,
    showSprite: false,
    color: 0xf97316,
    iconUrl: '/hud/sparkle.webp',
  },
];

const PLAZA_QUOTES = [
  'Shiny loot today!',
  'Spin the Enchant Altar!',
  'Let us climb Gem Tower!',
  'Time to upgrade Pickaxe!',
  'Let us forge a Relic!',
  'Ready to challenge Ronin!',
  'Stocking up on Potions!',
  'Golden Vein soon, maybe?',
  'Time to fuse a Titan!',
  'Feeling super lucky today!',
  'Crush that Omega Boss!',
  'Oooh, sparkling crystals!',
];

const MAX_ACTIVE_PLAZA_BUBBLES = 2;
const PLAZA_BUBBLE_DURATION_SEC = 3.2;

/**
 * 2D PixiJS v8 Shop Street Promenade ('shop') and Enchant Altar Sanctuary ('altar').
 */
export class ShopAltarStage2D {
  public readonly shopRoot = new Container();
  public readonly altarRoot = new Container();

  private readonly shopBg = new Graphics();
  private readonly shopFloorSprite = new Sprite();
  private readonly stations: StationNode2D[] = [];
  private readonly walkersLayer = new Container();
  private readonly walkers = new Map<string, PlazaWalker2D>();

  private readonly altarWheelSprite = new Sprite();
  private readonly altarGlowGfx = new Graphics();
  private readonly altarNeedleSprite = new Sprite();
  private readonly altarSlots: AltarSlot2D[] = [];
  private readonly altarCenterX = 338;
  private readonly altarCenterY = 392;
  private readonly altarRadius = Math.round(ALTAR_WHEEL_HEIGHT * 0.4212);

  private spinning = false;
  private spinTimer = 0;
  private spinDuration = 1.9;
  private spinStartAngle = -Math.PI * 0.5;
  private spinEndAngle = -Math.PI * 0.5;
  private needleAngle = -Math.PI * 0.5;
  private highlightIndex = -1;
  private altarAnimElapsed = 0;
  private onSpinComplete?: () => void;
  private readonly assetReadyPromises: Promise<unknown>[] = [];

  constructor(private readonly onStationClick?: (id: ShopStationId) => void) {
    this.walkersLayer.sortableChildren = true;
    this.shopRoot.addChild(this.shopBg, this.shopFloorSprite, this.walkersLayer);
    this.altarWheelSprite.anchor.set(ALTAR_WHEEL_HUB_ANCHOR_X, ALTAR_WHEEL_HUB_ANCHOR_Y);
    this.altarWheelSprite.position.set(this.altarCenterX, this.altarCenterY);
    this.altarNeedleSprite.anchor.set(0.4972, 0.5545);
    this.altarNeedleSprite.position.set(this.altarCenterX, this.altarCenterY);
    this.altarRoot.addChild(this.altarWheelSprite, this.altarGlowGfx, this.altarNeedleSprite);

    this.buildShopPlaza();
    this.buildAltarRoom();
  }

  private buildShopPlaza(): void {
    // Backdrop illustration (`public/stages/shop_plaza.jpg`) handles the cavern sanctuary, stalls, and balcony geometry.
    this.shopFloorSprite.visible = false;
    this.shopBg.visible = false;

    for (const st of SHOP_STATIONS) {
      const root = new Container();
      root.position.set(st.x, st.y);
      root.eventMode = 'static';
      root.cursor = 'pointer';
      root.hitArea = new Rectangle(-st.hitW * 0.5, -st.hitH * 0.5 + st.hitOffY, st.hitW, st.hitH);
      root.on('pointerdown', (ev) => {
        ev.stopPropagation();
        this.onStationClick?.(st.id);
      });

      const padGfx = new Graphics();
      const sprite = new Sprite();
      sprite.anchor.set(0.5, 0.9);
      sprite.visible = st.showSprite;
      root.addChild(padGfx, sprite);
      this.shopRoot.addChild(root);

      if (st.showSprite) {
        padGfx.ellipse(0, -2, 38, 10).fill({ color: 0x050814, alpha: 0.52 });
        const targetH = st.spriteHeight ?? 88;
        this.assetReadyPromises.push(
          loadCrispSpriteTexture(st.iconUrl, true)
            .then((tex) => {
              if (root.destroyed) return;
              sprite.texture = tex;
              const maxDim = Math.max(1, tex.width, tex.height);
              sprite.scale.set(targetH / maxDim);
            })
            .catch(() => {})
        );
      }

      this.stations.push({ ...st, root, padGfx, sprite });
    }
  }

  private buildAltarRoom(): void {
    const cx = this.altarCenterX;
    const cy = this.altarCenterY;
    const r = this.altarRadius;

    // Illustrated UI-kit Celestial Zodiac Wheel + Golden Sword Needle (`/enchants/altar_wheel.webp` & `/enchants/altar_needle.webp`)
    this.assetReadyPromises.push(
      loadCrispSpriteTexture('/enchants/altar_wheel.webp', true)
        .then((tex) => {
          if (this.altarRoot.destroyed) return;
          this.altarWheelSprite.texture = tex;
          this.altarWheelSprite.scale.set(ALTAR_WHEEL_HEIGHT / Math.max(1, tex.height));
        })
        .catch(() => {})
    );

    this.assetReadyPromises.push(
      loadCrispSpriteTexture('/enchants/altar_needle.webp', true)
        .then((tex) => {
          if (this.altarRoot.destroyed) return;
          this.altarNeedleSprite.texture = tex;
          this.altarNeedleSprite.scale.set(ALTAR_NEEDLE_HEIGHT / Math.max(1, tex.height));
        })
        .catch(() => {})
    );

    // 10 Enchant orb medallions locked cleanly inside each measured gold socket on the wheel
    const total = Math.max(1, ENCHANTS.length);
    for (let i = 0; i < total; i++) {
      const enc = ENCHANTS[i];
      const measured = ALTAR_WHEEL_SOCKET_OFFSETS[enc.id];
      const x = measured
        ? cx + measured.dxRatio * ALTAR_WHEEL_HEIGHT
        : Math.round(cx + Math.cos((i / total) * Math.PI * 2 - Math.PI * 0.5) * r);
      const y = measured
        ? cy + measured.dyRatio * ALTAR_WHEEL_HEIGHT
        : Math.round(cy + Math.sin((i / total) * Math.PI * 2 - Math.PI * 0.5) * r);
      const ang = Math.atan2(y - cy, x - cx);

      const root = new Container();
      root.position.set(x, y);

      const ringGfx = new Graphics();
      const sprite = new Sprite();
      sprite.anchor.set(0.5, 0.5);
      root.addChild(ringGfx, sprite);
      this.altarRoot.addChild(root);

      const slot: AltarSlot2D = {
        id: enc.id,
        name: enc.name,
        chancePct: enc.chancePct,
        color: enc.color,
        x,
        y,
        angle: ang,
        baseScale: 1,
        root,
        ringGfx,
        sprite,
      };
      this.redrawAltarSlot(slot, false);
      this.altarSlots.push(slot);

      this.assetReadyPromises.push(
        loadCrispSpriteTexture(`/enchants/${enc.id}.webp`, true)
          .then((tex) => {
            if (root.destroyed) return;
            sprite.texture = tex;
            slot.baseScale = ALTAR_ORB_SIZE / Math.max(1, tex.width, tex.height);
            sprite.scale.set(slot.baseScale);
          })
          .catch(() => {})
      );
    }

    // Keep rotating needle above all 10 slot rings so its tip cleanly points right into the winning socket
    this.altarRoot.setChildIndex(this.altarNeedleSprite, this.altarRoot.children.length - 1);
    this.redrawNeedle();
  }

  private redrawAltarSlot(slot: AltarSlot2D, highlighted: boolean): void {
    slot.ringGfx.clear();
    if (!highlighted) return;
    const col = parseVfxColor(slot.color, 0xfde047);
    const pulse = 0.5 + 0.5 * Math.sin(this.altarAnimElapsed * 5.2);
    slot.ringGfx
      .circle(0, 0, 39 + pulse * 3)
      .stroke({ color: 0xfde047, width: 2.5, alpha: 0.45 + pulse * 0.35 })
      .circle(0, 0, 31)
      .fill({ color: col, alpha: 0.24 })
      .stroke({ color: 0xfde047, width: 3.5, alpha: 0.96 })
      .circle(0, 0, 27)
      .stroke({ color: 0xffffff, width: 1.5, alpha: 0.8 });
  }

  private redrawNeedle(): void {
    // Needle artwork points straight up (-PI/2), so align rotation to math radians (+PI/2)
    this.altarNeedleSprite.rotation = this.needleAngle + Math.PI * 0.5;
  }

  public syncPlazaMiners(chibiIds: readonly (string | null)[]): void {
    const activeIds = new Set<string>();
    chibiIds.forEach((id, idx) => {
      if (!id) return;
      const key = `${idx}:${id}`;
      activeIds.add(key);
      if (this.walkers.has(key)) return;
      const def = getChibiById(id);
      if (!def) return;

      const sprite = new ChibiSprite2D(def, { targetHeight: 74, phaseOffset: idx * 0.9 });
      const x = 440 + idx * 100;
      const y = 495 + (idx % 2) * 34;
      sprite.root.position.set(x, y);
      sprite.root.zIndex = y;
      this.walkersLayer.addChild(sprite.root);
      this.walkers.set(key, {
        id: key,
        name: def.name,
        accentColor: def.accentColor,
        sprite,
        x,
        y,
        targetX: x,
        targetY: y,
        pauseTimer: 0.6 + idx * 0.35,
        bubbleText: null,
        bubbleTimer: 0,
        bubbleDuration: PLAZA_BUBBLE_DURATION_SEC,
        lastQuote: null,
        cooldown: 0.45 + idx * 1.45,
      });
    });

    for (const [key, w] of this.walkers) {
      if (!activeIds.has(key)) {
        this.walkersLayer.removeChild(w.sprite.root);
        w.sprite.destroy();
        this.walkers.delete(key);
      }
    }
  }

  public triggerSpin(targetEnchantId: string, onComplete?: () => void): void {
    const idx = Math.max(0, ENCHANTS.findIndex((e) => e.id === targetEnchantId));
    const slot = this.altarSlots[idx];
    const targetAng = slot
      ? slot.angle
      : (idx / Math.max(1, ENCHANTS.length)) * Math.PI * 2 - Math.PI * 0.5;
    // Normalize current needleAngle cleanly to [targetAng - 2*PI, targetAng] so spin always sweeps smoothly clockwise ~4 full rotations
    const twoPi = Math.PI * 2;
    let baseAng = ((this.needleAngle % twoPi) + twoPi) % twoPi;
    const normTarget = ((targetAng % twoPi) + twoPi) % twoPi;
    while (baseAng > normTarget) baseAng -= twoPi;

    this.spinning = true;
    this.spinTimer = 0;
    this.spinDuration = 1.9;
    this.spinStartAngle = baseAng;
    this.spinEndAngle = normTarget + twoPi * 4;
    this.highlightIndex = idx;
    this.altarSlots.forEach((s) => this.redrawAltarSlot(s, false));
    this.onSpinComplete = onComplete;
  }

  public isSpinning(): boolean {
    return this.spinning;
  }

  public update(dtSec: number, elapsed: number, activeMode: 'shop' | 'altar'): void {
    if (activeMode === 'shop') {
      for (let i = 0; i < this.stations.length; i++) {
        const st = this.stations[i];
        if (st.showSprite) {
          st.sprite.position.y = Math.sin(elapsed * 2.1 + i * 0.7) * 3.0;
        }
      }
      let activeBubbles = 0;
      const activeSpeakers: PlazaWalker2D[] = [];
      for (const w of this.walkers.values()) {
        if (w.bubbleTimer > 0 && w.bubbleText) {
          activeBubbles += 1;
          activeSpeakers.push(w);
        }
      }

      for (const w of this.walkers.values()) {
        w.sprite.update(dtSec, elapsed);
        if (w.bubbleTimer > 0) {
          w.bubbleTimer = Math.max(0, w.bubbleTimer - dtSec);
          if (w.bubbleTimer === 0) {
            w.bubbleText = null;
            activeBubbles = Math.max(0, activeBubbles - 1);
          }
        } else {
          w.cooldown -= dtSec;
          if (w.cooldown <= 0) {
            const tooCrowded =
              activeBubbles >= MAX_ACTIVE_PLAZA_BUBBLES ||
              activeSpeakers.some((other) => other.bubbleText !== null && Math.abs(other.x - w.x) < 165);
            if (tooCrowded) {
              w.cooldown = 0.8 + Math.random() * 0.8;
            } else {
              const activeTexts = new Set(activeSpeakers.map((s) => s.bubbleText).filter(Boolean));
              const pool = PLAZA_QUOTES.filter((q) => q !== w.lastQuote && !activeTexts.has(q));
              const choices = pool.length > 0 ? pool : PLAZA_QUOTES;
              const picked = choices[Math.floor(Math.random() * choices.length)];
              w.bubbleText = picked;
              w.lastQuote = picked;
              w.bubbleDuration = PLAZA_BUBBLE_DURATION_SEC;
              w.bubbleTimer = PLAZA_BUBBLE_DURATION_SEC;
              w.cooldown = 5.2 + Math.random() * 3.8;
              activeBubbles += 1;
              activeSpeakers.push(w);
            }
          }
        }

        if (w.pauseTimer > 0) {
          w.pauseTimer -= dtSec;
          w.sprite.setState('idle');
          if (w.pauseTimer <= 0) {
            w.targetX = 410 + Math.random() * 460;
            w.targetY = 480 + Math.random() * 75;
          }
        } else {
          const dx = w.targetX - w.x;
          const dy = w.targetY - w.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 8) {
            w.pauseTimer = 1.4 + Math.random() * 1.8;
          } else {
            const speed = 82;
            w.x += (dx / dist) * speed * dtSec;
            w.y += (dy / dist) * speed * dtSec;
            w.sprite.setFacing(dx >= 0 ? 1 : -1);
            w.sprite.setState('dash');
            w.sprite.root.position.set(w.x, w.y);
            w.sprite.root.zIndex = w.y;
          }
        }
      }
    } else if (activeMode === 'altar') {
      this.altarAnimElapsed = elapsed;
      const cx = this.altarCenterX;
      const cy = this.altarCenterY;

      if (this.spinning) {
        this.spinTimer += dtSec;
        const t = Math.min(1, this.spinTimer / this.spinDuration);
        const eased = 1 - Math.pow(1 - t, 3);
        this.needleAngle = this.spinStartAngle + (this.spinEndAngle - this.spinStartAngle) * eased;
        this.redrawNeedle();
        if (t >= 1) {
          this.spinning = false;
          const slot = this.altarSlots[this.highlightIndex];
          if (slot) {
            this.needleAngle = slot.angle;
            this.redrawNeedle();
          }
          this.altarSlots.forEach((s, i) => this.redrawAltarSlot(s, i === this.highlightIndex));
          const cb = this.onSpinComplete;
          this.onSpinComplete = undefined;
          cb?.();
        }
      }

      // Dynamic celestial glow ray & winning socket aura animation
      this.altarGlowGfx.clear();
      const hubPulse = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
      this.altarGlowGfx
        .circle(cx, cy, 46 + hubPulse * 4)
        .stroke({ color: this.spinning ? 0x38bdf8 : 0xc084fc, width: 2.5, alpha: 0.35 + hubPulse * 0.25 });

      if (!this.spinning && this.highlightIndex >= 0 && this.highlightIndex < this.altarSlots.length) {
        const win = this.altarSlots[this.highlightIndex];
        const col = parseVfxColor(win.color, 0xfde047);
        this.altarGlowGfx
          .moveTo(cx, cy)
          .lineTo(win.x, win.y)
          .stroke({ color: col, width: 8, alpha: 0.16 + hubPulse * 0.14 })
          .moveTo(cx, cy)
          .lineTo(win.x, win.y)
          .stroke({ color: 0xfde047, width: 2.8, alpha: 0.52 + hubPulse * 0.25 });
        this.redrawAltarSlot(win, true);
      }

      for (let i = 0; i < this.altarSlots.length; i++) {
        const s = this.altarSlots[i];
        const isWin = !this.spinning && i === this.highlightIndex;
        const sc = isWin ? s.baseScale * (1.1 + hubPulse * 0.06) : s.baseScale;
        if (s.sprite.scale.x !== sc) {
          s.sprite.scale.set(sc);
        }
      }
    }
  }

  /** Retained for stage focus contract; Shop Plaza relies on the Sell sign arrow instead of pulsing canvas rings. */
  public setTutorialSellHighlight(_active: boolean): void {}

  public getShopAnchors(worldToScreen: (wx: number, wy: number) => { x: number; y: number }): ShopStationAnchor[] {
    return this.stations.map((st) => {
      const p = worldToScreen(st.x, st.signY);
      return {
        id: st.id,
        title: st.title,
        subtitle: st.subtitle,
        x: p.x,
        y: p.y,
        visible: true,
      };
    });
  }

  public getShopBubbleAnchors(
    worldToScreen: (wx: number, wy: number) => { x: number; y: number }
  ): ShopChibiBubbleAnchor[] {
    const out: ShopChibiBubbleAnchor[] = [];
    for (const w of this.walkers.values()) {
      if (!w.bubbleText || w.bubbleTimer <= 0) continue;
      const elapsedInBubble = Math.max(0, w.bubbleDuration - w.bubbleTimer);
      const fadeIn = Math.min(1, elapsedInBubble / 0.2);
      const fadeOut = Math.min(1, w.bubbleTimer / 0.36);
      const opacity = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
      const p = worldToScreen(w.x, w.y - 94);
      out.push({
        id: w.id,
        x: p.x,
        y: p.y,
        text: w.bubbleText,
        speakerName: w.name,
        accentColor: w.accentColor,
        opacity,
      });
    }
    return out;
  }

  public getAltarAnchors(worldToScreen: (wx: number, wy: number) => { x: number; y: number }): AltarPedestalAnchor[] {
    return this.altarSlots.map((slot, i) => {
      const p = worldToScreen(slot.x, slot.y + 37);
      return {
        id: slot.id,
        name: slot.name,
        chancePct: slot.chancePct,
        color: slot.color,
        x: p.x,
        y: p.y,
        visible: true,
        highlighted: i === this.highlightIndex,
      };
    });
  }

  /** Resolves once Plaza station sprites, roaming Chibis, and Enchant Altar wheel/orb textures finish loading. */
  public async whenReady(): Promise<void> {
    const walkerTasks: Promise<void>[] = [];
    for (const w of this.walkers.values()) {
      walkerTasks.push(w.sprite.whenReady());
    }
    await Promise.allSettled([...this.assetReadyPromises, ...walkerTasks]);
  }

  public destroy(): void {
    for (const w of this.walkers.values()) {
      w.sprite.destroy();
    }
    this.walkers.clear();
    this.shopRoot.destroy({ children: true });
    this.altarRoot.destroy({ children: true });
  }
}
