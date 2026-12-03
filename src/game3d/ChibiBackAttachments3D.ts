import * as THREE from 'three';
import { assetUrl } from '../game/AssetUrl';
import type { ChibiAnimState, ChibiDef, ChibiRarity } from './ChibiCatalog';
import { createAbyssalGreatswordGeometry, createEnergyWeaponMaterial } from './MeshFx3D';
import { applySharpSpriteTexture, isMobileTouchDevice } from './MeshHelpers3D';
import { createLeviathanHydroFinGeometry } from './skills/abyssalLeviathanSkillVfx3D';

export interface RoninFanKatanaSlot {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotZ: number;
  outX: number;
  outY: number;
  phase: number;
}

export interface ChibiBackAttachmentHandle {
  omegaAuraGroup: THREE.Group | null;
  omegaAuraMat: THREE.ShaderMaterial | null;
  omegaAuraGeo: THREE.BufferGeometry | null;
  omegaHaloMesh: THREE.Mesh | null;
  omegaOrbitKatanas: THREE.Mesh[];
  roninFanKatanas: RoninFanKatanaSlot[];
  twinWingMeshes: THREE.Mesh[];
  twinGearMeshes: THREE.Mesh[];
  twinCustomMats: THREE.ShaderMaterial[];
  twinCustomGeos: THREE.BufferGeometry[];
  omegaHandPivot: THREE.Group | null;
  omegaHandWeaponMesh: THREE.Mesh | null;
  omegaHandWeaponMat: THREE.ShaderMaterial | null;
  omegaHandWeaponGeo: THREE.BufferGeometry | null;
  tierRarity: ChibiRarity | null;
}

export function createChibiBackAttachments(
  defId: string,
  spriteHeight: number,
  _spritePivot: THREE.Group,
  blitzHeroPivot: THREE.Group,
  _rarity?: ChibiRarity,
  _accentColor?: string
): ChibiBackAttachmentHandle {
  const handle: ChibiBackAttachmentHandle = {
    omegaAuraGroup: null,
    omegaAuraMat: null,
    omegaAuraGeo: null,
    omegaHaloMesh: null,
    omegaOrbitKatanas: [],
    roninFanKatanas: [],
    twinWingMeshes: [],
    twinGearMeshes: [],
    twinCustomMats: [],
    twinCustomGeos: [],
    omegaHandPivot: null,
    omegaHandWeaponMesh: null,
    omegaHandWeaponMat: null,
    omegaHandWeaponGeo: null,
    tierRarity: null,
  };

  if (defId === 'obsidian-sovereign') {
    handle.omegaHandPivot = new THREE.Group();
    handle.omegaHandPivot.position.set(0.22, spriteHeight * 0.52, 0.16);
    handle.omegaHandWeaponMat = createEnergyWeaponMaterial();
    handle.omegaHandWeaponMat.uniforms.uColor.value.set('#64748b');
    handle.omegaHandWeaponMat.uniforms.uCoreColor.value.set('#ffffff');
    handle.omegaHandWeaponGeo = createAbyssalGreatswordGeometry();
    handle.omegaHandWeaponMesh = new THREE.Mesh(handle.omegaHandWeaponGeo, handle.omegaHandWeaponMat);
    handle.omegaHandPivot.add(handle.omegaHandWeaponMesh);
    handle.omegaHandPivot.visible = false;
    blitzHeroPivot.add(handle.omegaHandPivot);
  } else if (defId === 'abyssal-leviathan') {
    handle.omegaHandPivot = new THREE.Group();
    handle.omegaHandPivot.position.set(0.22, spriteHeight * 0.52, 0.16);
    handle.omegaHandWeaponMat = createEnergyWeaponMaterial();
    handle.omegaHandWeaponMat.uniforms.uColor.value.set('#06b6d4');
    handle.omegaHandWeaponMat.uniforms.uCoreColor.value.set('#ecfeff');
    handle.omegaHandWeaponGeo = createLeviathanHydroFinGeometry();
    handle.omegaHandWeaponMesh = new THREE.Mesh(handle.omegaHandWeaponGeo, handle.omegaHandWeaponMat);
    handle.omegaHandWeaponMesh.scale.setScalar(1.08);
    handle.omegaHandPivot.add(handle.omegaHandWeaponMesh);
    handle.omegaHandPivot.visible = false;
    blitzHeroPivot.add(handle.omegaHandPivot);
  }

  return handle;
}

