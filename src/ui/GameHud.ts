import { audio } from '../audio/AudioManager';
import { cgTryMidgameAd } from '../sdk/crazygames';
import {
  AltarPedestalAnchor,
  FusionIngredientAnchor,
  OreHpScreen,
  PlotAnchorScreen,
  SceneMode,
  ShopChibiBubbleAnchor,
  ShopStationAnchor,
  ShopStationId,
  TacticalStageState,
  TowerOreBarScreen,
  TutorialFocusTarget,
} from '../game/StageContract';
import {
  BURST_SYNC_CRIT_CHANCE_BONUS,
  BURST_SYNC_CRIT_DMG_BONUS,
  FOCUS_MINE_DMG_MULT,
  type TacticalCommandId,
} from '../game/TacticalCommandDomain';
import { getWorldById, getWorldIndex } from '../game/GameData';
import { GameState } from '../game/GameState';
import type { OverclockTier } from '../game/OverclockDomain';
import { WeatherId } from '../game/WeatherData';
import { TowerWaveOreState } from '../game/TowerData';
import { AchievementsModalUi } from './AchievementsModalUi';
import { AscensionModalUi, renderCommanderHudCardHtml, renderSynergyHudPillHtml } from './AscensionModalUi';
import { AltarShopHudUi } from './AltarShopHudUi';
import { BountiesModalUi } from './BountiesModalUi';
import { ChestModalUi } from './ChestModalUi';
import { DailyLoginModalUi } from './DailyLoginModalUi';
import { IndexModalUi } from './IndexModalUi';
import { InventoryModalUi } from './InventoryModalUi';
import { ForgeModalUi } from './ForgeModalUi';
import { FusionHudUi } from './FusionHudUi';
import { HotbarHudUi } from './HotbarHudUi';
import {
  applyHudViewportScale,
  renderAudioControlsHtml,
  renderCurrencyRailHtml,
  renderFeverScreenFxHtml,
  renderMineChromeHtml,
  renderMineQuickButtonsHtml,
  shouldShowTwinTrialHudButton,
  syncFeverScreenFxDom,
  updateFpsBadgeDom,
} from './HudChromeRenderer';
import { HudTowerBridge, type TowerSceneOps } from './HudTowerBridge';
import { HudOmegaBridge, type OmegaSceneOps } from './HudOmegaBridge';
import {
  bindHudRootEvents,
  renderActiveModalHtml,
  updateHudCurrencyAndBadges,
} from './HudActionRouter';
import { renderTacticalCommandBarHtml, updateTacticalCommandBarDom } from './TacticalCommandHudUi';
import {
  captureRootScrolls,
  ModalKind,
  PlotDropOps,
  refreshPotionTimersInDom,
  renderToastBannerHtml,
  restoreRootScrolls,
  TW_TOAST_STACK,
  TW_TOAST_STACK_ARENA,
} from './HudShared';
import { OfflineModalUi } from './OfflineModalUi';
import { OmegaArenaHudUi } from './OmegaArenaHudUi';
import { OmegaBossModalUi } from './OmegaBossModalUi';
import { PlotInspectUi } from './PlotInspectUi';
import { SettingsModalUi } from './SettingsModalUi';
import { ShopModalsUi } from './ShopModalsUi';
import { TowerUi } from './TowerUi';
import { TutorialUi } from './TutorialUi';
import { TwinTrialModalUi } from './TwinTrialModalUi';
import { RiftModalUi } from './RiftModalUi';
import { RiftArenaHudUi } from './RiftArenaHudUi';
import { HudRiftBridge, type RiftSceneOps } from './HudRiftBridge';
import { UpgradesWorldsUi } from './UpgradesWorldsUi';
import { WeatherDpsHudUi } from './WeatherDpsHudUi';
import { WorldOverlayHudUi } from './WorldOverlayHudUi';
import {
  createHudSubModules,
  type HudFusionOps,
  mountHudRuntimeListeners,
} from './HudWiring';

/** Returns true when at least one Sell Shop item card is currently selected after a Select All click. */
export function shouldAdvanceTutorialOnSellSelectAll(root: ParentNode): boolean {
  return root.querySelectorAll('[data-sell-key].is-selected').length > 0;
}

