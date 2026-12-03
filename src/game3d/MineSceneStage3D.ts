import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createCyberCargoPod, type ProceduralChestHandle } from './CyberCargoPod3D';
import { createRiftGate3D, type RiftGateHandle } from './RiftGate3D';
import { configureSceneTextureSharpness, isMobileTouchDevice } from './MeshHelpers3D';
import { ImpactFrameShader } from './MeshFx3D';
import type { MineEnvironment3D } from './MineEnvironment3D';
import {
  type CrescentSlotTransform,
  type MineWorldPalette,
  type OreVariantKey,
  STAGE_CRESCENT_SLOTS,
  STAGE_PEDESTAL_COUNT,
} from './MineWorldPalette';
import { PlotPedestal3D } from './PlotPedestal3D';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../game/GameSettings';
import { type OverclockTier } from '../game/OverclockDomain';
import { type PitEventKind } from '../game/PitEventsDomain';
import { getWeatherById, type WeatherId } from '../game/WeatherData';
import type { FusionWorld3D } from './FusionWorld3D';
import type { MineInputState } from './MineSceneInput';
import type { OmegaArena3D } from './OmegaArena3D';
import type { RiftArena3D } from './RiftArena3D';
import type { OrePit3D } from './OrePit3D';
import type { PlotAttackController3D, PlotUltFiredInfo } from './PlotAttackController3D';
import type {
  AltarPedestalAnchor,
  ShopChibiBubbleAnchor,
  ShopStationAnchor,
  ShopStationId,
} from './ShopWorld3D';
import type { TowerArena3D, TowerOreBarScreen } from './TowerArena3D';
import type { WeatherFx3D } from './WeatherFx3D';
import { getHarmonizedWorldFogColor } from './WorldSkyTextures3D';
import {
  applyMineSceneModeTransition,
  getDefaultOrbitPitchForMode,
  type SceneMode,
  stepMineActiveWorldEntities,
} from './MineSceneModes3D';

export {
  applyMineSceneModeTransition,
  getDefaultOrbitPitchForMode,
  type SceneMode,
  stepMineActiveWorldEntities,
};

export interface PlotAnchorScreen {
  slotIndex: number;
  labelX: number;
  labelY: number;
  btnX: number;
  btnY: number;
  visible: boolean;
  rarity?: string;
  ultCharge?: number;
  ultMaxCharge?: number;
  ultArmed?: boolean;
  ulting?: boolean;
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
  onSweetSpot?: (spot: SweetSpotScreen | null) => void;
  onHoldMineChange?: (active: boolean) => void;
  onChestClick?: () => void;
  onRiftGateClick?: () => void;
  onPedestalClick?: (slotIndex: number) => void;
  onPlotAnchors?: (anchors: PlotAnchorScreen[]) => void;
  onChestAnchor?: (anchor: { x: number; y: number; visible: boolean }) => void;
  onOreBars?: (bars: OreHpScreen[]) => void;
  onShopStationClick?: (station: ShopStationId) => void;
  onShopAnchors?: (anchors: ShopStationAnchor[]) => void;
  onShopChibiBubbles?: (bubbles: ShopChibiBubbleAnchor[]) => void;
  onAltarAnchors?: (anchors: AltarPedestalAnchor[]) => void;
  onTowerMonolithClick?: () => { dmg: number } | void;
  onTowerTargetClick?: (
    targetOreIndex: number | null,
    opts?: { isShieldBreak?: boolean }
  ) => { dmg: number; broken?: boolean; isCrit?: boolean; shieldBroken?: boolean; shieldShaved?: boolean } | void;
  onTowerFighterStrike?: (
    slotIndex: number,
    targetOreIndex: number | null,
    attackInterval: number,
    beatIndex?: number,
    isFinisher?: boolean
  ) => { dmg: number; broken?: boolean; isCrit?: boolean } | void;
  onTowerOreBars?: (bars: TowerOreBarScreen[]) => void;
  onOmegaBossTap?: (screenX: number, screenY: number) => { dmg: number; isCrit?: boolean } | void;
  onOmegaFighterStrike?: (
    slotIndex: number,
    attackInterval: number,
    isUltimate: boolean,
    beatIndex?: number,
    isFinisher?: boolean
  ) => { dmg: number; isCrit?: boolean } | void;
  onRiftBossTap?: (screenX: number, screenY: number) => { dmg: number; isCrit?: boolean } | void;
  onRiftFighterStrike?: (
    slotIndex: number,
    attackInterval: number,
    isUltimate: boolean,
    beatIndex: number,
    isFinisher: boolean
  ) => { dmg: number; isCrit?: boolean } | void;
  onPlotUltFired?: (info: PlotUltFiredInfo) => void;
  onEncoreUltCompleted?: () => void;
  onHyperEncoreComplete?: () => void;
  onFpsUpdate?: (fps: number) => void;
}