export function updateOmegaHandBlitzWeapon(
  handle: ChibiBackAttachmentHandle,
  bp: number,
  elapsed: number,
  handFace: 1 | -1,
  currentSpriteHeight: number
): void {
  if (!handle.omegaHandPivot || !handle.omegaHandWeaponMesh || !handle.omegaHandWeaponMat) return;
  let showHand = false;
  let swScale = 1.0;
  let rx = 0.7;
  let ry = 0.2;
  let rz = 0;

  if (bp >= 0.05 && bp < 0.19) {
    showHand = true;
    const k = (bp - 0.05) / 0.14;
    swScale = 0.95;
    rz = 1.6 - 3.3 * (k * k);
  } else if (bp >= 0.19 && bp < 0.32) {
    showHand = true;
    const k = (bp - 0.19) / 0.13;
    swScale = 1.02;
    ry = -0.2;
    rz = -1.6 + 3.3 * (k * k);
  } else if (bp >= 0.32 && bp < 0.44) {
    showHand = true;
    const k = (bp - 0.32) / 0.12;
    swScale = 1.12;
    rx = 0.4;
    rz = -1.4 + 3.4 * (k * k);
  } else if (bp >= 0.44 && bp < 0.72) {
    showHand = true;
    swScale = 1.75;
    rx = 0.15;
    ry = 0.12;
    if (bp < 0.56) {
      rz = 2.35;
    } else {
      const k = Math.min(1, (bp - 0.56) / 0.12);
      rz = 2.35 - 4.0 * (k * k);
    }
  }

  handle.omegaHandPivot.visible = showHand;
  if (showHand) {
    handle.omegaHandPivot.position.set(handFace * 0.22, currentSpriteHeight * 0.54, 0.16);
    handle.omegaHandPivot.rotation.set(rx, ry, rz);
    handle.omegaHandWeaponMesh.scale.setScalar(swScale);
    handle.omegaHandWeaponMat.uniforms.uTime.value = elapsed;
    handle.omegaHandWeaponMat.uniforms.uOpacity.value = bp > 0.68 ? Math.max(0, 1 - (bp - 0.68) / 0.04) : 1.0;
  }
}

export function stepChibiAttackComboKinematics(
  p: number,
  attackComboStep: number,
  facing: 1 | -1
): { posX: number; posY: number; rotZ: number; scaleX: number; scaleY: number; shadowScale: number } {
  if (attackComboStep === 1) {
    if (p < 0.18) {
      const k = p / 0.18;
      const ease = k * k;
      return {
        posX: -facing * 0.13 * ease,
        posY: 0.01 * ease,
        rotZ: facing * 0.14 * ease,
        scaleY: 1 - 0.06 * ease,
        scaleX: 1 + 0.05 * ease,
        shadowScale: 1.04,
      };
    }
    if (p < 0.44) {
      const k = (p - 0.18) / 0.26;
      const snap = 1 - (1 - k) * (1 - k);
      const arc = Math.sin(k * Math.PI);
      return {
        posX: facing * (-0.13 + 0.34 * snap),
        posY: 0.01 + 0.06 * arc,
        rotZ: facing * (0.14 - 0.38 * snap),
        scaleY: 0.94 + 0.08 * arc,
        scaleX: 1.05 + 0.06 * arc,
        shadowScale: 1.1,
      };
    }
    const k = (p - 0.44) / 0.56;
    const rem = 1 - (1 - Math.pow(1 - k, 3));
    return {
      posX: facing * 0.21 * rem,
      posY: 0.015 * rem,
      rotZ: -facing * 0.24 * rem,
      scaleY: 1 + 0.025 * rem,
      scaleX: 1 - 0.02 * rem,
      shadowScale: 1.07 - 0.05 * (1 - rem),
    };
  }
  if (attackComboStep === 2) {
    if (p < 0.22) {
      const k = p / 0.22;
      const ease = k * k;
      return {
        posX: -facing * 0.14 * ease,
        posY: 0,
        rotZ: facing * 0.2 * ease,
        scaleY: 1 - 0.1 * ease,
        scaleX: 1 + 0.08 * ease,
        shadowScale: 1.06,
      };
    }
    if (p < 0.48) {
      const k = (p - 0.22) / 0.26;
      const snap = 1 - (1 - k) * (1 - k);
      const arc = Math.sin(k * Math.PI);
      return {
        posX: facing * (-0.14 + 0.36 * snap),
        posY: 0.19 * arc,
        rotZ: facing * (0.2 - 0.48 * snap),
        scaleY: 0.9 + 0.2 * arc,
        scaleX: 1.08 - 0.11 * arc,
        shadowScale: 1.02 - 0.12 * arc,
      };
    }
    const k = (p - 0.48) / 0.52;
    const rem = 1 - (1 - Math.pow(1 - k, 3));
    const landing = Math.sin(Math.min(1, k * 2.2) * Math.PI);
    return {
      posX: facing * 0.22 * rem,
      posY: 0.02 * rem,
      rotZ: -facing * 0.28 * rem,
      scaleY: 1 - 0.05 * landing + 0.03 * rem,
      scaleX: 1 + 0.04 * landing,
      shadowScale: 1.1 - 0.08 * (1 - rem),
    };
  }
  if (p < 0.2) {
    const k = p / 0.2;
    const ease = k * k;
    return {
      posX: -facing * 0.11 * ease,
      posY: 0.02 * ease,
      rotZ: facing * 0.16 * ease,
      scaleY: 1 - 0.04 * ease,
      scaleX: 1 + 0.03 * ease,
      shadowScale: 1.02,
    };
  }
  if (p < 0.44) {
    const k = (p - 0.2) / 0.24;
    const snap = 1 - (1 - k) * (1 - k);
    const arc = Math.sin(k * Math.PI);
    return {
      posX: facing * (-0.11 + 0.27 * snap),
      posY: 0.02 + 0.1 * arc,
      rotZ: facing * (0.16 - 0.4 * snap),
      scaleY: 0.96 + 0.12 * arc,
      scaleX: 1.03 - 0.07 * arc,
      shadowScale: 1.08,
    };
  }
  const k = (p - 0.44) / 0.56;
  const settle = 1 - Math.pow(1 - k, 3);
  const rem = 1 - settle;
  return {
    posX: facing * 0.16 * rem,
    posY: 0.02 * rem,
    rotZ: -facing * 0.24 * rem,
    scaleY: 1 + 0.03 * rem,
    scaleX: 1 - 0.015 * rem,
    shadowScale: 1.06 - 0.05 * settle,
  };
}