/** Returns true when keyboard shortcuts should be blocked while the FTUE tutorial is active. */
export function shouldIgnoreHudShortcutDuringTutorial(isTutorialActive: boolean, key: string): boolean {
  if (!isTutorialActive) return false;
  return key === '`' || key === '~' || key === 'Escape' || (key >= '1' && key <= '9');
}

export class GameHud {
  private activeModal: ModalKind = 'none';
  private sceneMode: SceneMode = 'mine';
  private inspectedSlot: number | null = null;
  private adPaused = false;
  private transitionPaused = false;
  private lastRenderViewKey = '';
  private lastNotifiedModalOpen = false;
  private onModalVisibilityChange?: (open: boolean) => void;
  private currentFps = 0;
  private toasts: Array<{ id: number; text: string }> = [];
  private nextToastId = 1;
  private modalOpenedAtMs = 0;

  private readonly shopUi: ShopModalsUi;
  private readonly forgeUi: ForgeModalUi;
  private readonly indexUi: IndexModalUi;
  private readonly inventoryUi: InventoryModalUi;
  private readonly chestUi: ChestModalUi;
  private readonly upgradesUi: UpgradesWorldsUi;
  private readonly plotInspectUi: PlotInspectUi;
  private readonly towerUi: TowerUi;
  private readonly tutorialUi: TutorialUi;
  private readonly weatherDpsUi: WeatherDpsHudUi;
  private readonly hotbarUi: HotbarHudUi;
  private readonly altarShopUi: AltarShopHudUi;
  private readonly fusionUi: FusionHudUi;
  private readonly worldOverlayUi: WorldOverlayHudUi;
  private readonly settingsUi: SettingsModalUi;
  private readonly offlineUi: OfflineModalUi;
  private readonly bountiesUi: BountiesModalUi;
  private readonly achievementsUi: AchievementsModalUi;
  private readonly dailyLoginUi: DailyLoginModalUi;
  private readonly ascensionUi: AscensionModalUi;
  private readonly towerBridge: HudTowerBridge;
  private readonly omegaBridge: HudOmegaBridge;
  private readonly omegaBossUi: OmegaBossModalUi;
  private readonly omegaArenaUi: OmegaArenaHudUi;
  private readonly twinTrialUi: TwinTrialModalUi;
  private readonly riftUi: RiftModalUi;
  private readonly riftArenaUi: RiftArenaHudUi;
  private readonly riftBridge: HudRiftBridge;

