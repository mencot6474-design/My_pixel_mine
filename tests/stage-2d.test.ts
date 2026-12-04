import { describe, expect, it } from 'vitest';
import { CHIBI_CATALOG, getChibiById } from '../src/game/ChibiCatalog';
import { FUSION_RECIPES } from '../src/game/FusionData';
import {
  applyNodeDamagePure,
  computeMeteorDynamicHp,
  resolvePriorityOreNodeId,
} from '../src/game/PitDomain';
import {
  computePitEventBonusGems,
  PIT_EVENT_COOLDOWN_MAX_SEC,
  PIT_EVENT_COOLDOWN_MIN_SEC,
  PIT_EVENT_DEFS,
  rollNextPitEventCooldownSec,
  rollPitEventKind,
} from '../src/game/PitEventsDomain';
import {
  DEFAULT_WORLD_PALETTE,
  rollOreVariant,
  STAGE_PEDESTAL_COUNT,
  WORLD_PALETTES,
} from '../src/game/WorldPalettes';
import { BossArena2D } from '../src/game2d/BossArena2D';
import { ChibiSprite2D, ENCHANT_AURA_FPS, getEnchantAuraFrameIndex } from '../src/game2d/ChibiSprite2D';
import { FusionStage2D } from '../src/game2d/FusionStage2D';
import {
  getRiftPortalFrameIndex,
  MineStage2D,
  RIFT_PORTAL_ACTIVE_FPS,
  RIFT_PORTAL_INACTIVE_FPS,
} from '../src/game2d/MineStage2D';
import { OrePit2D } from '../src/game2d/OrePit2D';
import { computePixiResolution, PixiAppHost, SAFE_STAGE_H, VIRTUAL_STAGE_H, VIRTUAL_STAGE_W } from '../src/game2d/PixiAppHost';
import { ShopAltarStage2D } from '../src/game2d/ShopAltarStage2D';
import {
  ATTACK_TIER_VFX_SPECS,
  computeInitialAttackDelay,
  computeStaggeredAttackInterval,
  resolveAttackVfxTier,
  SkillVfx2D,
} from '../src/game2d/SkillVfx2D';
import { TowerArena2D } from '../src/game2d/TowerArena2D';
import { WeatherFx2D } from '../src/game2d/WeatherFx2D';

function createFakeMountEl(): HTMLElement {
  return {
    clientWidth: 1280,
    clientHeight: 720,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    appendChild: () => {},
  } as unknown as HTMLElement;
}