/** Clamps and applies pointer orbit drag deltas unless camera orbit is locked. */
export function applyCameraOrbitDrag(opts: {
  cameraLocked: boolean;
  yaw: number;
  pitch: number;
  dx: number;
  dy: number;
  defaultYaw?: number;
  defaultPitch?: number;
}): { yaw: number; pitch: number } {
  const safeDefaultYaw = Number.isFinite(opts.defaultYaw) ? (opts.defaultYaw as number) : 0;
  const safeDefaultPitch = Number.isFinite(opts.defaultPitch) ? (opts.defaultPitch as number) : 0;
  if (opts.cameraLocked) {
    return { yaw: safeDefaultYaw, pitch: safeDefaultPitch };
  }
  const safeYaw = Number.isFinite(opts.yaw) ? opts.yaw : safeDefaultYaw;
  const safePitch = Number.isFinite(opts.pitch) ? opts.pitch : safeDefaultPitch;
  const safeDx = Number.isFinite(opts.dx) ? opts.dx : 0;
  const safeDy = Number.isFinite(opts.dy) ? opts.dy : 0;
  return {
    yaw: Math.max(-1.35, Math.min(1.35, safeYaw - safeDx * 0.005)),
    pitch: Math.max(-0.45, Math.min(0.42, safePitch + safeDy * 0.004)),
  };
}

/** Clamps camera zoom radius to the mode's safe orbit bounds. */
export function clampCameraZoomRadius(radius: number, mode: SceneMode): number {
  const maxRad = mode === 'shop' ? 38 : mode === 'fusion' ? 34 : mode === 'tower' ? 32 : 28;
  const fallback =
    mode === 'shop'
      ? 30.4
      : mode === 'fusion'
        ? 23.4
        : mode === 'tower'
          ? 23.6
          : mode === 'omega'
            ? 18.4
            : mode === 'rift'
              ? 21.0
              : 20.4;
  const safeRadius = Number.isFinite(radius) ? radius : fallback;
  return Math.max(9, Math.min(maxRad, safeRadius));
}

const tmpCamPos = new THREE.Vector3();
const tmpLookTarget = new THREE.Vector3();

export { STAGE_CRESCENT_SLOTS, type CrescentSlotTransform };