  constructor(
    private readonly root: HTMLElement,
    private readonly state: GameState,
    private readonly onSyncPlots: (ids: (string | null)[]) => void,
    private readonly onFocusPlot?: (slotIndex: number | null) => void,
    private readonly onSetSceneMode?: (mode: SceneMode) => void,
    private readonly onTriggerEnchantSpin?: (enchantId: string, onComplete: () => void) => void,
    private readonly onSyncTowerVisual?: (opts: {
      floor: number;
      wave: number;
      isBossWave: boolean;
      waveOres: readonly TowerWaveOreState[];
      anomalyColorHex: string;
      equippedMinerCount: number;
      paused: boolean;
      bossShieldActive?: boolean;
    }) => void,
    private readonly plotDropOps?: PlotDropOps,
    private readonly onWeatherChange?: (weatherId: WeatherId) => void,
    private readonly onSetTutorialPitZoom?: (zoomed: boolean) => void,
    private readonly onSetTutorialChestZoom?: (zoomed: boolean) => void,
    private readonly onSetTutorialSellShopZoom?: (zoomed: boolean) => void,
    private readonly onToggleAutoMeteor?: (enabled: boolean) => void,
    private readonly onTutorialComplete?: () => void,
    private readonly onOverclockChange?: (active: boolean, tier: 0 | OverclockTier) => void,
    private readonly fusionOps?: HudFusionOps,
    omegaOps?: OmegaSceneOps,
    riftOps?: RiftSceneOps,
    towerOps?: TowerSceneOps,
    private readonly onTacticalStateChange?: (state: TacticalStageState) => void,
    private readonly onSetTutorialFocusTarget?: (target: TutorialFocusTarget) => void
  ) {
    const mods = createHudSubModules({
      root: this.root,
      state: this.state,
      getSceneMode: () => this.sceneMode,
      setSceneMode: (mode) => this.setSceneMode(mode),
      getActiveModal: () => this.activeModal,
      setActiveModal: (kind) => {
        this.activeModal = kind;
      },
      openModal: (kind) => this.openModal(kind),
      toggleModal: (kind) => this.toggleModal(kind),
      getInspectedSlot: () => this.inspectedSlot,
      openPlotInspector: (slot) => this.openPlotInspector(slot),
      openShopStation: (station) => this.openShopStation(station),
      pushToast: (msg) => this.pushToast(msg),
      render: () => this.render(),
      renderToastStack: () => this.renderToastStack(),
      renderToasts: () => this.renderToasts(),
      onTriggerEnchantSpin: this.onTriggerEnchantSpin,
      onSyncTowerVisual: this.onSyncTowerVisual,
      plotDropOps: this.plotDropOps,
      onSetTutorialPitZoom: this.onSetTutorialPitZoom,
      onSetTutorialChestZoom: this.onSetTutorialChestZoom,
      onSetTutorialSellShopZoom: this.onSetTutorialSellShopZoom,
      onSetTutorialFocusTarget: this.onSetTutorialFocusTarget,
      onToggleAutoMeteor: this.onToggleAutoMeteor,
      onTutorialComplete: this.onTutorialComplete,
      onSyncPlots: this.onSyncPlots,
      fusionOps: this.fusionOps,
      omegaOps,
      riftOps,
      towerOps,
    });
    this.shopUi = mods.shopUi;
    this.forgeUi = mods.forgeUi;
    this.indexUi = mods.indexUi;
    this.inventoryUi = mods.inventoryUi;
    this.chestUi = mods.chestUi;
    this.upgradesUi = mods.upgradesUi;
    this.plotInspectUi = mods.plotInspectUi;
    this.towerUi = mods.towerUi;
    this.tutorialUi = mods.tutorialUi;
    this.weatherDpsUi = mods.weatherDpsUi;
    this.hotbarUi = mods.hotbarUi;
    this.altarShopUi = mods.altarShopUi;
    this.fusionUi = mods.fusionUi;
    this.worldOverlayUi = mods.worldOverlayUi;
    this.settingsUi = mods.settingsUi;
    this.offlineUi = mods.offlineUi;
    this.bountiesUi = mods.bountiesUi;
    this.achievementsUi = mods.achievementsUi;
    this.dailyLoginUi = mods.dailyLoginUi;
    this.ascensionUi = mods.ascensionUi;
    this.towerBridge = mods.towerBridge;
    this.omegaBridge = mods.omegaBridge;
    this.omegaBossUi = mods.omegaBossUi;
    this.omegaArenaUi = mods.omegaArenaUi;
    this.twinTrialUi = mods.twinTrialUi;
    this.riftUi = mods.riftUi;
    this.riftArenaUi = mods.riftArenaUi;
    this.riftBridge = mods.riftBridge;

    mountHudRuntimeListeners({
      root: this.root,
      state: this.state,
      mods,
      shouldAdvanceTutorialOnSellSelectAll,
      shouldIgnoreHudShortcutDuringTutorial,
      getSceneMode: () => this.sceneMode,
      setSceneMode: (mode) => this.setSceneMode(mode),
      getActiveModal: () => this.activeModal,
      setActiveModal: (kind) => {
        this.activeModal = kind;
      },
      openModal: (kind) => this.openModal(kind),
      toggleModal: (kind) => this.toggleModal(kind),
      getInspectedSlot: () => this.inspectedSlot,
      openPlotInspector: (slot) => this.openPlotInspector(slot),
      isAdPaused: () => this.adPaused || this.transitionPaused,
      onSyncPlots: this.onSyncPlots,
      onWeatherChange: this.onWeatherChange,
      onOverclockChange: this.onOverclockChange,
      onTriggerTacticalCommand: (cmd) => this.triggerTacticalCommand(cmd),
      onTacticalSync: () => this.syncTacticalStateToScene(),
      updateCurrencyLiveValues: () => this.updateCurrencyLiveValues(),
      updateViewportScale: () => this.updateViewportScale(),
      syncFeverScreenFx: (active, burst, tier) =>
        this.syncFeverScreenFx(active, burst, tier),
      syncTowerSceneVisual: () => this.syncTowerSceneVisual(),
      pushToast: (msg) => this.pushToast(msg),
      render: () => this.render(),
    });
  }

  public updateOreBars(bars: OreHpScreen[]): void {
    this.worldOverlayUi.updateOreBars(bars);
  }

  public updateTowerOreBars(bars: TowerOreBarScreen[]): void {
    this.worldOverlayUi.updateTowerOreBars(bars);
  }