describe('PixiJS v8 2D Stage Foundation', () => {
  it('computes crisp DPR resolution caps across quality presets', () => {
    expect(computePixiResolution('low', 3)).toBe(1.5);
    expect(computePixiResolution('medium', 3)).toBe(1.75);
    expect(computePixiResolution('high', 3)).toBe(2);
    expect(computePixiResolution('high', 1)).toBe(1);
    expect(computePixiResolution('low', Number.NaN)).toBe(1);
  });

  it('scales virtual 1280x720 stage coordinates cleanly to viewport pixels', () => {
    const fakeEl = { clientWidth: 1920, clientHeight: 1080 } as unknown as HTMLElement;
    const host = new PixiAppHost(fakeEl);
    const vp = host.syncViewportLayout();

    expect(vp.scale).toBeCloseTo(1.5, 4);
    expect(vp.offsetX).toBe(0);
    expect(vp.offsetY).toBe(0);

    const center = host.worldToScreen(VIRTUAL_STAGE_W * 0.5, VIRTUAL_STAGE_H * 0.5);
    expect(center.x).toBeCloseTo(960, 4);
    expect(center.y).toBeCloseTo(540, 4);
    host.destroy();
  });

  it('fills wide landscape desktop viewports edge-to-edge while protecting SAFE_STAGE_H', () => {
    const desktopWide = { clientWidth: 1920, clientHeight: 920 } as unknown as HTMLElement;
    const hostWide = new PixiAppHost(desktopWide);
    const vpWide = hostWide.syncViewportLayout();
    expect(vpWide.scale).toBeCloseTo(1.5, 4);
    expect(vpWide.offsetX).toBe(0);
    hostWide.destroy();

    const extremeRibbon = { clientWidth: 1920, clientHeight: 400 } as unknown as HTMLElement;
    const hostRibbon = new PixiAppHost(extremeRibbon);
    const vpRibbon = hostRibbon.syncViewportLayout();
    expect(vpRibbon.scale).toBeCloseTo(400 / SAFE_STAGE_H, 4);
    expect(vpRibbon.offsetX).toBeGreaterThan(0);
    hostRibbon.destroy();
  });

  it('instantiates and animates ChibiSprite2D cleanly without DOM/WebGL', () => {
    const def = getChibiById('astral-recruit') ?? CHIBI_CATALOG[0];
    const sprite = new ChibiSprite2D(def, { targetHeight: 120, phaseOffset: 0.5 });
    sprite.setEnchant('lucky-1');
    expect(sprite.getEnchantId()).toBeNull();
    sprite.setEnchant('surging');
    expect(sprite.getEnchantId()).toBe('surging');
    sprite.setEnchant('blazing');
    expect(sprite.getEnchantId()).toBe('blazing');
    sprite.triggerAttackSwing(120, -40, 0.3);
    sprite.update(0.016, 1.2);
    expect(sprite.getDef().id).toBe(def.id);
    expect(sprite.root.children.length).toBe(1);
    sprite.destroy();
  });

  it('computes 14 FPS 4x2 enchant aura frame indices (0..7 standard vs 2..7 blazing)', () => {
    const standardFrames = Array.from({ length: 10 }, (_, i) =>
      getEnchantAuraFrameIndex('surging', (i + 0.1) / ENCHANT_AURA_FPS, 0)
    );
    expect(standardFrames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);

    const blazingFrames = Array.from({ length: 8 }, (_, i) =>
      getEnchantAuraFrameIndex('blazing', (i + 0.1) / ENCHANT_AURA_FPS, 0)
    );
    expect(blazingFrames).toEqual([2, 3, 4, 5, 6, 7, 2, 3]);
  });

  it('computes 4x2 rift portal sprite frame indices for active and inactive states', () => {
    const activeFrames = Array.from({ length: 10 }, (_, i) =>
      getRiftPortalFrameIndex(true, (i + 0.1) / RIFT_PORTAL_ACTIVE_FPS)
    );
    expect(activeFrames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);

    const inactiveFrames = Array.from({ length: 10 }, (_, i) =>
      getRiftPortalFrameIndex(false, (i + 0.1) / RIFT_PORTAL_INACTIVE_FPS)
    );
    expect(inactiveFrames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
  });

  it('manages 5 alternating pit ores, meteors, pit events, and damage in OrePit2D', () => {
    const pit = new OrePit2D(DEFAULT_WORLD_PALETTE);
    expect(pit.getAliveNodes().length).toBe(5);
    const firstOreId = pit.getAliveNodes()[0].oreDef.id;

    pit.setActiveNodeCount(8);
    expect(pit.getAliveNodes().length).toBe(5);

    // Break slot 0 ore and verify sequential respawn alternates to a different ore
    const hitBreak = pit.hitNearestOrRandomNode(1_000_000, { preferredNodeIndex: 0 });
    expect(hitBreak?.broken).toBe(true);
    expect(pit.getAliveNodes().length).toBe(4);

    pit.update(0.6, 1.0);
    expect(pit.getAliveNodes().length).toBe(5);
    expect(pit.getAliveNodes()[0].oreDef.id).not.toBe(firstOreId);

    pit.spawnWeatherMeteor('celestial', 1, 5000);
    expect(pit.hasAliveMeteor()).toBe(true);
    expect(pit.getAliveNodes().length).toBe(1);
    const meteorHit = pit.hitNearestOrRandomNode(6000);
    expect(meteorHit?.isMeteor).toBe(true);

    pit.clearWeatherMeteor();
    expect(pit.hasAliveMeteor()).toBe(false);
    expect(pit.getAliveNodes().length).toBe(5);

    expect(pit.activatePitEvent('golden_vein')).not.toBeNull();
    pit.clearPitEvent();

    const bars = pit.getAliveOreBars((x, y) => ({ x, y }));
    expect(bars.length).toBe(5);
    pit.destroy();
  });

  it('updates WeatherFx2D particles across weather and fever tiers', () => {
    const fx = new WeatherFx2D();
    fx.setWeather('snow_rain');
    fx.setFeverTier(2);
    fx.setQualityScale(1);
    fx.update(0.016);
    expect(fx.root.visible).toBe(true);
    fx.destroy();
  });

  it('operates MineStage2D across all 7 modes via IMineStage contract', () => {
    let shopAnchorsCount = 0;
    let altarAnchorsCount = 0;
    let towerBarsCount = 0;
    const stage = new MineStage2D(createFakeMountEl(), {
      onShopAnchors: (a) => {
        shopAnchorsCount = a.length;
      },
      onAltarAnchors: (a) => {
        altarAnchorsCount = a.length;
      },
      onTowerOreBars: (b) => {
        towerBarsCount = b.length;
      },
    });
    stage.setWorldState(WORLD_PALETTES.crystal, 1.5, 6, 1.2);
    stage.syncPlotMiners(['astral-recruit', 'solar-striker', null, null, null]);
    expect(stage.getPlotChibi(0)?.id).toBe('astral-recruit');
    expect(stage.getPlotChibi(1)?.id).toBe('solar-striker');
    expect(stage.getPlotChibi(2)).toBeNull();

    stage.syncPlotUnitStats(0, 250, 12, 1.4, 0.2, 2.5);
    stage.syncPlotEnchant(0, 'blazing');
    stage.setOverclockActive(true, 2);

    stage.setMode('shop');
    expect(stage.getMode()).toBe('shop');
    expect(shopAnchorsCount).toBe(8);

    stage.setMode('altar');
    expect(stage.getMode()).toBe('altar');
    expect(altarAnchorsCount).toBeGreaterThanOrEqual(10);

    stage.setMode('fusion');
    stage.syncFusionRecipe(FUSION_RECIPES[0], [true, false], [true], false);
    expect(stage.isFusionAnimating()).toBe(false);

    stage.setMode('tower');
    stage.syncTowerWave({
      floor: 1,
      wave: 1,
      isBossWave: false,
      waveOres: [
        {
          index: 0,
          oreId: 'stone',
          name: 'Stone',
          color: '#94a3b8',
          secondaryColor: '#475569',
          rarity: 'common',
          hp: 1000,
          maxHp: 1000,
          alive: true,
          variantKey: 'common',
        },
      ],
      anomalyColorHex: '#38bdf8',
      equippedMinerCount: 2,
      paused: false,
    });
    stage.setMode('tower');
    expect(towerBarsCount).toBe(1);

    stage.setMode('omega');
    stage.setOmegaBossConfig('crimson-ronin');
    stage.setOmegaBattleActive(true);
    stage.triggerOmegaTierShockwave(2);

    stage.setMode('rift');
    stage.setRiftBossConfig('void-asura', true);
    stage.setRiftBattleActive(true);
    stage.triggerRiftTierShockwave(1);

    stage.setMode('mine');
    stage.setRiftGateStatus(false, 'RIFT IN 10:00');
    stage.setRiftGateStatus(true, 'RIFT OPEN 14:59');
    expect(stage.getPedestalAtClientPos(225, 232)).toBe(0);
    expect(stage.getPedestalAtClientPos(515, 320)).toBe(4);
    stage.destroy();
  });

  it('maps every Chibi rarity tier to its animated 4x2 attack sprite sheet', () => {
    for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary', 'rainbow', 'mythic'] as const) {
      expect(resolveAttackVfxTier(r)).toBe('basic');
    }
    for (const r of ['exotic', 'secret', 'limited'] as const) {
      expect(resolveAttackVfxTier(r)).toBe('arcane');
    }
    expect(resolveAttackVfxTier('fusion')).toBe('fusion');
    expect(resolveAttackVfxTier('twin')).toBe('twin');
    expect(resolveAttackVfxTier('novel')).toBe('novel');
    expect(resolveAttackVfxTier('anomaly')).toBe('anomaly');
    expect(resolveAttackVfxTier('omega')).toBe('omega');
    expect(Object.keys(ATTACK_TIER_VFX_SPECS)).toHaveLength(7);
    expect(ATTACK_TIER_VFX_SPECS.basic.laserIndex).toBe(0);
    expect(ATTACK_TIER_VFX_SPECS.arcane.laserIndex).toBe(1);
    expect(ATTACK_TIER_VFX_SPECS.fusion.laserIndex).toBe(2);
    expect(ATTACK_TIER_VFX_SPECS.twin.laserIndex).toBe(3);
    expect(ATTACK_TIER_VFX_SPECS.omega.laserIndex).toBe(4);
    expect(ATTACK_TIER_VFX_SPECS.anomaly.laserIndex).toBe(5);
    expect(ATTACK_TIER_VFX_SPECS.novel.laserIndex).toBe(6);
  });

  it('exercises ShopAltarStage2D spin, FusionStage2D, TowerArena2D, BossArena2D, and SkillVfx2D', () => {
    const vfx = new SkillVfx2D();
    vfx.spawnSlash(0, 0, 100, 100, '#38bdf8', true);
    vfx.spawnSparks(50, 50, '#fde047', 6);
    vfx.update(0.1);
    expect(vfx.root.children.length).toBe(1);
    vfx.clear();
    vfx.destroy();

    const intervals = [0, 1, 2, 3, 4].map((slot) => computeStaggeredAttackInterval(slot, 1, () => 0.5));
    expect(intervals).toEqual([0.5, 0.5, 0.5, 0.5, 0.5]);
    const delays = [0, 1, 2, 3, 4].map((slot) => computeInitialAttackDelay(slot, () => 0));
    expect(delays).toEqual([0.05, 0.15, 0.25, 0.35, 0.45]);

    const shopAltar = new ShopAltarStage2D();
    const shopAnchors = shopAltar.getShopAnchors((x, y) => ({ x, y }));
    expect(shopAnchors).toHaveLength(8);
    const byId = Object.fromEntries(shopAnchors.map((a) => [a.id, a]));
    expect(byId['omega-left'].y).toBeLessThan(byId['sell'].y);
    expect(byId['sell'].y).toBeLessThan(byId['pickaxe'].y);
    expect(byId['pickaxe'].x).toBeLessThan(byId['sell'].x);
    expect(byId['sell'].x).toBeLessThan(byId['altar'].x);
    expect(byId['altar'].x).toBeLessThan(byId['gems'].x);
    expect(byId['gems'].x).toBeLessThan(byId['forge'].x);

    let spun = false;
    shopAltar.triggerSpin('blazing', () => {
      spun = true;
    });
    expect(shopAltar.isSpinning()).toBe(true);
    for (let i = 0; i < 25; i++) shopAltar.update(0.1, i * 0.1, 'altar');
    expect(shopAltar.isSpinning()).toBe(false);
    expect(spun).toBe(true);
    shopAltar.destroy();

    const fusion = new FusionStage2D();
    let fused = false;
    fusion.triggerFusionAnimation(FUSION_RECIPES[0], () => {
      fused = true;
    });
    expect(fusion.isAnimating()).toBe(true);
    for (let i = 0; i < 25; i++) fusion.update(0.1, i * 0.1);
    expect(fusion.isAnimating()).toBe(false);
    expect(fused).toBe(true);
    fusion.destroy();

    const tower = new TowerArena2D({}, (x, y) => ({ x, y }));
    tower.setFloorVisual(true, '#a855f7', 2, 10, false);
    tower.setBossShieldActive(true);
    tower.update(0.5, 0.5);
    expect(tower.getOreBars()).toEqual([]);
    tower.destroy();

    const omega = new BossArena2D('omega', {
      worldToScreen: (x, y) => ({ x, y }),
      onFighterStrike: () => ({ dmg: 50, isCrit: false }),
      onDamagePopup: () => {},
    });
    omega.setOmegaBossId('crimson-ronin');
    omega.setBattleActive(true);
    omega.update(0.016, 0.5);
    omega.destroy();
  });

  it('preserves pure PitDomain & WorldPalettes math after extraction', () => {
    expect(STAGE_PEDESTAL_COUNT).toBe(5);
    expect(Object.keys(WORLD_PALETTES).length).toBeGreaterThanOrEqual(12);
    expect(rollOreVariant(() => 0.1).key).toBe('common');
    expect(rollOreVariant(() => 0.95).key).toBe('geode');

    expect(computeMeteorDynamicHp(100)).toBe(Math.round(4500 * 0.75));

    const node = { hp: 100, alive: true };
    const hit1 = applyNodeDamagePure(node, 150, true, 0);
    expect(hit1?.broken).toBe(false);
    expect(node.hp).toBeGreaterThanOrEqual(1);

    const hit2 = applyNodeDamagePure(node, 500, false);
    expect(hit2?.broken).toBe(true);
    expect(node.alive).toBe(false);

    const cd = rollNextPitEventCooldownSec(() => 0.5);
    expect(cd).toBeGreaterThanOrEqual(PIT_EVENT_COOLDOWN_MIN_SEC);
    expect(cd).toBeLessThanOrEqual(PIT_EVENT_COOLDOWN_MAX_SEC);
    expect(PIT_EVENT_DEFS[rollPitEventKind(() => 0.1)]).toBeDefined();
    expect(computePitEventBonusGems(0, 'crystal_surge')).toBeGreaterThan(0);
    expect(CHIBI_CATALOG.length).toBeGreaterThan(20);
  });

  it('resolves PixiAppHost and MineStage2D readiness gates cleanly in headless mode', async () => {
    const mount = createFakeMountEl();
    const stage = new MineStage2D(mount);
    const phases: Array<{ p: number; label: string }> = [];
    await stage.waitUntilReady((p, label) => {
      phases.push({ p, label });
    });
    expect(phases.length).toBeGreaterThanOrEqual(4);
    expect(phases[0].p).toBeGreaterThan(0);
    expect(phases.at(-1)?.p).toBe(1);

    for (const mode of ['shop', 'altar', 'fusion', 'tower', 'omega', 'rift'] as const) {
      stage.setMode(mode);
      const modePhases: number[] = [];
      await stage.waitUntilModeReady(mode, (p) => modePhases.push(p));
      expect(modePhases.at(-1)).toBe(1);
    }
    stage.destroy();
  });

  it('caps concurrent Plaza Chibi bubbles and provides speaker tint & fade opacity', () => {
    const plaza = new ShopAltarStage2D();
    plaza.syncPlazaMiners([
      CHIBI_CATALOG[0].id,
      CHIBI_CATALOG[1].id,
      CHIBI_CATALOG[2].id,
      CHIBI_CATALOG[3].id,
    ]);
    for (let i = 0; i < 60; i++) {
      plaza.update(0.1, i * 0.1, 'shop');
      const bubbles = plaza.getShopBubbleAnchors((x, y) => ({ x, y }));
      expect(bubbles.length).toBeLessThanOrEqual(2);
      for (const b of bubbles) {
        expect(b.speakerName).toBeTruthy();
        expect(b.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(b.opacity).toBeGreaterThanOrEqual(0);
        expect(b.opacity).toBeLessThanOrEqual(1);
      }
    }
    plaza.destroy();
  });

  it('resolves priority Pit target (Meteor > preferred alive > Pit Event > highest HP) and MineStage2D setTacticalState', () => {
    const nodes = [
      { id: 0, alive: true, hp: 100, pitEventKind: null },
      { id: 1, alive: false, hp: 0, pitEventKind: null },
      { id: 2, alive: true, hp: 300, pitEventKind: 'golden_vein' as const },
      { id: 3, alive: true, hp: 600, pitEventKind: null },
    ];
    expect(resolvePriorityOreNodeId(nodes, true, 0)).toBe(999);
    expect(resolvePriorityOreNodeId(nodes, false, 0)).toBe(0);
    // Dead preferred falls back to Pit Event node before highest HP
    expect(resolvePriorityOreNodeId(nodes, false, 1)).toBe(2);
    // No preferred and no Pit Event falls back to highest HP
    const plainNodes = nodes.map((n) => ({ ...n, pitEventKind: null }));
    expect(resolvePriorityOreNodeId(plainNodes, false, null)).toBe(3);

    const pit = new OrePit2D(DEFAULT_WORLD_PALETTE);
    pit.setTacticalFocusState(true, 0);
    const hit = pit.hitNearestOrRandomNode(50, { preferredNodeIndex: 4 });
    expect(hit).not.toBeNull();
    expect(pit.getActiveFocusNodeId()).toBe(0);
    pit.destroy();

    const stage = new MineStage2D(createFakeMountEl());
    stage.setTacticalState({
      focusActive: true,
      burstActive: true,
      focusedNodeId: 2,
      focusMineDmgMult: 1.85,
      burstCritChanceBonus: 0.25,
      burstCritDmgBonus: 1.2,
    });
    stage.setAscensionPerks?.({ overkillSplash: true, dualPitEvent: true });
    stage.destroy();
  });

  it('supports Dual Pit Event spawning on 2 distinct nodes and single-hop Overkill Splash in OrePit2D', () => {
    const pit = new OrePit2D(DEFAULT_WORLD_PALETTE);
    const n1 = pit.activatePitEvent('golden_vein', false);
    const n2 = pit.activatePitEvent('crystal_surge', true);
    expect(n1).not.toBeNull();
    expect(n2).not.toBeNull();
    expect(n1!.id).not.toBe(n2!.id);
    const eventNodes = pit.getAliveNodes().filter((n) => Boolean(n.pitEventKind));
    expect(eventNodes.length).toBe(2);

    // Overkill splash deals excess damage once to a different alive node
    const target = pit.getNodeById(0)!;
    const hit = pit.applyHitToNode(target.id, target.hp + 5000);
    expect(hit?.broken).toBe(true);
    expect(hit?.excessDmg).toBe(5000);
    pit.destroy();
  });

  it('uses pooled Sprites in WeatherFx2D and avoids redundant reticle Graphics.clear() in OrePit2D', () => {
    const fx = new WeatherFx2D();
    expect(fx.root.children.length).toBe(64);
    fx.setWeather('light_rain');
    fx.setQualityScale(1);
    fx.update(0.016);
    expect(fx.root.children.every((c) => c.visible)).toBe(true);
    fx.setQualityScale(0);
    fx.update(0.016);
    expect(fx.root.children.every((c) => !c.visible)).toBe(true);
    fx.destroy();

    const pit = new OrePit2D(DEFAULT_WORLD_PALETTE);
    const reticle = (pit as unknown as { focusReticleGfx: { clear: () => void; visible: boolean } }).focusReticleGfx;
    const origClear = reticle.clear.bind(reticle);
    let clearCalls = 0;
    reticle.clear = () => {
      clearCalls++;
      return origClear();
    };
    pit.update(0.016, 1.0);
    pit.update(0.016, 1.016);
    pit.update(0.016, 1.032);
    expect(clearCalls).toBe(0);
    expect(reticle.visible).toBe(false);

    pit.activatePitEvent('golden_vein');
    pit.update(0.016, 1.05);
    pit.update(0.016, 1.066);
    expect(clearCalls).toBe(1);
    expect(reticle.visible).toBe(true);
    pit.destroy();
  });

  it('emits 2D pit anchors and focuses tutorial center ore without drawing pulsing canvas rings', () => {
    const pitAnchors: { x: number; y: number; visible: boolean }[] = [];
    const stage = new MineStage2D(createFakeMountEl(), {
      onPitAnchor: (a) => pitAnchors.push(a),
    });

    stage.setTutorialPitZoom(true);
    expect(pitAnchors.length).toBeGreaterThan(0);
    const lastPit = pitAnchors[pitAnchors.length - 1];
    expect(lastPit.visible).toBe(true);
    expect(lastPit.x).toBeGreaterThan(640);

    // Tutorial pit highlight must focus center ore (node 2) silently without drawing focusReticleGfx rings
    const pit = (stage as unknown as { pit: OrePit2D }).pit;
    pit.update(0.016, 1.0);
    const reticle = (pit as unknown as { focusReticleGfx: { visible: boolean } }).focusReticleGfx;
    expect(reticle.visible).toBe(false);

    const node0Before = pit.getNodeById(0)!.hp;
    const node2Before = pit.getNodeById(2)!.hp;
    pit.hitNearestOrRandomNode(5, { preferredNodeIndex: 0 });
    expect(pit.getNodeById(0)!.hp).toBe(node0Before);
    expect(pit.getNodeById(2)!.hp).toBe(node2Before - 5);

    stage.setTutorialFocusTarget('plot0');
    stage.setTutorialChestZoom(true);

    stage.setMode('shop');
    stage.setTutorialSellShopZoom(true);
    const sellAnchor = pitAnchors[pitAnchors.length - 1];
    expect(sellAnchor.visible).toBe(false);

    stage.setTutorialFocusTarget('none');
    stage.destroy();
  });
});