export function buildMineStageAndChest(ctx: {
  palette: MineWorldPalette;
  scene: THREE.Scene;
  envGroup: THREE.Group;
  pedestals: PlotPedestal3D[];
  clickableMeshes: THREE.Object3D[];
  crateGroup: THREE.Group;
}): {
  stageNeonMat: THREE.MeshStandardMaterial;
  stageHoloMat: THREE.MeshBasicMaterial;
  chestVisual: ProceduralChestHandle;
  riftGate: RiftGateHandle;
} {
  const { palette } = ctx;
  const stageNeonMat = new THREE.MeshStandardMaterial({
    color: palette.crystalColor,
    emissive: palette.crystalColor,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.28,
    flatShading: true,
  });
  const stageHoloMat = new THREE.MeshBasicMaterial({
    color: palette.crystalColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // 5 Floating Crescent Plot Pedestals (zero ground plinths; visualYaw isolates podium rotation from ChibiSprite3D)
  for (let i = 0; i < STAGE_PEDESTAL_COUNT; i++) {
    const slot = STAGE_CRESCENT_SLOTS[i] ?? {
      x: (i - (STAGE_PEDESTAL_COUNT - 1) / 2) * 3.5,
      y: 0.85,
      z: -4.8,
      visualYaw: 0,
    };
    const ped = new PlotPedestal3D(i, slot.x, slot.z, slot.visualYaw);
    ped.group.position.y = slot.y;
    ctx.pedestals.push(ped);
    ctx.scene.add(ped.group);
    ctx.clickableMeshes.push(ped.hitMesh);
  }

  // Right Floating Satellite Cyber Cargo Pod on Vault Hover-Pad (x=9.85, y=0.55+0.48=1.03, z=3.85)
  ctx.crateGroup.position.set(9.85, 1.03, 3.85);
  const chestVisual = createCyberCargoPod({
    scale: 1.08,
    hullColor: 0x162238,
    trimColor: 0x4b6082,
    accentColor: palette.crystalColor,
  });
  chestVisual.group.rotation.y = -Math.PI / 6;
  ctx.crateGroup.add(chestVisual.group);

  const crateHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.3, 2.6),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  crateHit.position.y = 0.72;
  crateHit.userData = { kind: 'chest' };
  ctx.crateGroup.add(crateHit);

  ctx.scene.add(ctx.crateGroup);
  ctx.clickableMeshes.push(crateHit);

  // Left Floating Satellite Dimensional Rift Gate on Left Wing Hover-Pad (x=-9.85, y=0.98, z=3.85)
  const riftGate = createRiftGate3D();
  riftGate.group.position.set(-9.85, 0.98, 3.85);
  riftGate.group.rotation.y = Math.PI / 6;
  ctx.scene.add(riftGate.group);
  ctx.clickableMeshes.push(riftGate.hitMesh);

  return { stageNeonMat, stageHoloMat, chestVisual, riftGate };
}

export function applyMineWeatherAtmosphere(ctx: {
  activeWeatherId: WeatherId;
  activePalette?: MineWorldPalette;
  mode: SceneMode;
  env: MineEnvironment3D;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  scene: THREE.Scene;
}): void {
    const weather = getWeatherById(ctx.activeWeatherId);
    ctx.env.setWeatherSky(weather.id, weather.cloudHex);
    const isShop = ctx.mode === 'shop';
    const isFusion = ctx.mode === 'fusion';
    const isTowerScene = ctx.mode === 'tower';
    const isOmegaScene = ctx.mode === 'omega';
    const isRiftScene = ctx.mode === 'rift';
    ctx.hemiLight.color.set(
      isTowerScene ? 0xe0f2fe : isOmegaScene ? 0xffedd5 : isRiftScene ? 0xe9d5ff : isFusion ? 0xf8fafc : weather.hemiTintHex
    );
    ctx.hemiLight.intensity = isTowerScene
      ? 1.68
      : isOmegaScene
        ? 1.74
        : isRiftScene
          ? 1.62
          : isFusion
            ? 1.88
            : isShop
              ? Math.max(weather.hemiIntensity, 1.24)
              : Math.max(weather.hemiIntensity, 1.18);
    ctx.sunLight.intensity = isTowerScene
      ? 2.18
      : isOmegaScene
        ? 2.28
        : isRiftScene
          ? 2.1
          : isFusion
            ? 2.24
            : isShop
              ? Math.max(weather.sunIntensity, 1.62)
              : Math.max(weather.sunIntensity, 1.55);
    ctx.rimLight.color.set(
      isTowerScene ? 0xbae6fd : isOmegaScene ? 0xfb923c : isRiftScene ? 0x22d3ee : isShop || isFusion ? 0x38bdf8 : weather.rimTintHex
    );

    if (ctx.mode !== 'mine' && !isShop) return;
    const fogColor = getHarmonizedWorldFogColor(
      ctx.activePalette,
      weather.fogTintHex,
      isShop ? 'shop' : 'mine'
    );
    ctx.scene.background = fogColor;
    // Softly blend distant skyline horizon into the stylized world sky dome
    ctx.scene.fog = isShop
      ? new THREE.Fog(fogColor, 68, 140)
      : new THREE.Fog(fogColor, 48, 118);
}

export function stepMineSceneCamera(ctx: {
  dtSec: number;
  elapsed: number;
  mode: SceneMode;
  camera: THREE.PerspectiveCamera;
  currentLookAt: THREE.Vector3;
  baseCamPos: THREE.Vector3;
  lookAtPos: THREE.Vector3;
  focusedPlotIndex: number | null;
  pedestals: PlotPedestal3D[];
  crateGroup: THREE.Group;
  tutorialFocusChest: boolean;
  tutorialFocusSellShop: boolean;
  fusionWorld: FusionWorld3D | null;
  inputState: MineInputState;
  state: { orbitYaw: number; orbitPitch: number; camRadius: number; tapShakeIntensity: number };
}): void {
  const dtSec = Number.isFinite(ctx.dtSec) ? Math.max(0, ctx.dtSec) : 0;
  const damp = 1 - Math.exp(-dtSec * 16);
  const fusionCam = ctx.mode === 'fusion' ? (ctx.fusionWorld?.getCameraFocusState() ?? null) : null;
  if (fusionCam?.active) {
    const cineDamp = 1 - Math.exp(-dtSec * 6.5);
    ctx.camera.position.lerp(fusionCam.camPos, cineDamp);
    ctx.currentLookAt.lerp(fusionCam.lookAt, cineDamp);
    ctx.camera.lookAt(ctx.currentLookAt);
  } else if (ctx.mode === 'mine' && ctx.focusedPlotIndex !== null && ctx.pedestals[ctx.focusedPlotIndex]) {
    const pPos = ctx.pedestals[ctx.focusedPlotIndex].group.position;
    tmpCamPos.set(pPos.x, pPos.y + 2.15, pPos.z + 5.35);
    tmpLookTarget.set(pPos.x, pPos.y + 1.55, pPos.z);
    ctx.camera.position.lerp(tmpCamPos, damp);
    ctx.currentLookAt.lerp(tmpLookTarget, damp);
    ctx.camera.lookAt(ctx.currentLookAt);
  } else if (ctx.tutorialFocusChest && ctx.mode === 'mine') {
    const cPos = ctx.crateGroup.position;
    tmpCamPos.set(cPos.x + 0.8, cPos.y + 4.3, cPos.z + 7.2);
    tmpLookTarget.set(cPos.x, cPos.y + 0.65, cPos.z);
    ctx.camera.position.lerp(tmpCamPos, damp);
    ctx.currentLookAt.lerp(tmpLookTarget, damp);
    ctx.camera.lookAt(ctx.currentLookAt);
  } else if (ctx.tutorialFocusSellShop && ctx.mode === 'shop') {
    tmpCamPos.set(-4.6, 5.2, 11.4);
    tmpLookTarget.set(-6.95, 2.3, 2.8);
    ctx.camera.position.lerp(tmpCamPos, damp);
    ctx.currentLookAt.lerp(tmpLookTarget, damp);
    ctx.camera.lookAt(ctx.currentLookAt);
  } else {
    const defaultPitch = getDefaultOrbitPitchForMode(ctx.mode);
    if (!Number.isFinite(ctx.inputState.targetOrbitYaw)) ctx.inputState.targetOrbitYaw = 0;
    if (!Number.isFinite(ctx.inputState.targetOrbitPitch)) ctx.inputState.targetOrbitPitch = defaultPitch;
    if (!Number.isFinite(ctx.inputState.targetCamRadius)) {
      ctx.inputState.targetCamRadius = clampCameraZoomRadius(NaN, ctx.mode);
    }
    if (ctx.inputState.cameraLocked) {
      ctx.inputState.targetOrbitYaw = 0;
      ctx.inputState.targetOrbitPitch = defaultPitch;
    }
    if (!Number.isFinite(ctx.state.orbitYaw)) ctx.state.orbitYaw = ctx.inputState.targetOrbitYaw;
    if (!Number.isFinite(ctx.state.orbitPitch)) ctx.state.orbitPitch = ctx.inputState.targetOrbitPitch;
    if (!Number.isFinite(ctx.state.camRadius)) ctx.state.camRadius = ctx.inputState.targetCamRadius;

    ctx.state.orbitYaw += (ctx.inputState.targetOrbitYaw - ctx.state.orbitYaw) * damp;
    ctx.state.orbitPitch += (ctx.inputState.targetOrbitPitch - ctx.state.orbitPitch) * damp;
    ctx.state.camRadius += (ctx.inputState.targetCamRadius - ctx.state.camRadius) * damp;
    const camY = (ctx.baseCamPos.y + ctx.state.orbitPitch * 7) * (ctx.state.camRadius / 16.5);

    if (
      !Number.isFinite(ctx.currentLookAt.x) ||
      !Number.isFinite(ctx.currentLookAt.y) ||
      !Number.isFinite(ctx.currentLookAt.z)
    ) {
      ctx.currentLookAt.copy(ctx.lookAtPos);
    } else {
      ctx.currentLookAt.lerp(ctx.lookAtPos, damp);
    }
    ctx.camera.position.set(
      ctx.currentLookAt.x + Math.sin(ctx.state.orbitYaw) * ctx.state.camRadius,
      camY,
      ctx.currentLookAt.z + Math.cos(ctx.state.orbitYaw) * ctx.state.camRadius
    );
    if ((ctx.mode === 'mine' || ctx.mode === 'omega') && ctx.state.tapShakeIntensity > 0.001) {
      const sx = (Math.sin(ctx.elapsed * 95) * 0.7 + Math.cos(ctx.elapsed * 143) * 0.3) * ctx.state.tapShakeIntensity;
      const sy = Math.cos(ctx.elapsed * 117) * ctx.state.tapShakeIntensity * 0.75;
      ctx.camera.position.x += sx;
      ctx.camera.position.y += sy;
      ctx.state.tapShakeIntensity = Math.max(0, ctx.state.tapShakeIntensity - dtSec * 1.4);
    }
    ctx.camera.lookAt(ctx.currentLookAt);
  }

}

export { isMobileTouchDevice };

/** Computes the effective WebGL pixel ratio capped for Low preset and mobile touch devices. */
export function computeEffectivePixelRatio(
  quality: GraphicsQuality,
  devicePixelRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  mobileTouch = isMobileTouchDevice()
): number {
  const preset = GRAPHICS_PRESETS[quality];
  const cap = quality === 'low' ? 1 : mobileTouch ? Math.min(1.25, preset.maxPixelRatio) : preset.maxPixelRatio;
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(safeDpr, cap);
}

/**
 * Adjusts a mobile dynamic resolution scale multiplier based on sustained FPS samples.
 * Steps down quickly on drops below 44 FPS and recovers gradually above 56 FPS.
 */
export function stepAdaptiveDprScale(opts: {
  currentScale: number;
  measuredFps: number;
  lowFpsStreak: number;
  highFpsStreak: number;
  isMobile: boolean;
  fpsCap?: 30 | 60;
}): { nextScale: number; nextLowStreak: number; nextHighStreak: number; changed: boolean } {
  const scale = Number.isFinite(opts.currentScale) ? Math.max(0.72, Math.min(1, opts.currentScale)) : 1;
  if (!opts.isMobile || !Number.isFinite(opts.measuredFps)) {
    return { nextScale: 1, nextLowStreak: 0, nextHighStreak: 0, changed: scale !== 1 };
  }

  const lowThreshold = opts.fpsCap === 30 ? 24 : 44;
  const highThreshold = opts.fpsCap === 30 ? 28 : 56;

  if (opts.measuredFps < lowThreshold) {
    const nextLow = opts.lowFpsStreak + 1;
    if (nextLow >= 2) {
      const nextScale = Math.max(0.72, Math.round((scale - 0.12) * 100) / 100);
      return {
        nextScale,
        nextLowStreak: 0,
        nextHighStreak: 0,
        changed: nextScale !== scale,
      };
    }
    return { nextScale: scale, nextLowStreak: nextLow, nextHighStreak: 0, changed: false };
  }

  if (opts.measuredFps >= highThreshold && scale < 1) {
    const nextHigh = opts.highFpsStreak + 1;
    if (nextHigh >= 6) {
      const nextScale = Math.min(1, Math.round((scale + 0.08) * 100) / 100);
      return {
        nextScale,
        nextLowStreak: 0,
        nextHighStreak: 0,
        changed: nextScale !== scale,
      };
    }
    return { nextScale: scale, nextLowStreak: 0, nextHighStreak: nextHigh, changed: false };
  }

  return { nextScale: scale, nextLowStreak: 0, nextHighStreak: 0, changed: false };
}

/** Lazily creates the EffectComposer post-processing pipeline for High quality. */
export function createMinePostComposer(opts: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  width: number;
  height: number;
}): {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  impactPass: ShaderPass;
} {
  const w = Math.max(1, opts.width);
  const h = Math.max(1, opts.height);
  const composer = new EffectComposer(opts.renderer);
  composer.addPass(new RenderPass(opts.scene, opts.camera));
  const bloomW = Math.max(1, Math.round(w * 0.5));
  const bloomH = Math.max(1, Math.round(h * 0.5));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(bloomW, bloomH), 0.12, 0.22, 0.9);
  bloomPass.enabled = true;
  composer.addPass(bloomPass);
  const impactPass = new ShaderPass(ImpactFrameShader);
  impactPass.enabled = false;
  composer.addPass(impactPass);
  composer.addPass(new OutputPass());
  return { composer, bloomPass, impactPass };
}