  public spawnDamagePopup(
    dmg: number,
    screenX: number,
    screenY: number,
    isClick = false,
    isCrit = false,
    isPerfect = false
  ): void {
    this.worldOverlayUi.spawnDamagePopup(dmg, screenX, screenY, isClick, isCrit, isPerfect);
  }

  public openPlotInspector(slotIndex: number | null): void {
    this.inspectedSlot = slotIndex;
    if (slotIndex !== null) {
      this.activeModal = 'none';
    }
    this.onFocusPlot?.(slotIndex);
    this.render();
  }

  public updateChestAnchor(anchor: { x: number; y: number; visible: boolean }): void {
    this.tutorialUi.updateChestAnchor(anchor.x, anchor.y, anchor.visible);
  }

  public updatePitAnchor(anchor: { x: number; y: number; visible: boolean }): void {
    this.tutorialUi.updatePitAnchor(anchor.x, anchor.y, anchor.visible);
  }

  public notifyTutorialOreBroken(): void {
    this.tutorialUi.notifyOreBroken();
  }

  public updatePlotAnchors(anchors: PlotAnchorScreen[]): void {
    this.worldOverlayUi.updatePlotAnchors(anchors);
  }

  public setAdPaused(paused: boolean): void {
    this.adPaused = paused;
  }

  public setTransitionPaused(paused: boolean): void {
    this.transitionPaused = paused;
  }

  public isTutorialActive(): boolean {
    return this.tutorialUi.isActive();
  }

  public canTutorialInteract(kind: 'chest' | 'plot' | 'shop-station', id?: number | string): boolean {
    return this.tutorialUi.canInteractWithStageTarget(kind, id);
  }

