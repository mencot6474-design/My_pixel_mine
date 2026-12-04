import type { AnomalyChibiId } from './AnomalyData';
import type { ChibiDef } from './ChibiCatalog';
import type { FusionRecipeDef } from './FusionData';
import type { FpsCap, GraphicsQuality } from './GameSettings';
import type { OmegaBossId } from './OmegaData';
import type { OverclockTier } from './OverclockDomain';
import type { PitEventKind } from './PitEventsDomain';
import type { TowerWaveOreState } from './TowerData';
import type { WeatherId } from './WeatherData';
import type { MineWorldPalette, OreVariantKey } from './WorldPalettes';

export type SceneMode = 'mine' | 'shop' | 'altar' | 'fusion' | 'tower' | 'omega' | 'rift';

export type ShopStationId =
  | 'pickaxe'
  | 'sell'
  | 'gems'
  | 'altar'
  | 'tower'
  | 'forge'
  | 'omega-left'
  | 'omega-right';

export interface PlotAnchorScreen {
  slotIndex: number;
  labelX: number;
  labelY: number;
  btnX: number;
  btnY: number;
  visible: boolean;
  rarity?: string;
}

export interface OreHpScreen {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  variantKey: OreVariantKey;
  isMeteor?: boolean;
  meteorWeatherId?: WeatherId;
  pitEventKind?: PitEventKind;
  focused?: boolean;
}

export interface TacticalStageState {
  focusActive: boolean;
  burstActive: boolean;
  focusedNodeId: number | null;
  focusMineDmgMult: number;
  burstCritChanceBonus: number;
  burstCritDmgBonus: number;
}

export interface SweetSpotScreen {
  nodeId: number;
  x: number;
  y: number;
  progress: number;
  inWindow: boolean;
  isMeteor: boolean;
  isTowerShield?: boolean;
}