/** Initializes WebGLRenderer, optional High-tier EffectComposer passes, and primary scene lights. */
export function createMineRendererAndLights(opts: {
  mountEl: HTMLElement;
  scene: THREE.Scene;
  palette: MineWorldPalette;
  graphicsQuality: GraphicsQuality;
  baseCamPos: THREE.Vector3;
  lookAtPos: THREE.Vector3;
}): {
  viewportWidth: number;
  viewportHeight: number;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer | null;
  bloomPass: UnrealBloomPass | null;
  impactPass: ShaderPass | null;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
} {
  opts.scene.background = new THREE.Color(opts.palette.skyBottom);
  opts.scene.fog = new THREE.Fog(opts.palette.fogColor, 42, 105);

  const w = Math.max(1, opts.mountEl.clientWidth);
  const h = Math.max(1, opts.mountEl.clientHeight);
  const camera = new THREE.PerspectiveCamera(42, w / h, 1.0, 220);
  camera.position.copy(opts.baseCamPos);
  camera.lookAt(opts.lookAtPos);

  const isMobileTouch = isMobileTouchDevice();
  const renderer = new THREE.WebGLRenderer({ antialias: !isMobileTouch, powerPreference: 'high-performance' });
  const initialPreset = GRAPHICS_PRESETS[opts.graphicsQuality];
  renderer.setPixelRatio(computeEffectivePixelRatio(opts.graphicsQuality, window.devicePixelRatio || 1, isMobileTouch));
  renderer.setSize(w, h);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = initialPreset.shadowsEnabled;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = initialPreset.shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  opts.mountEl.appendChild(renderer.domElement);

  const postFx =
    opts.graphicsQuality === 'high'
      ? createMinePostComposer({ renderer, scene: opts.scene, camera, width: w, height: h })
      : null;

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4f6e, 1.18);
  opts.scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
  sunLight.position.set(11, 18, 12);
  sunLight.castShadow = initialPreset.shadowsEnabled;
  const shadowRes = isMobileTouch ? 512 : 1024;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 48;
  sunLight.shadow.camera.left = -14;
  sunLight.shadow.camera.right = 14;
  sunLight.shadow.camera.top = 12;
  sunLight.shadow.camera.bottom = -12;
  sunLight.shadow.bias = -0.0002;
  sunLight.shadow.normalBias = 0.035;
  opts.scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
  rimLight.position.set(-12, 8, -10);
  opts.scene.add(rimLight);

  return {
    viewportWidth: w,
    viewportHeight: h,
    camera,
    renderer,
    composer: postFx?.composer ?? null,
    bloomPass: postFx?.bloomPass ?? null,
    impactPass: postFx?.impactPass ?? null,
    hemiLight,
    sunLight,
    rimLight,
  };
}