  public openModal(kind: ModalKind): void {
    const prev = this.activeModal;
    if (prev === 'offline' && kind !== 'offline' && this.state.pendingOfflineEarnings) {
      this.state.claimOfflineEarnings(1);
    }
    this.activeModal = kind;
    if (kind !== 'none' && kind !== prev) {
      this.modalOpenedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
    if (kind !== 'index') {
      this.indexUi.closeReviewDialog();
    }
    if (kind !== 'worlds') {
      this.upgradesUi.closeSynergyInfoModal();
    }
    if (kind !== 'omega-boss') {
      this.omegaBossUi.clearForgeCutscene();
    }
    if (kind !== 'premium-shop') {
      this.shopUi.clearPremiumCutscene();
    }
    if (kind !== prev) {
      audio.playSfx(kind === 'none' ? 'ui-close' : 'ui-open');
    }
    this.render();
  }

  public toggleModal(kind: ModalKind): void {
    const next = this.activeModal === kind ? 'none' : kind;
    this.activeModal = next;
    if (next !== 'none') {
      this.modalOpenedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
    if (next !== 'index') {
      this.indexUi.closeReviewDialog();
    }
    if (next !== 'worlds') {
      this.upgradesUi.closeSynergyInfoModal();
    }
    if (next !== 'omega-boss') {
      this.omegaBossUi.clearForgeCutscene();
    }
    if (next !== 'premium-shop') {
      this.shopUi.clearPremiumCutscene();
    }
    audio.playSfx(next === 'none' ? 'ui-close' : 'ui-open');
    this.render();
  }

  public setSceneMode(mode: SceneMode): void {
    const leavingTower = this.sceneMode === 'tower' && mode !== 'tower';
    if (leavingTower && this.state.towerRun) {
      this.state.abandonTowerRun();
    }
    if (this.sceneMode === 'omega' && mode !== 'omega' && this.state.omegaBattle) {
      this.state.retreatOmegaBoss();
    }
    if (this.sceneMode === 'rift' && mode !== 'rift' && this.state.riftBattle) {
      this.state.retreatRiftBattle();
    }
    if (mode !== 'altar') {
      this.altarShopUi.cancelSpinOnSceneExit();
    }
    if (mode !== 'fusion') {
      this.fusionUi.resetAnimating();
    } else {
      this.fusionUi.syncCurrentRecipeTo3D();
    }
    this.sceneMode = mode;
    this.activeModal = 'none';
    this.indexUi.closeReviewDialog();
    this.omegaBossUi.clearForgeCutscene();
    this.shopUi.clearPremiumCutscene();
    if (this.inspectedSlot !== null) {
      this.inspectedSlot = null;
      this.onFocusPlot?.(null);
    }
    this.worldOverlayUi.clearTransientOverlays();
    this.onSetSceneMode?.(mode);
    if (mode === 'tower') {
      this.syncTowerSceneVisual();
    } else {
      audio.setSceneMode(mode);
      if (leavingTower) {
        cgTryMidgameAd(() => {}, (muted) => audio.setAdMuted(muted));
      }
    }
    this.render();
  }

  private syncTowerSceneVisual(): void {
    this.towerBridge.syncTowerSceneVisual();
  }

  public handleTowerFighterStrike(
    slotIndex: number,
    targetOreIndex: number | null,
    attackInterval: number,
    beatIndex?: number,
    isFinisher?: boolean
  ): { dmg: number; broken?: boolean; isCrit?: boolean } | undefined {
    return this.towerBridge.handleTowerFighterStrike(
      slotIndex,
      targetOreIndex,
      attackInterval,
      beatIndex,
      isFinisher
    );
  }

  public openShopStation(station: ShopStationId): void {
    if (!this.tutorialUi.canInteractWithStageTarget('shop-station', station)) return;
    if (station === 'altar') {
      this.activeModal = 'altar-hub';
      this.render();
    } else if (station === 'tower') {
      this.activeModal = 'tower';
      this.render();
    } else if (station === 'pickaxe') {
      this.activeModal = 'pickaxe-shop';
      this.render();
    } else if (station === 'gems') {
      this.activeModal = 'gem-shop';
      this.render();
    } else if (station === 'forge') {
      this.forgeUi.resetInspect();
      this.activeModal = 'forge';
      this.render();
    } else if (station === 'omega-left') {
      this.omegaBossUi.openForBoss('crimson-ronin');
      this.activeModal = 'omega-boss';
      this.render();
    } else if (station === 'omega-right') {
      this.omegaBossUi.openForBoss('obsidian-sovereign');
      this.activeModal = 'omega-boss';
      this.render();
    } else {
      this.activeModal = 'sell-shop';
      this.render();
    }
  }

  public updateShopAnchors(anchors: ShopStationAnchor[]): void {
    this.worldOverlayUi.updateShopAnchors(anchors);
  }

  public updateShopChibiBubbles(bubbles: ShopChibiBubbleAnchor[]): void {
    this.worldOverlayUi.updateShopChibiBubbles(bubbles);
  }

  public updateAltarAnchors(anchors: AltarPedestalAnchor[]): void {
    this.worldOverlayUi.updateAltarAnchors(anchors);
  }

  public updateFusionAnchors(anchors: FusionIngredientAnchor[]): void {
    this.worldOverlayUi.updateFusionAnchors(anchors);
  }

  public pushToast(text: string): void {
    const id = this.nextToastId++;
    this.toasts.push({ id, text });
    if (this.toasts.length > 3) this.toasts.shift();
    this.renderToasts();
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.renderToasts();
    }, 1800);
  }

  private renderToastStack(): string {
    const cls =
      this.sceneMode === 'tower' || this.sceneMode === 'omega' || this.sceneMode === 'rift'
        ? TW_TOAST_STACK_ARENA
        : TW_TOAST_STACK;
    return `<div class="${cls}" data-toast-stack="true"></div>`;
  }

  public updateViewportScale(): void {
    applyHudViewportScale(this.root);
  }

  private renderAudioToggleBtn(floating = true, quickButtonsHtml?: string): string {
    return renderAudioControlsHtml({
      floating,
      muted: audio.isMuted(),
      fps: this.currentFps,
      quickButtonsHtml,
      twinTrial: {
        visible: shouldShowTwinTrialHudButton(this.sceneMode, this.state.isTwinTrialVisible()),
        active: this.state.isTwinTrialActive(),
        remainingSec: this.state.getTwinTrialRemainingSec(),
      },
    });
  }

  public updateFps(fps: number): void {
    this.currentFps = fps;
    updateFpsBadgeDom(this.root, fps);
  }