export interface ShopStationAnchor {
  id: ShopStationId;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ShopChibiBubbleAnchor {
  id: string;
  x: number;
  y: number;
  text: string;
  speakerName?: string;
  accentColor?: string;
  opacity?: number;
}

export interface AltarPedestalAnchor {
  id: string;
  name: string;
  chancePct: number;
  color: string;
  x: number;
  y: number;
  visible: boolean;
  highlighted: boolean;
}

export interface FusionIngredientAnchor {
  id: string;
  name: string;
  countText: string;
  x: number;
  y: number;
  ready: boolean;
}

export interface TowerOreBarScreen {
  index: number;
  name: string;
  color: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  variantKey: OreVariantKey;
}

export interface PlotLabelInfo {
  name: string;
  level: number;
  rarityLabel: string;
  rarityColor: string;
  mutationId: string;
  mutationLabel: string;
  mutationColor: string;
  mutationRainbow: boolean;
  enchantId: string | null;
  enchantLabel: string;
  enchantColor: string;
  enchantRainbow: boolean;
  dmgText: string;
}

export interface TowerShieldHitInfo {
  x: number;
  y: number;
  status: 'crack' | 'shatter' | 'chip';
  shavedSec: number;
  remainingSec: number;
}

export type TutorialFocusTarget = 'none' | 'pit' | 'plot0' | 'chest' | 'sell-shop';

export interface MineSceneCallbacks {
  onOreBroken?: (
    variantKey: OreVariantKey,
    meteorWeatherId?: WeatherId,
    pitEventKind?: PitEventKind,
    screenPos?: { x: number; y: number }
  ) => void;
  onOreDamage?: (
    dmg: number,
    screenX: number,
    screenY: number,
    isClick: boolean,
    isCrit?: boolean,
    pitEventKind?: PitEventKind,
    isMeteor?: boolean,
    isPerfect?: boolean,
    beatIndex?: number,
    isFinisher?: boolean
  ) => void;
  onChestClick?: () => void;
  onRiftGateClick?: () => void;
  onOreNodeClick?: (nodeId: number, pitEventKind?: PitEventKind) => void;
  onPedestalClick?: (slotIndex: number) => void;
  onPlotAnchors?: (anchors: PlotAnchorScreen[]) => void;
  onChestAnchor?: (anchor: { x: number; y: number; visible: boolean }) => void;
  onPitAnchor?: (anchor: { x: number; y: number; visible: boolean }) => void;
  onOreBars?: (bars: OreHpScreen[]) => void;
  onShopStationClick?: (station: ShopStationId) => void;
  onShopAnchors?: (anchors: ShopStationAnchor[]) => void;
  onShopChibiBubbles?: (bubbles: ShopChibiBubbleAnchor[]) => void;
  onAltarAnchors?: (anchors: AltarPedestalAnchor[]) => void;
  onFusionAnchors?: (anchors: FusionIngredientAnchor[]) => void;
  onTowerFighterStrike?: (
    slotIndex: number,
    targetOreIndex: number | null,
    attackInterval: number,
    beatIndex?: number,
    isFinisher?: boolean
  ) => { dmg: number; broken?: boolean; isCrit?: boolean } | void;
  onTowerOreBars?: (bars: TowerOreBarScreen[]) => void;
  onOmegaFighterStrike?: (
    slotIndex: number,
    attackInterval: number,
    isUltimate: boolean,
    beatIndex?: number,
    isFinisher?: boolean
  ) => { dmg: number; isCrit?: boolean } | void;
  onRiftFighterStrike?: (
    slotIndex: number,
    attackInterval: number,
    isUltimate: boolean,
    beatIndex: number,
    isFinisher: boolean
  ) => { dmg: number; isCrit?: boolean } | void;
  onFpsUpdate?: (fps: number) => void;
}

export interface IMineStage {
  getPedestalAtClientPos(clientX: number, clientY: number): number | null;
  setDragHoveredPedestal(slotIndex: number | null): void;
  pulsePedestal(slotIndex: number): void;
  setMode(mode: SceneMode): void;
  getMode(): SceneMode;
  setWeather(weatherId: WeatherId): void;
  spawnWeatherMeteor(weatherId: WeatherId, hpScale: number, minBossHp?: number): void;
  clearWeatherMeteor(): void;
  hasAliveMeteor(): boolean;
  setWorldState(
    palette: MineWorldPalette,
    hpScale: number,
    activeOreNodes: number,
    respawnSpeedMult: number
  ): void;
  setRespawnSpeedMult(mult: number): void;
  spawnPitEvent(kind: PitEventKind, keepExisting?: boolean): boolean;
  clearPitEvent(): void;
  setTowerVisual(
    isBoss: boolean,
    anomalyColorHex: string,
    equippedMinerCount: number,
    floorNumber?: number,
    paused?: boolean
  ): void;
  syncTowerWave(opts: {
    floor: number;
    wave: number;
    isBossWave: boolean;
    waveOres: readonly TowerWaveOreState[];
    anomalyColorHex: string;
    equippedMinerCount: number;
    paused: boolean;
    bossShieldActive?: boolean;
    bossChibiId?: string;
  }): void;
  setTowerBossShieldActive(active: boolean): void;
  setOmegaBossConfig(bossId: OmegaBossId): void;
  setOmegaBattleActive(active: boolean): void;
  triggerOmegaBossHit(color?: string, isCrit?: boolean): void;
  triggerOmegaTierShockwave(tier: number): void;
  setRiftBossConfig(bossId: AnomalyChibiId, surgeActive?: boolean): void;
  setRiftBattleActive(active: boolean): void;
  triggerRiftBossHit(color?: string, isCrit?: boolean): void;
  triggerRiftTierShockwave(tier: number): void;
  triggerEnchantSpin(targetEnchantId: string, onComplete?: () => void): void;
  isEnchantSpinning(): boolean;
  syncFusionRecipe(
    recipe: FusionRecipeDef,
    readyFlags: readonly boolean[],
    oreReadyFlags?: readonly boolean[],
    canFuse?: boolean,
    ingredientLabels?: readonly { label: string; countText: string }[]
  ): void;
  triggerFusionAnimation(recipe: FusionRecipeDef, onComplete: () => void): void;
  setFusionRevealHold(active: boolean): void;
  isFusionAnimating(): boolean;
  focusPlot(slotIndex: number | null): void;
  syncPlotLabel(slotIndex: number, info: PlotLabelInfo | null): void;
  setTutorialPitZoom(zoomed: boolean): void;
  setTutorialChestZoom(zoomed: boolean): void;
  setTutorialSellShopZoom(zoomed: boolean): void;
  setTutorialFocusTarget?(target: TutorialFocusTarget): void;
  syncPlotUnitStats(
    slotIndex: number,
    dmg: number,
    speed: number,
    miningMult: number,
    critChance?: number,
    critMult?: number
  ): void;
  syncPlotEnchant(slotIndex: number, enchantId: string | null): void;
  syncPlotMiners(chibiIds: (string | null)[]): void;
  setPlotChibi(slotIndex: number, chibiId: string | null): void;
  getPlotChibi(slotIndex: number): ChibiDef | null;
  setOverclockActive(active: boolean, tier?: 0 | OverclockTier): void;
  setTacticalState?(state: TacticalStageState): void;
  setAscensionPerks?(opts: { overkillSplash: boolean; dualPitEvent: boolean }): void;
  setGraphicsQuality(quality: GraphicsQuality): void;
  setModalBackdropThrottled(throttled: boolean): void;
  setAdPaused(paused: boolean): void;
  setTransitionPaused?(paused: boolean): void;
  setPageHidden(hidden: boolean): void;
  setFpsCap(cap: FpsCap): void;
  setRiftGateStatus(isOpen: boolean, labelText: string): void;
  waitUntilReady?(onProgress?: (progress01: number, phase: string) => void): Promise<void>;
  waitUntilModeReady?(mode: SceneMode, onProgress?: (progress01: number, phase: string) => void): Promise<void>;
  destroy(): void;
}