export interface MinePostFxTimers {
  impactFrameCooldown: number;
  arenaDimCooldown: number;
  impactFrameTimer: number;
  speedLinesTimer: number;
  arenaDimTimer: number;
  arenaDimTarget: number;
  arenaDimCurrent: number;
}

/** Advances Sakuga impact-frame, arena dim, and bloom decay post-FX uniforms. */
export function stepMinePostFxAndDim(opts: {
  dtSec: number;
  nowMs: number;
  inMine: boolean;
  timers: MinePostFxTimers;
  impactPass?: ShaderPass | null;
  bloomPass?: UnrealBloomPass | null;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
}): void {
  const { dtSec, nowMs, inMine, timers } = opts;
  if (opts.impactPass) {
    opts.impactPass.uniforms.uTime.value = nowMs * 0.001;
  }
  if (timers.impactFrameCooldown > 0) timers.impactFrameCooldown = Math.max(0, timers.impactFrameCooldown - dtSec);
  if (timers.arenaDimCooldown > 0) timers.arenaDimCooldown = Math.max(0, timers.arenaDimCooldown - dtSec);
  if (timers.impactFrameTimer > 0) {
    timers.impactFrameTimer = Math.max(0, timers.impactFrameTimer - dtSec);
    if (timers.impactFrameTimer <= 0 && opts.impactPass) opts.impactPass.uniforms.uImpactStrength.value = 0;
  }
  if (timers.speedLinesTimer > 0) {
    timers.speedLinesTimer = Math.max(0, timers.speedLinesTimer - dtSec);
    if (timers.speedLinesTimer <= 0 && opts.impactPass) opts.impactPass.uniforms.uSpeedLines.value = 0;
  }
  if (timers.arenaDimTimer > 0) {
    timers.arenaDimTimer = Math.max(0, timers.arenaDimTimer - dtSec);
    if (timers.arenaDimTimer <= 0) timers.arenaDimTarget = 0;
  }
  const dimRate = timers.arenaDimTarget > timers.arenaDimCurrent ? 12 : 4.5;
  timers.arenaDimCurrent += (timers.arenaDimTarget - timers.arenaDimCurrent) * Math.min(1, dtSec * dimRate);
  if (inMine && (timers.arenaDimCurrent > 0.005 || timers.arenaDimTarget > 0)) {
    const k = 1 - timers.arenaDimCurrent * 0.52;
    opts.hemiLight.intensity = 1.18 * k;
    opts.sunLight.intensity = 1.85 * k;
  }
  if (opts.bloomPass) {
    opts.bloomPass.strength += (0.12 - opts.bloomPass.strength) * Math.min(1, dtSec * 7);
  }
  if (opts.impactPass) {
    opts.impactPass.enabled =
      opts.impactPass.uniforms.uImpactStrength.value > 0.01 ||
      opts.impactPass.uniforms.uSpeedLines.value > 0.01;
  }
}