  private renderCurrencyRail(opts: {
    topAlign?: boolean;
    showGemsPlus?: boolean;
    showCash?: boolean;
    showAudioBelow?: boolean;
    showDpsAbove?: boolean;
    quickButtonsHtml?: string;
    inlineControlsHtml?: string;
  }): string {
    return renderCurrencyRailHtml({
      gems: this.state.gems,
      cash: this.state.cash,
      topAlign: opts.topAlign,
      showGemsPlus: opts.showGemsPlus,
      showCash: opts.showCash,
      dpsAboveHtml: opts.showDpsAbove ? this.weatherDpsUi.renderInlineDpsMeter() : '',
      synergyPillHtml: opts.showDpsAbove && this.sceneMode === 'mine' ? renderSynergyHudPillHtml(this.state) : '',
      commanderCardHtml: opts.showDpsAbove && this.sceneMode === 'mine' ? renderCommanderHudCardHtml(this.state) : '',
      quickButtonsHtml: opts.quickButtonsHtml,
      audioBelowHtml: opts.showAudioBelow ? this.renderAudioToggleBtn(false) : '',
      inlineControlsHtml: opts.inlineControlsHtml,
    });
  }

  private renderToasts(): void {
    const el = this.root.querySelector('[data-toast-stack="true"]');
    if (!el) return;
    el.innerHTML = this.toasts.map((t) => renderToastBannerHtml(t.text)).join('');
  }

  public setOnModalVisibilityChange(cb: (open: boolean) => void): void {
    this.onModalVisibilityChange = cb;
    cb(this.activeModal !== 'none');
  }

  public render(): void {
    const modalOpen = this.activeModal !== 'none';
    if (modalOpen !== this.lastNotifiedModalOpen) {
      this.lastNotifiedModalOpen = modalOpen;
      this.onModalVisibilityChange?.(modalOpen);
    }
    const viewKey = `${this.sceneMode}:${this.activeModal}:${this.inspectedSlot ?? 'none'}`;
    const sameView = viewKey === this.lastRenderViewKey;
    const savedScrolls = sameView ? captureRootScrolls(this.root) : [];
    this.lastRenderViewKey = viewKey;
    this.root.dataset.hudTrial = shouldShowTwinTrialHudButton(this.sceneMode, this.state.isTwinTrialVisible())
      ? 'true'
      : 'false';

    try {
      if (this.inspectedSlot !== null) {
        this.plotInspectUi.render(this.root, this.inspectedSlot);
        return;
      }

      if (this.sceneMode === 'altar') {
        this.renderAltarHud();
        return;
      }

      if (this.sceneMode === 'fusion') {
        this.renderFusionHud();
        return;
      }

      if (this.sceneMode === 'tower') {
        this.renderTowerHud();
        return;
      }

      if (this.sceneMode === 'omega') {
        this.renderOmegaArenaHud();
        return;
      }

      if (this.sceneMode === 'rift') {
        this.renderRiftArenaHud();
        return;
      }

      if (this.sceneMode === 'shop') {
        this.renderShopWorldHud();
        return;
      }

      const quickButtonsHtml = renderMineQuickButtonsHtml({
        chestCount: this.state.getChestItemCount(),
        readyBounties: this.state.getReadyBountyCount(),
        readyAchievements: this.state.getReadyAchievementCount(),
        dailyReady: this.state.canClaimDailyLogin(),
        riftOpen: this.state.getRiftWindowSnapshot().isOpen,
        ascensionReady: this.state.canPerformAscension(),
      });
      const activeWorld = getWorldById(this.state.activeWorldId);
      const activeWorldNum = Math.max(1, getWorldIndex(this.state.activeWorldId) + 1);

      this.root.innerHTML = renderMineChromeHtml({
        weatherHtml: this.weatherDpsUi.renderWeatherWidget(Date.now(), true),
        overclockHtml: this.weatherDpsUi.renderOverclockWidget(),
        activeWorldName: activeWorld.name,
        activeWorldColor: activeWorld.iconColor,
        activeWorldNum,
        upgradeCount: this.state.getAffordableResearchCount(),
        readyIndexCount: this.state.getReadyIndexRewardCount(),
        audioHtml: this.renderAudioToggleBtn(true, quickButtonsHtml),
        currencyRailHtml: this.renderCurrencyRail({ showGemsPlus: true, showCash: true, showDpsAbove: true }),
        tacticalHtml: renderTacticalCommandBarHtml(this.state.getTacticalCommandSnapshot(), 'mine', true),
        hotbarHtml: this.hotbarUi.renderHotbarSection(),
        potionsHtml: this.weatherDpsUi.renderActivePotionsDock(),
        feverFxHtml: this.renderFeverScreenFx(),
        modalHtml: this.renderActiveModal(),
        toastStackHtml: this.renderToastStack(),
      });

      this.bindEvents();
      refreshPotionTimersInDom(this.root, this.state);
      this.renderToasts();
    } finally {
      if (savedScrolls.length > 0) {
        restoreRootScrolls(this.root, savedScrolls);
      }
      this.tutorialUi.syncView(this.sceneMode, this.activeModal, this.inspectedSlot);
    }
  }

