import './styles/global.css';
import './styles/hud.css';
import { audio } from './audio/AudioManager';
import { gameSettings, type GameSettingsData } from './game/GameSettings';
import { GameState } from './game/GameState';
import { OVERCLOCK_CHIBI_METEOR_CHARGE } from './game/OverclockDomain';
import { WORLDS } from './game/GameData';
import {
  PIT_EVENT_DEFS,
  computePitEventBonusGems,
  rollNextPitEventCooldownSec,
  rollPitEventKind,
  type PitEventKind,
} from './game/PitEventsDomain';
import { getWeatherById, type WeatherId } from './game/WeatherData';
import { CHIBI_CATALOG, getChibiById } from './game/ChibiCatalog';
import { computeMeteorDynamicHp } from './game/PitDomain';
import type { IMineStage, MineSceneCallbacks, SceneMode } from './game/StageContract';
import { STAGE_PEDESTAL_COUNT, WORLD_PALETTES } from './game/WorldPalettes';
import { MineStage2D } from './game2d/MineStage2D';
import {
  cgBindAdLifecycle,
  cgBindAudioMuteListener,
  cgGameplayStart,
  cgGameplayStop,
  cgInit,
  cgLoadingStart,
  cgLoadingStop,
  isAdPlaying,
} from './sdk/crazygames';
import { GameHud } from './ui/GameHud';
import {
  getModeLoadingLabels,
  LoadingScreenController,
  waitForAnimationFrames,
  waitForDocumentFonts,
  waitForRenderedHudImages,
} from './ui/LoadingScreenUi';