/** Updates Overclock Fever emissive/rim visuals on the mine stage. */
export function applyMineOverclockVisual(ctx: {
  active: boolean;
  tier: 0 | OverclockTier;
  mode: SceneMode;
  activePalette: MineWorldPalette;
  weatherFx: WeatherFx3D;
  env?: MineEnvironment3D;
  pit?: OrePit3D;
  pedestals?: readonly PlotPedestal3D[];
  plotAttackController?: PlotAttackController3D;
  stageNeonMat: THREE.MeshStandardMaterial;
  stageHoloMat: THREE.MeshBasicMaterial;
  rimLight: THREE.DirectionalLight;
  applyWeatherAtmosphere: () => void;
}): void {
  const mineTier: 0 | OverclockTier = ctx.mode === 'mine' ? ctx.tier : 0;
  ctx.weatherFx.setFeverTier(mineTier);
  ctx.env?.setOverclockTier(mineTier);
  ctx.pit?.setOverclockTier(mineTier);
  ctx.pedestals?.forEach((p) => p.setOverclockTier(mineTier));
  ctx.plotAttackController?.setOverclockTier(ctx.tier);
  if (ctx.active) {
    const hex = ctx.tier === 3 ? 0x22d3ee : ctx.tier === 2 ? 0xfb7185 : 0xf59e0b;
    ctx.stageNeonMat.color.setHex(hex);
    ctx.stageNeonMat.emissive.setHex(hex);
    ctx.stageNeonMat.emissiveIntensity = ctx.tier === 3 ? 2.4 : ctx.tier === 2 ? 2.1 : 1.85;
    ctx.stageHoloMat.color.setHex(hex);
    ctx.rimLight.color.setHex(hex);
    ctx.rimLight.intensity = ctx.tier === 3 ? 1.55 : ctx.tier === 2 ? 1.4 : 1.25;
  } else {
    ctx.stageNeonMat.color.set(ctx.activePalette.crystalColor);
    ctx.stageNeonMat.emissive.set(ctx.activePalette.crystalColor);
    ctx.stageNeonMat.emissiveIntensity = 1.15;
    ctx.stageHoloMat.color.set(ctx.activePalette.crystalColor);
    ctx.rimLight.intensity = 0.72;
    ctx.applyWeatherAtmosphere();
  }
}