  private renderFeverScreenFx(): string {
    const ocSnap = this.state.getOverclockSnapshot();
    return renderFeverScreenFxHtml(this.sceneMode === 'mine' && ocSnap.active, ocSnap.tier);
  }

  private syncFeverScreenFx(
    active: boolean,
    triggerBurst: boolean,
    tier: 0 | OverclockTier = active ? 1 : 0
  ): void {
    syncFeverScreenFxDom(this.root, this.sceneMode === 'mine', active, triggerBurst, tier);
  }

  public syncOverclockHudLive(): void {
    if (this.sceneMode !== 'mine') return;
    const ocSnap = this.state.getOverclockSnapshot();
    this.weatherDpsUi.syncOverclockWidget(this.root);
    this.syncFeverScreenFx(ocSnap.active, false, ocSnap.tier);
  }

  private renderActiveModal(): string {
    return renderActiveModalHtml(this.activeModal, {
      indexUi: this.indexUi,
      inventoryUi: this.inventoryUi,
      chestUi: this.chestUi,
      shopUi: this.shopUi,
      upgradesUi: this.upgradesUi,
      towerUi: this.towerUi,
      forgeUi: this.forgeUi,
      settingsUi: this.settingsUi,
      offlineUi: this.offlineUi,
      bountiesUi: this.bountiesUi,
      achievementsUi: this.achievementsUi,
      dailyLoginUi: this.dailyLoginUi,
      fusionUi: this.fusionUi,
      omegaBossUi: this.omegaBossUi,
      twinTrialUi: this.twinTrialUi,
      riftUi: this.riftUi,
      ascensionUi: this.ascensionUi,
    });
  }

  public handleOmegaFighterStrike(
    slotIndex: number,
    attackInterval: number,
    isUltimate: boolean,
    beatIndex?: number,
    isFinisher?: boolean
  ) {
    return this.omegaBridge.handleOmegaFighterStrike(slotIndex, attackInterval, isUltimate, beatIndex, isFinisher);
  }

  public handleRiftFighterStrike(
    slotIndex: number,
    attackInterval: number,
    isUltimate: boolean,
    beatIndex?: number,
    isFinisher?: boolean
  ) {
    return this.riftBridge.handleRiftFighterStrike(slotIndex, attackInterval, isUltimate, beatIndex, isFinisher);
  }

  private renderRiftArenaHud(): void {
    this.root.innerHTML = this.riftArenaUi.renderRiftArenaHud() + this.renderToastStack();
    this.bindEvents();
    this.renderToasts();
  }

  private renderOmegaArenaHud(): void {
    this.root.innerHTML = this.omegaArenaUi.renderOmegaArenaHud() + this.renderToastStack();
    this.bindEvents();
    this.renderToasts();
  }

  private renderTowerHud(): void {
    this.syncTowerSceneVisual();
    this.root.innerHTML =
      this.towerUi.renderTowerArenaHud(
        this.renderCurrencyRail({ topAlign: true, showAudioBelow: true }),
        this.renderToastStack()
      ) + (this.activeModal === 'settings' ? this.renderActiveModal() : '');
    this.bindEvents();
    this.renderToasts();
  }

  private renderShopWorldHud(): void {
    this.root.innerHTML = this.altarShopUi.renderShopWorldHud({
      weatherHtml: this.weatherDpsUi.renderWeatherWidget(),
      currencyRailHtml: this.renderCurrencyRail({ topAlign: true, showCash: true, showAudioBelow: true }),
      activePotionsHtml: this.weatherDpsUi.renderActivePotionsDock(),
      modalHtml: this.renderActiveModal(),
      toastStackHtml: this.renderToastStack(),
    });
    this.bindEvents();
    this.renderToasts();
  }