async function bootstrap(): Promise<void> {
  const loadingScreen = new LoadingScreenController();
  loadingScreen.setProgress(0.08, 'Initializing game services...');
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  await cgInit();
  cgBindAudioMuteListener((muted) => audio.setPortalMuted(muted));
  cgLoadingStart();
  loadingScreen.setProgress(0.16, 'Constructing 2D mine & HUD...');

  const stageRoot = document.getElementById('stageRoot');
  const hudRoot = document.getElementById('hudRoot');
  if (!stageRoot || !hudRoot) {
    cgLoadingStop();
    await loadingScreen.completeAndDismiss();
    return;
  }

  const gameState = new GameState();
  let hud: GameHud | null = null;
  let activePitEvent: { kind: PitEventKind; expiresAt: number } | null = null;
  let nextPitEventAt = Date.now() + rollNextPitEventCooldownSec() * 1000;

  const stageCallbacks: MineSceneCallbacks = {
    onOreBroken: (variantKey, meteorWeatherId, pitEventKind, _screenPos) => {
      if (meteorWeatherId) {
        const wasActive = gameState.isOverclockActive();
        const reward = gameState.onMeteorBroken(meteorWeatherId);
        audio.playOreBreak('geode');
        audio.playCrystalChord('meteor');
        audio.playSfx('rare-fanfare', { volume: 0.55 });
        const chibiName = reward.chibiId ? (getChibiById(reward.chibiId)?.name ?? reward.chibiId) : null;
        const extras = [
          `+${reward.weatherOreQty} ${reward.weatherOre.name}`,
          `+${reward.gemsAwarded} Gems`,
          reward.diceAwarded > 0 ? `+${reward.diceAwarded} Enchant Dice` : null,
          chibiName ? `+1 ${chibiName}` : null,
          wasActive ? '⚡ +5s FEVER CHAIN!' : null,
        ].filter(Boolean);
        hud?.pushToast(`☄️ ${reward.weatherOre.meteorName} shattered! ${extras.join(' • ')}`);
        hud?.notifyTutorialOreBroken();
        return;
      }
      if (pitEventKind === 'golden_vein') {
        const focusBonusMult = gameState.getTacticalCombatModifiers('mine').pitEventPayoutMult;
        const drops = Math.ceil(PIT_EVENT_DEFS.golden_vein.oreDropMult * focusBonusMult);
        for (let i = 0; i < drops; i++) {
          gameState.onOreBroken(variantKey);
        }
        const ocExt = gameState.onPitEventBroken();
        activePitEvent = null;
        nextPitEventAt = Date.now() + rollNextPitEventCooldownSec() * 1000;
        audio.playOreBreak('geode');
        audio.playSfx('rare-fanfare', { volume: 0.5 });
        const focusTag = focusBonusMult > 1 ? ' (+25% FOCUS!)' : '';
        const feverTag = ocExt.extended ? ` • ⚡ +${Math.round(ocExt.addedSec)}s FEVER!` : '';
        hud?.pushToast(`★ GOLDEN VEIN shattered! ${drops}× Ore Drops${focusTag}${feverTag}`);
        hud?.notifyTutorialOreBroken();
        return;
      }
      if (pitEventKind === 'crystal_surge') {
        const focusBonusMult = gameState.getTacticalCombatModifiers('mine').pitEventPayoutMult;
        gameState.onOreBroken(variantKey);
        const ocExt = gameState.onPitEventBroken();
        const worldIdx = Math.max(0, WORLDS.findIndex((w) => w.id === gameState.activeWorldId));
        const bonusGems = Math.round(computePitEventBonusGems(worldIdx, 'crystal_surge') * focusBonusMult);
        if (bonusGems > 0) gameState.grantAdGems(bonusGems);
        activePitEvent = null;
        nextPitEventAt = Date.now() + rollNextPitEventCooldownSec() * 1000;
        audio.playOreBreak('geode');
        audio.playSfx('rare-fanfare', { volume: 0.5 });
        const focusTag = focusBonusMult > 1 ? ' (+25% FOCUS!)' : '';
        const feverTag = ocExt.extended ? ` • ⚡ +${Math.round(ocExt.addedSec)}s FEVER!` : '';
        hud?.pushToast(`⚡ CRYSTAL SURGE shattered! +${bonusGems} Gems${focusTag}${feverTag}`);
        hud?.notifyTutorialOreBroken();
        return;
      }
      gameState.onOreBroken(variantKey);
      audio.playOreBreak(variantKey);
      hud?.notifyTutorialOreBroken();
    },
    onOreDamage: (dmg, sx, sy, _isClick, isCrit, _pitEventKind, isMeteor, _isPerfect, beatIndex, isFinisher) => {
      hud?.spawnDamagePopup(dmg, sx, sy, false, isCrit, false);
      const curMode = scene.getMode();
      if (isCrit) gameState.recordCritTap(dmg);
      if (beatIndex !== undefined) {
        audio.playBarrageHitSfx(beatIndex, Boolean(isCrit), Boolean(isFinisher));
      } else if (curMode === 'mine') {
        audio.playOreHit(false);
      }
      if (isMeteor && curMode === 'mine') {
        gameState.chargeOverclock(OVERCLOCK_CHIBI_METEOR_CHARGE);
      }
    },
    onFpsUpdate: (fps) => {
      hud?.updateFps(fps);
    },
    onChestClick: () => {
      if (hud && !hud.canTutorialInteract('chest')) return;
      audio.playSfx('ui-open');
      hud?.openModal('chest');
    },
    onRiftGateClick: () => {
      if (hud?.isTutorialActive()) return;
      audio.playSfx('ui-open');
      hud?.openModal('rift');
    },
    onOreNodeClick: (nodeId, pitEventKind) => {
      if (hud?.isTutorialActive()) return;
      gameState.setFocusedOreNodeId(nodeId);
      if (pitEventKind && gameState.getTacticalCommandSnapshot().focus.ready) {
        hud?.triggerTacticalCommand('focus_target');
        return;
      }
      audio.playSfx('ui-click', { volume: 0.4 });
      hud?.syncTacticalStateToScene();
      hud?.pushToast(
        pitEventKind
          ? `🎯 Locked onto ${PIT_EVENT_DEFS[pitEventKind].title}!`
          : `🎯 Priority ore slot #${nodeId + 1} selected`
      );
    },
    onPedestalClick: (slotIndex) => {
      if (hud && !hud.canTutorialInteract('plot', slotIndex)) return;
      const res = gameState.placeSelectedOnPlot(slotIndex);
      if (res === 'need-select') {
        audio.playSfx('ui-error', { volume: 0.45 });
        hud?.pushToast('Select a Miner in Hotbar (1-9) to place on Plot');
      } else if (res === 'placed') {
        audio.playSfx('place-chibi');
        hud?.pushToast(`Placed on Plot #${slotIndex + 1}`);
      } else if (res === 'limit') {
        audio.playSfx('ui-error');
        hud?.pushToast('All owned copies are already on Plots!');
      } else if (res === 'inspect') {
        audio.playSfx('ui-open');
        hud?.openPlotInspector(slotIndex);
      }
    },
    onPlotAnchors: (anchors) => {
      hud?.updatePlotAnchors(anchors);
    },
    onChestAnchor: (anchor) => {
      hud?.updateChestAnchor(anchor);
    },
    onPitAnchor: (anchor) => {
      hud?.updatePitAnchor(anchor);
    },
    onOreBars: (bars) => {
      hud?.updateOreBars(bars);
    },
    onShopStationClick: (station) => {
      if (hud && !hud.canTutorialInteract('shop-station', station)) return;
      audio.playSfx('ui-open');
      hud?.openShopStation(station);
    },
    onShopAnchors: (anchors) => {
      hud?.updateShopAnchors(anchors);
    },
    onShopChibiBubbles: (bubbles) => {
      hud?.updateShopChibiBubbles(bubbles);
    },
    onAltarAnchors: (anchors) => {
      hud?.updateAltarAnchors(anchors);
    },
    onFusionAnchors: (anchors) => {
      hud?.updateFusionAnchors(anchors);
    },
    onTowerFighterStrike: (slotIndex, targetOreIndex, attackInterval, beatIndex, isFinisher) =>
      hud?.handleTowerFighterStrike(slotIndex, targetOreIndex, attackInterval, beatIndex, isFinisher),
    onTowerOreBars: (bars) => {
      hud?.updateTowerOreBars(bars);
    },
    onOmegaFighterStrike: (slotIndex, attackInterval, isUltimate, beatIndex, isFinisher) =>
      hud?.handleOmegaFighterStrike(slotIndex, attackInterval, isUltimate, beatIndex, isFinisher),
    onRiftFighterStrike: (slotIndex, attackInterval, isUltimate, beatIndex, isFinisher) =>
      hud?.handleRiftFighterStrike(slotIndex, attackInterval, isUltimate, beatIndex, isFinisher),
  };
  const scene: IMineStage = new MineStage2D(stageRoot, stageCallbacks);
  scene.setWeather(gameState.weatherId);

  let bootCompleted = false;
  let loadedWorldId = gameState.activeWorldId;
  let currentSceneMode: SceneMode = 'mine';
  let transitionToken = 0;

  const beginStageTransition = (
    mode: SceneMode,
    overrideLabels?: { phase: string; tip: string }
  ): void => {
    const myToken = ++transitionToken;
    const labels = overrideLabels ?? getModeLoadingLabels(mode);
    scene.setTransitionPaused?.(true);
    hud?.setTransitionPaused(true);
    loadingScreen.reopen(labels.phase, labels.tip);

    void (async () => {
      // Wait 1 microtask so GameHud.setSceneMode finishes syncTowerSceneVisual() & hud.render()
      await Promise.resolve();
      if (transitionToken !== myToken) return;

      await Promise.all([
        scene.waitUntilModeReady
          ? scene.waitUntilModeReady(mode, (progress01, phase) => {
              if (transitionToken === myToken) {
                loadingScreen.setProgress(0.18 + progress01 * 0.72, phase);
              }
            })
          : Promise.resolve(),
        waitForRenderedHudImages(hudRoot, 4500),
      ]);
      if (transitionToken !== myToken) return;

      loadingScreen.setProgress(0.95, 'Finalizing rendered frame...');
      hud?.updateViewportScale();
      await waitForAnimationFrames(2, 1000);
      if (transitionToken !== myToken) return;

      scene.setTransitionPaused?.(false);
      hud?.setTransitionPaused(false);
      await loadingScreen.completeAndDismiss('Ready!');
    })();
  };

  const syncWorldToScene = (): void => {
    const nextWorldId = gameState.activeWorldId;
    const worldChanged = bootCompleted && nextWorldId !== loadedWorldId;
    loadedWorldId = nextWorldId;
    scene.setAscensionPerks?.({
      overkillSplash: gameState.hasAscensionUpgrade('overkill_splash'),
      dualPitEvent: gameState.hasAscensionUpgrade('dual_pit_event'),
    });
    scene.setWorldState(
      WORLD_PALETTES[nextWorldId],
      gameState.getOreHpScale(),
      gameState.getActiveOreNodeCount(),
      gameState.getRespawnSpeedMult()
    );
    if (worldChanged && scene.getMode() === 'mine') {
      const worldName = WORLDS.find((w) => w.id === nextWorldId)?.name ?? nextWorldId;
      beginStageTransition('mine', {
        phase: `Traveling to ${worldName}...`,
        tip: 'Loading world backdrop, ores & diorama stage...',
      });
    }
  };

  const spawnMeteorIfAllowed = (weatherId: WeatherId, toastText?: string): void => {
    if (!gameState.autoMeteor || hud?.isTutorialActive()) return;
    const minBossHp = computeMeteorDynamicHp(gameState.getTotalPlotDps());
    scene.spawnWeatherMeteor(weatherId, gameState.getOreHpScale(), minBossHp);
    if (toastText) hud?.pushToast(toastText);
  };

  const syncPlotStatsToScene = (): void => {
    for (let i = 0; i < STAGE_PEDESTAL_COUNT; i++) {
      const unit = gameState.getPlotUnit(i);
      const st = gameState.getPlotUnitStats(i);
      scene.syncPlotEnchant(i, unit?.enchantId ?? null);
      if (st) {
        scene.syncPlotUnitStats(i, st.dmg, st.speed, st.miningMult, st.critChance, st.critMult);
      }
    }
  };

  hud = new GameHud(
    hudRoot,
    gameState,
    (ids) => {
      scene.syncPlotMiners(ids);
      syncWorldToScene();
      syncPlotStatsToScene();
    },
    (slot) => {
      scene.focusPlot(slot);
    },
    (mode) => {
      const prevMode = currentSceneMode;
      currentSceneMode = mode;
      scene.setMode(mode);
      if (bootCompleted && (mode !== prevMode || mode === 'omega' || mode === 'rift' || mode === 'tower')) {
        beginStageTransition(mode);
      }
    },
    (enchantId, onComplete) => {
      scene.triggerEnchantSpin(enchantId, onComplete);
    },
    (opts) => {
      scene.syncTowerWave(opts);
    },
    {
      raycastPlotAt: (x, y) => scene.getPedestalAtClientPos(x, y),
      highlightPlot: (slot) => scene.setDragHoveredPedestal(slot),
      pulsePlot: (slot) => scene.pulsePedestal(slot),
    },
    (weatherId) => {
      scene.setWeather(weatherId);
      const wDef = getWeatherById(weatherId);
      spawnMeteorIfAllowed(weatherId, `☄️ ${wDef.name} Meteor crashed into the pit!`);
      if (weatherId === 'celestial') {
        audio.playSfx('rare-fanfare', { volume: 0.65 });
      }
    },
    (zoomed) => {
      scene.setTutorialPitZoom(zoomed);
    },
    (zoomed) => {
      scene.setTutorialChestZoom(zoomed);
    },
    (zoomed) => {
      scene.setTutorialSellShopZoom(zoomed);
    },
    (enabled) => {
      if (enabled) {
        if (!scene.hasAliveMeteor()) {
          spawnMeteorIfAllowed(gameState.weatherId);
        }
        hud?.pushToast('Auto Meteor: ON');
      } else {
        scene.clearWeatherMeteor();
        hud?.pushToast('Auto Meteor: OFF');
      }
    },
    () => {
      if (!scene.hasAliveMeteor()) {
        spawnMeteorIfAllowed(gameState.weatherId);
      }
    },
    (overclockActive, overclockTier) => {
      scene.setOverclockActive(overclockActive, overclockTier);
      syncWorldToScene();
      syncPlotStatsToScene();
    },
    {
      syncFusionRecipe: (recipe, readyFlags, oreReadyFlags, canFuse, ingredientLabels) =>
        scene.syncFusionRecipe(recipe, readyFlags, oreReadyFlags, canFuse, ingredientLabels),
      triggerFusionAnimation: (recipe, onComplete) => scene.triggerFusionAnimation(recipe, onComplete),
      setFusionRevealHold: (active) => scene.setFusionRevealHold(active),
    },
    {
      setBossConfig: (bossId) => scene.setOmegaBossConfig(bossId),
      setBattleActive: (active) => scene.setOmegaBattleActive(active),
      triggerBossHit: (color, isCrit) => scene.triggerOmegaBossHit(color, isCrit),
      triggerTierShockwave: (tier) => scene.triggerOmegaTierShockwave(tier),
    },
    {
      setBossConfig: (bossId, surgeActive) => scene.setRiftBossConfig(bossId, surgeActive),
      setBattleActive: (active) => scene.setRiftBattleActive(active),
      triggerBossHit: (color, isCrit) => scene.triggerRiftBossHit(color, isCrit),
      triggerTierShockwave: (tier) => scene.triggerRiftTierShockwave(tier),
    },
    {},
    (tactical) => {
      scene.setTacticalState?.(tactical);
    },
    (target) => {
      scene.setTutorialFocusTarget?.(target);
    }
  );
  hud.setOnModalVisibilityChange((open) => scene.setModalBackdropThrottled(open));

  const host = window.location.hostname;
  const isPrivateOrLocalHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  const isLocalDev = Boolean(
    (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV && isPrivateOrLocalHost
  );
  if (isLocalDev) {
    interface DevDebugWindow extends Window {
      __unlockAllChibis?: () => number;
    }
    const LOCAL_DEV_NEW_CHIBI_IDS: readonly string[] = [
      'crimson-inkweaver',
      'ocular-maw',
      'crimson-adjudicator',
      'gilded-chainking',
      'solaris-queen',
      'verdant-runeborn',
      'pale-spiritcaller',
      'spiral-nightmare',
      'amethyst-dracomech',
      'elysian-seraph',
      'paradox-twins',
      'chrono-crystallis',
      'abyssal-leviathan',
      'void-asura',
      'null-singularity',
      'bramble-cat',
      'cleaver-bunny',
      'maw-devourer',
      'abyss-watcher',
      'spiral-ringmaster',
      'azure-esper',
      'crimson-esper',
      'fate-duelist',
      'horizon-walker',
      'eclipse-monarch',
    ];
    const unlockAllLocalChibis = (): number => {
      const added = gameState.unlockChibisByIds(CHIBI_CATALOG.map((c) => c.id));
      hud?.pushToast(`Unlocked all ${CHIBI_CATALOG.length} Chibis!`);
      return added;
    };
    (window as DevDebugWindow).__unlockAllChibis = unlockAllLocalChibis;
    if (window.location.search.includes('unlock=1')) {
      unlockAllLocalChibis();
    } else {
      const missingNew = LOCAL_DEV_NEW_CHIBI_IDS.filter(
        (id) => (gameState.miners[id] || 0) < 1 || !gameState.discovered.has(id)
      );
      if (missingNew.length > 0) {
        const added = gameState.unlockChibisByIds(missingNew);
        if (added > 0) hud?.pushToast(`Unlocked ${added} new Chibi(s)!`);
      }
    }
  }

  const applySettings = (s: GameSettingsData): void => {
    audio.setBgmVolumeScale(s.bgmVolume);
    audio.setSfxVolumeScale(s.sfxVolume);
    scene.setGraphicsQuality(s.graphicsQuality);
    scene.setFpsCap(s.fpsCap);
    document.body.classList.toggle('mam-quality-low', s.graphicsQuality === 'low');
  };
  applySettings(gameSettings.get());
  gameSettings.subscribe(applySettings);

  cgBindAdLifecycle({
    setPaused: (paused) => {
      scene.setAdPaused(paused);
      hud?.setAdPaused(paused);
    },
    setAudioMuted: (muted) => audio.setAdMuted(muted),
  });

  if (!hud.isTutorialActive() && gameState.autoMeteor) {
    spawnMeteorIfAllowed(gameState.weatherId);
  }
  const syncRiftGateVisual = (nowMs: number): void => {
    const snap = gameState.getRiftWindowSnapshot(nowMs);
    const sec = snap.isOpen ? snap.remainingSec : snap.nextOpenSec;
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    scene.setRiftGateStatus(snap.isOpen, snap.isOpen ? `RIFT OPEN ${mm}:${ss}` : `RIFT IN ${mm}:${ss}`);
  };
  syncRiftGateVisual(Date.now());

  const fontsTask = waitForDocumentFonts(2500);
  const stageTask = scene.waitUntilReady
    ? scene.waitUntilReady((progress01, phase) => {
        loadingScreen.setProgress(0.22 + progress01 * 0.66, phase);
      })
    : Promise.resolve();
  const hudImagesTask = waitForRenderedHudImages(hudRoot, 4500);

  await Promise.all([fontsTask, stageTask, hudImagesTask]);
  loadingScreen.setProgress(0.95, 'Finalizing rendered scene...');
  hud.updateViewportScale();
  await waitForAnimationFrames(2, 1000);

  audio.setSceneMode('mine');
  cgLoadingStop();
  await loadingScreen.completeAndDismiss('Mine Ready!');
  bootCompleted = true;

  if (!hud.isTutorialActive()) {
    const offlineSummary = gameState.evaluateOfflineEarnings(Date.now());
    if (offlineSummary) {
      hud.openModal('offline');
    }
  }
  nextPitEventAt = Date.now() + rollNextPitEventCooldownSec() * 1000;

  window.setInterval(() => {
    const now = Date.now();
    syncRiftGateVisual(now);
    if (isAdPlaying() || hud?.isTutorialActive()) return;
    gameState.tryAutoUpgradePlots();
    if (activePitEvent) {
      if (now >= activePitEvent.expiresAt) {
        scene.clearPitEvent();
        activePitEvent = null;
        nextPitEventAt = now + rollNextPitEventCooldownSec() * 1000;
      } else if (gameState.hasAscensionUpgrade('dual_pit_event')) {
        const secondKind: PitEventKind = activePitEvent.kind === 'golden_vein' ? 'crystal_surge' : 'golden_vein';
        if (scene.spawnPitEvent(secondKind, true)) {
          const def = PIT_EVENT_DEFS[secondKind];
          hud?.pushToast(`${def.badgeText} DUAL EVENT! ${def.subtitle}`);
        }
      }
      return;
    }
    if (now >= nextPitEventAt && scene.getMode() === 'mine') {
      const kind = rollPitEventKind();
      if (scene.spawnPitEvent(kind)) {
        const def = PIT_EVENT_DEFS[kind];
        activePitEvent = { kind, expiresAt: now + def.durationSec * 1000 };
        hud?.pushToast(`${def.badgeText} appeared! ${def.subtitle}`);
      } else {
        nextPitEventAt = now + 15_000;
      }
    }
  }, 1000);

  if (document.hidden) {
    scene.setPageHidden(true);
  } else {
    cgGameplayStart();
  }

  document.addEventListener('visibilitychange', () => {
    scene.setPageHidden(document.hidden);
    if (document.hidden) {
      gameState.touchSaveTimestamp();
      cgGameplayStop();
    } else if (!isAdPlaying()) {
      cgGameplayStart();
    }
  });
  window.addEventListener('beforeunload', () => gameState.touchSaveTimestamp());
  window.addEventListener('blur', () => cgGameplayStop());
  window.addEventListener('focus', () => {
    if (!document.hidden && !isAdPlaying()) cgGameplayStart();
  });
}

void bootstrap();