/** Applies graphics quality preset across renderer, shadows, weather, arenas, and textures. */
export function applyMineGraphicsQuality(ctx: {
  quality: GraphicsQuality;
  anisoCap: number;
  adaptiveDprScale?: number;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  bloomPass?: UnrealBloomPass | null;
  sunLight: THREE.DirectionalLight;
  weatherFx: WeatherFx3D;
  env: MineEnvironment3D;
  pit: OrePit3D;
  shopWorld?: import('./ShopWorld3D').ShopWorld3D | null;
  towerArena: TowerArena3D | null;
  omegaArena: OmegaArena3D | null;
  riftArena?: RiftArena3D | null;
  pedestals: PlotPedestal3D[];
  plotAttackController: PlotAttackController3D;
}): void {
  const low = ctx.quality === 'low';
  const preset = GRAPHICS_PRESETS[ctx.quality];
  const dprScale = ctx.adaptiveDprScale ?? 1;
  const baseDpr = computeEffectivePixelRatio(ctx.quality);
  ctx.renderer.setPixelRatio(Math.max(0.65, baseDpr * dprScale));
  ctx.renderer.shadowMap.enabled = preset.shadowsEnabled;
  ctx.renderer.shadowMap.autoUpdate = false;
  ctx.renderer.shadowMap.type = THREE.PCFShadowMap;
  const shadowRes = isMobileTouchDevice() ? 512 : 1024;
  if (ctx.sunLight.shadow.mapSize.x !== shadowRes || ctx.sunLight.shadow.mapSize.y !== shadowRes) {
    ctx.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    ctx.sunLight.shadow.map?.dispose();
    ctx.sunLight.shadow.map = null;
  }
  ctx.sunLight.castShadow = preset.shadowsEnabled;
  ctx.renderer.shadowMap.needsUpdate = preset.shadowsEnabled;
  if (ctx.bloomPass) {
    ctx.bloomPass.enabled = ctx.quality === 'high';
  }
  // Disable sky weather rain/snow particle system across presets to maximize FPS
  ctx.weatherFx.setQualityScale(0);
  ctx.env.setLowQuality(low);
  ctx.pit.setLowQuality(low);
  ctx.shopWorld?.setLowQuality(low);
  ctx.towerArena?.setLowQuality(low);
  ctx.omegaArena?.setLowQuality(low);
  ctx.riftArena?.setLowQuality(low);
  for (let i = 0; i < ctx.pedestals.length; i++) {
    ctx.pedestals[i].setLowQuality(low);
  }
  ctx.plotAttackController.setLowQuality(low);
  configureSceneTextureSharpness(ctx.renderer, ctx.scene, ctx.anisoCap);
}