export interface LoadedPoseMeta {
  texture: THREE.Texture;
  pixelWidth: number;
  pixelHeight: number;
  topTrimRatio: number;
}

const poseCache = new Map<string, Promise<LoadedPoseMeta>>();
const textureLoader = new THREE.TextureLoader();
let contactShadowTex: THREE.CanvasTexture | null | undefined;

export function getSoftContactShadowTexture(): THREE.CanvasTexture | null {
  if (contactShadowTex !== undefined) return contactShadowTex;
  if (typeof document === 'undefined') {
    contactShadowTex = null;
    return null;
  }
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    contactShadowTex = null;
    return null;
  }
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.4, 'rgba(2, 6, 23, 0.44)');
  grad.addColorStop(0.74, 'rgba(2, 6, 23, 0.14)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  contactShadowTex = tex;
  return tex;
}

let trimScratchCanvas: HTMLCanvasElement | null = null;
let trimScratchCtx: CanvasRenderingContext2D | null = null;
const topTrimRatioCache = new Map<string, number>();

function measureTopTrimRatio(img: HTMLImageElement, cacheUrl?: string): number {
  if (cacheUrl && topTrimRatioCache.has(cacheUrl)) {
    return topTrimRatioCache.get(cacheUrl)!;
  }
  if (typeof document === 'undefined' || !img.width || !img.height) return 0;
  // Avoid synchronous canvas GPU->CPU readback stall during mobile pose streaming
  if (isMobileTouchDevice()) {
    const mobileDefaultTrim = 0.06;
    if (cacheUrl) topTrimRatioCache.set(cacheUrl, mobileDefaultTrim);
    return mobileDefaultTrim;
  }
  try {
    const sw = Math.min(64, img.width);
    const sh = Math.min(64, img.height);
    if (!trimScratchCanvas) {
      trimScratchCanvas = document.createElement('canvas');
      trimScratchCanvas.width = 64;
      trimScratchCanvas.height = 64;
      trimScratchCtx = trimScratchCanvas.getContext('2d', { willReadFrequently: true });
    }
    const ctx = trimScratchCtx;
    if (!ctx) return 0;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    for (let y = 0; y < sh; y++) {
      const rowOffset = y * sw * 4;
      for (let x = 0; x < sw; x++) {
        if (data[rowOffset + x * 4 + 3] > 20) {
          const ratio = Math.min(0.45, Math.max(0, y / sh));
          if (cacheUrl) topTrimRatioCache.set(cacheUrl, ratio);
          return ratio;
        }
      }
    }
  } catch {
    // Fallback cleanly when canvas pixel readback is unavailable
  }
  if (cacheUrl) topTrimRatioCache.set(cacheUrl, 0);
  return 0;
}

export function loadPoseMeta(url: string, smoothFilter = false): Promise<LoadedPoseMeta> {
  const resolved = assetUrl(url);
  const cacheKey = `${resolved}|${smoothFilter ? 'smooth' : 'pixel'}`;
  const cached = poseCache.get(cacheKey);
  if (cached) return cached;

  const promise = new Promise<LoadedPoseMeta>((resolve, reject) => {
    textureLoader.load(
      resolved,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        applySharpSpriteTexture(tex, !smoothFilter);

        const img = tex.image as HTMLImageElement;
        resolve({
          texture: tex,
          pixelWidth: img.width,
          pixelHeight: img.height,
          topTrimRatio: measureTopTrimRatio(img, resolved),
        });
      },
      undefined,
      (err) => reject(err)
    );
  });

  poseCache.set(cacheKey, promise);
  return promise;
}

export function stateToPoseUrl(def: ChibiDef, state: ChibiAnimState): string {
  if (state === 'dash') return def.poses.walk;
  if (state === 'attack') return def.poses.attack;
  if (state === 'aura') return def.poses.pose;
  return def.poses.idle;
}

export function disposeChibiBackAttachments(handle: ChibiBackAttachmentHandle): void {
  handle.omegaAuraGeo?.dispose();
  handle.omegaAuraMat?.dispose();
  for (let i = 0; i < handle.twinCustomMats.length; i++) {
    handle.twinCustomMats[i].dispose();
  }
  for (let i = 0; i < handle.twinCustomGeos.length; i++) {
    handle.twinCustomGeos[i].dispose();
  }
  handle.omegaHandWeaponGeo?.dispose();
  handle.omegaHandWeaponMat?.dispose();
}