  private renderAltarHud(): void {
    this.root.innerHTML =
      this.altarShopUi.renderAltarHud({
        weatherHtml: this.weatherDpsUi.renderWeatherWidget(),
        audioBtnHtml: '',
        currencyRailHtml: this.renderCurrencyRail({
          topAlign: true,
          inlineControlsHtml: this.renderAudioToggleBtn(false),
        }),
        toastStackHtml: this.renderToastStack(),
      }) + (this.activeModal === 'settings' ? this.renderActiveModal() : '');
    this.bindEvents();
    this.renderToasts();
  }

  private renderFusionHud(): void {
    this.fusionUi.syncCurrentRecipeTo3D();
    this.root.innerHTML =
      this.fusionUi.renderFusionWorldHud({
        weatherHtml: this.weatherDpsUi.renderWeatherWidget(),
        audioBtnHtml: '',
        currencyRailHtml: this.renderCurrencyRail({
          topAlign: true,
          inlineControlsHtml: this.renderAudioToggleBtn(false),
        }),
        toastStackHtml: this.renderToastStack(),
      }) + (this.activeModal === 'settings' ? this.renderActiveModal() : '');
    this.bindEvents();
    this.renderToasts();
  }

  private bindEvents(): void {
    bindHudRootEvents({
      root: this.root,
      state: this.state,
      getModalOpenedAtMs: () => this.modalOpenedAtMs,
      onTriggerTacticalCommand: (cmd) => this.triggerTacticalCommand(cmd),
      getActiveModal: () => this.activeModal,
      openModal: (kind) => this.openModal(kind),
      toggleModal: (kind) => this.toggleModal(kind),
      setSceneMode: (mode) => this.setSceneMode(mode),
      pushToast: (msg) => this.pushToast(msg),
      render: () => this.render(),
      hotbarUi: this.hotbarUi,
      weatherDpsUi: this.weatherDpsUi,
      altarShopUi: this.altarShopUi,
      indexUi: this.indexUi,
      inventoryUi: this.inventoryUi,
      chestUi: this.chestUi,
      forgeUi: this.forgeUi,
      shopUi: this.shopUi,
      upgradesUi: this.upgradesUi,
      towerUi: this.towerUi,
      settingsUi: this.settingsUi,
      offlineUi: this.offlineUi,
      bountiesUi: this.bountiesUi,
      achievementsUi: this.achievementsUi,
      dailyLoginUi: this.dailyLoginUi,
      fusionUi: this.fusionUi,
      omegaBossUi: this.omegaBossUi,
      omegaArenaUi: this.omegaArenaUi,
      twinTrialUi: this.twinTrialUi,
      riftUi: this.riftUi,
      riftArenaUi: this.riftArenaUi,
      ascensionUi: this.ascensionUi,
    });
  }

  public syncTacticalStateToScene(): void {
    const mods = this.state.getTacticalCombatModifiers(this.sceneMode);
    this.onTacticalStateChange?.({
      focusActive: mods.focusActive,
      burstActive: mods.burstActive,
      focusedNodeId: mods.focusedNodeId,
      focusMineDmgMult: FOCUS_MINE_DMG_MULT,
      burstCritChanceBonus: BURST_SYNC_CRIT_CHANCE_BONUS,
      burstCritDmgBonus: BURST_SYNC_CRIT_DMG_BONUS,
    });
  }

  public triggerTacticalCommand(cmd: TacticalCommandId): boolean {
    if (cmd === 'focus_target') {
      const ok = this.state.triggerFocusTarget();
      if (!ok) {
        audio.playSfx('ui-error', { volume: 0.35 });
        return false;
      }
      audio.playSfx('ui-open', { volume: 0.55 });
      this.pushToast('🎯 FOCUS TARGET! Squad focused on priority target!');
    } else {
      const ok = this.state.triggerBurstSync(this.sceneMode);
      if (!ok) {
        audio.playSfx('ui-error', { volume: 0.35 });
        return false;
      }
      audio.playSfx('rare-fanfare', { volume: 0.55 });
      this.pushToast(
        this.sceneMode === 'mine'
          ? '⚡ BURST SYNC! +120% Crit DMG & +30% Fever!'
          : '⚡ BURST SYNC! +120% Crit DMG & +20% DMG!'
      );
      if (this.sceneMode === 'mine') this.syncOverclockHudLive();
    }
    updateTacticalCommandBarDom(this.root, this.state.getTacticalCommandSnapshot());
    this.syncTacticalStateToScene();
    return true;
  }

  private updateCurrencyLiveValues(): void {
    updateHudCurrencyAndBadges(this.root, this.state);
  }
}
