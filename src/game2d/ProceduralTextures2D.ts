import { Texture } from 'pixi.js';
import type { MineWorldPalette } from '../game/WorldPalettes';

const canvasTexCache = new Map<string, Texture>();

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function getOrCreateTexture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): Texture {
  const existing = canvasTexCache.get(key);
  if (existing) return existing;
  const created = makeCanvas(w, h);
  if (!created) return Texture.EMPTY;
  draw(created.ctx, w, h);
  const tex = Texture.from(created.canvas);
  tex.source.scaleMode = 'linear';
  canvasTexCache.set(key, tex);
  return tex;
}

/** Soft white radial glow disc suitable for additive sprite tinting. */
export function getGlowDiscTexture(): Texture {
  return getOrCreateTexture('glow-disc', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Diagonal soft volumetric god-ray cone texture. */
export function getGodRayTexture(): Texture {
  return getOrCreateTexture('god-ray', 256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.35, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w * 0.96, h);
    ctx.lineTo(w * 0.04, h);
    ctx.closePath();
    ctx.fill();
  });
}

/** Soft outer screen vignette texture for atmospheric framing. */
export function getVignetteTexture(): Texture {
  return getOrCreateTexture('vignette', 512, 288, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.24, w * 0.5, h * 0.5, w * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.65, 'rgba(4,6,14,0.18)');
    g.addColorStop(1, 'rgba(2,4,12,0.72)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Multi-stop sky backdrop texture tuned to avoid clashing details behind 2D sprites. */
export function getWorldSkyTexture(palette: MineWorldPalette): Texture {
  const key = `sky|${palette.skyTop}|${palette.skyBottom}|${palette.fogColor}|${palette.crystalColor}`;
  return getOrCreateTexture(key, 640, 360, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, palette.skyTop);
    g.addColorStop(0.6, palette.skyBottom);
    g.addColorStop(1, palette.fogColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Soft atmospheric horizon glow
    const hg = ctx.createRadialGradient(w * 0.62, h * 0.65, 10, w * 0.62, h * 0.65, w * 0.55);
    hg.addColorStop(0, `${palette.crystalColor}44`);
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Textured stone & mineral-vein floor slab with rocky bevel depth. */
export function getStoneDeckTexture(palette: MineWorldPalette): Texture {
  const key = `deck|${palette.pitFloorColor}|${palette.cliffColor}|${palette.crystalColor}`;
  return getOrCreateTexture(key, 512, 256, (ctx, w, h) => {
    // Base stone gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, palette.pitFloorColor);
    g.addColorStop(0.7, palette.rockColor);
    g.addColorStop(1, palette.cliffColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle stratified stone flagstones
    ctx.strokeStyle = 'rgba(10, 15, 30, 0.28)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 6; row++) {
      const y = 18 + row * 38;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) {
        ctx.lineTo(x, y + ((x / 64 + row) % 2 === 0 ? 4 : -4));
      }
      ctx.stroke();

      for (let col = 0; col < 8; col++) {
        const vx = col * 64 + (row % 2) * 32;
        ctx.beginPath();
        ctx.moveTo(vx, y);
        ctx.lineTo(vx + ((row % 3) - 1) * 6, y + 38);
        ctx.stroke();
      }
    }

    // Subtle mineral speckles & glowing crystal veins
    for (let i = 0; i < 65; i++) {
      const px = (i * 79) % w;
      const py = (i * 43) % h;
      ctx.fillStyle = i % 5 === 0 ? `${palette.crystalColor}55` : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.arc(px, py, i % 5 === 0 ? 2.5 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top-down ambient shading to embed the floor into the scene
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(4,8,20,0.45)');
    shade.addColorStop(0.22, 'rgba(4,8,20,0.08)');
    shade.addColorStop(0.82, 'rgba(4,8,20,0.18)');
    shade.addColorStop(1, 'rgba(2,4,12,0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Cyber colosseum / city plaza gridded floor texture. */
export function getCyberGridDeckTexture(accentHex: string, baseHex = '#10182d'): Texture {
  const key = `cyber-deck|${accentHex}|${baseHex}`;
  return getOrCreateTexture(key, 512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, baseHex);
    g.addColorStop(1, '#060914');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Perspective converging grid lines
    ctx.strokeStyle = `${accentHex}38`;
    ctx.lineWidth = 1.5;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * 28, 0);
      ctx.lineTo(w * 0.5 + i * 84, h);
      ctx.stroke();
    }
    for (let r = 1; r <= 7; r++) {
      const t = (r / 7) ** 1.45;
      const y = t * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
}

/** Back rim + dark pit cavity of a rock socket so ores look embedded into the ground. */
export function getCraterSocketBackTexture(): Texture {
  return getOrCreateTexture('crater-back', 160, 72, (ctx, w, h) => {
    // Dark recessed hole
    ctx.fillStyle = 'rgba(4, 7, 16, 0.88)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.56, w * 0.43, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back rock rim chunks
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    const chunks: readonly [number, number, number, number][] = [
      [w * 0.24, h * 0.36, 18, 9],
      [w * 0.5, h * 0.28, 22, 10],
      [w * 0.76, h * 0.37, 17, 9],
    ];
    for (const [cx, cy, rx, ry] of chunks) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });
}

/** Front rock collar lip drawn in front of the ore's base for true depth occlusion. */
export function getCraterSocketFrontTexture(): Texture {
  return getOrCreateTexture('crater-front', 160, 56, (ctx, w, h) => {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    const pebbles: readonly [number, number, number, number, string][] = [
      [w * 0.22, h * 0.55, 16, 9, '#475569'],
      [w * 0.41, h * 0.68, 19, 10, '#64748b'],
      [w * 0.61, h * 0.66, 17, 9, '#475569'],
      [w * 0.79, h * 0.53, 15, 8, '#334155'],
    ];
    for (const [px, py, rx, ry, fill] of pebbles) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });
}

/**
 * Standing Dimensional Rift Portal Gate placeholder texture (`256x288`).
 * Anchored cleanly at bottom-center (`0.5, 0.92`) so a custom PNG/WebP artwork
 * with transparent background can swap straight into `MineStage2D`.
 */
export function getRiftPortalGateTexture(isOpen: boolean): Texture {
  const key = `rift-portal-gate|${isOpen ? 'open' : 'closed'}`;
  return getOrCreateTexture(key, 256, 288, (ctx, w) => {
    const cx = w * 0.5;
    const portalCy = 150;
    const rimPrimary = isOpen ? '#c084fc' : '#64748b';
    const rimAccent = isOpen ? '#67e8f9' : '#475569';
    const stoneDark = '#15192e';
    const stoneMid = '#262e4f';
    const stoneLight = '#3c4774';

    // 1. Inner dimensional doorway cavity
    const portalGrad = ctx.createRadialGradient(cx, portalCy, 6, cx, portalCy, 82);
    if (isOpen) {
      portalGrad.addColorStop(0, '#fdf4ff');
      portalGrad.addColorStop(0.24, '#c084fc');
      portalGrad.addColorStop(0.58, '#6d28d9');
      portalGrad.addColorStop(1, '#090418');
    } else {
      portalGrad.addColorStop(0, '#312e81');
      portalGrad.addColorStop(0.5, '#171436');
      portalGrad.addColorStop(1, '#060412');
    }
    ctx.fillStyle = portalGrad;
    ctx.beginPath();
    ctx.ellipse(cx, portalCy, 52, 78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner energy ripples / star motes inside doorway
    ctx.strokeStyle = isOpen ? 'rgba(103, 232, 249, 0.65)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = isOpen ? 2.4 : 1.5;
    for (const scale of [0.82, 0.56]) {
      ctx.beginPath();
      ctx.ellipse(cx, portalCy, 50 * scale, 76 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isOpen) {
      const stars: readonly [number, number, number][] = [
        [cx - 20, portalCy - 32, 2.4],
        [cx + 22, portalCy - 18, 2.0],
        [cx - 14, portalCy + 24, 2.2],
        [cx + 18, portalCy + 34, 1.8],
      ];
      ctx.fillStyle = '#e0f2fe';
      for (const [sx, sy, sr] of stars) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Stepped stone threshold plinth
    const drawStoneRect = (x: number, y: number, rw: number, rh: number, r: number, fill: string): void => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#090d1b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, rw, rh, r);
      ctx.fill();
      ctx.stroke();
    };
    drawStoneRect(cx - 102, 248, 204, 24, 8, stoneDark);
    drawStoneRect(cx - 88, 228, 176, 26, 7, stoneMid);

    // 3. Carved stone archway surround + twin pillars
    ctx.strokeStyle = '#090d1b';
    ctx.lineWidth = 4.5;
    ctx.fillStyle = stoneMid;
    ctx.beginPath();
    // Outer silhouette arch
    ctx.moveTo(cx - 82, 230);
    ctx.lineTo(cx - 82, 138);
    ctx.bezierCurveTo(cx - 82, 46, cx + 82, 46, cx + 82, 138);
    ctx.lineTo(cx + 82, 230);
    // Cut inner doorway counter-clockwise
    ctx.lineTo(cx + 50, 230);
    ctx.lineTo(cx + 50, 144);
    ctx.bezierCurveTo(cx + 50, 82, cx - 50, 82, cx - 50, 144);
    ctx.lineTo(cx - 50, 230);
    ctx.closePath();
    ctx.fill('evenodd');
    ctx.stroke();

    // Inner glowing rim border along the arch opening
    ctx.strokeStyle = rimPrimary;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 52, 228);
    ctx.lineTo(cx - 52, 144);
    ctx.bezierCurveTo(cx - 52, 80, cx + 52, 80, cx + 52, 144);
    ctx.lineTo(cx + 52, 228);
    ctx.stroke();

    // Pillar blocks & horn buttresses
    drawStoneRect(cx - 90, 186, 42, 44, 6, stoneLight);
    drawStoneRect(cx + 48, 186, 42, 44, 6, stoneLight);
    drawStoneRect(cx - 90, 128, 36, 20, 5, stoneLight);
    drawStoneRect(cx + 54, 128, 36, 20, 5, stoneLight);

    // Glowing vertical runes on left & right pillars
    ctx.strokeStyle = rimAccent;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const px of [cx - 69, cx + 69]) {
      ctx.beginPath();
      ctx.moveTo(px, 156);
      ctx.lineTo(px, 178);
      ctx.moveTo(px - 6, 164);
      ctx.lineTo(px + 6, 170);
      ctx.stroke();
    }

    // 4. Keystone crown + crystal emblem at apex
    drawStoneRect(cx - 34, 34, 68, 40, 10, stoneLight);
    ctx.fillStyle = isOpen ? '#e879f9' : '#64748b';
    ctx.strokeStyle = '#090d1b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, 24);
    ctx.lineTo(cx + 16, 48);
    ctx.lineTo(cx, 72);
    ctx.lineTo(cx - 16, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Facet highlight on apex crystal
    ctx.fillStyle = isOpen ? '#fae8ff' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(cx, 30);
    ctx.lineTo(cx + 7, 48);
    ctx.lineTo(cx, 54);
    ctx.lineTo(cx - 7, 48);
    ctx.closePath();
    ctx.fill();

    // Glowing energy seam on threshold step
    ctx.fillStyle = rimAccent;
    ctx.globalAlpha = isOpen ? 0.85 : 0.25;
    ctx.fillRect(cx - 48, 226, 96, 4);
    ctx.globalAlpha = 1;
  });
}

/** Crisp white disc texture (`16x16`) tinted & scaled by pooled weather particle sprites. */
export function getWeatherParticleDiscTexture(): Texture {
  return getOrCreateTexture('weather-particle-disc', 16, 16, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, 8, 7, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Angled white rain streak texture (`8x18`) tinted by pooled weather particle sprites. */
export function getWeatherRainStreakTexture(): Texture {
  return getOrCreateTexture('weather-rain-streak', 8, 18, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 1.5);
    ctx.lineTo(2, 15.5);
    ctx.stroke();
  });
}
