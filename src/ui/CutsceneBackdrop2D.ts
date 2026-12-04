interface BackdropParticle {
  angle: number;
  dist: number;
  speed: number;
  size: number;
  isPrimary: boolean;
}

/**
 * Lightweight 2D Canvas backdrop for fullscreen summon/forge cutscenes,
 * replacing Three.js WebGLRenderer + GLSL shaders with zero WebGL context overhead.
 */
export class CutsceneBackdrop2D {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly particles: BackdropParticle[] = [];
  private readonly colorA: string;
  private readonly colorB: string;
  private readonly bgColor: string;
  private readonly impactAtSec: number;
  private readonly colorPopAtSec: number;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  constructor(
    parent: HTMLElement,
    opts: {
      colorA: string;
      colorB: string;
      bgColor?: string;
      impactAtSec?: number;
      colorPopAtSec?: number;
      dpr?: number;
    }
  ) {
    this.colorA = opts.colorA;
    this.colorB = opts.colorB;
    this.bgColor = opts.bgColor ?? '#06030a';
    this.impactAtSec = opts.impactAtSec ?? 1.05;
    this.colorPopAtSec = opts.colorPopAtSec ?? 1.62;
    this.dpr = opts.dpr ?? 1;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'absolute inset-0 w-full h-full pointer-events-none';
    this.ctx = this.canvas.getContext('2d');
    parent.appendChild(this.canvas);

    for (let i = 0; i < 42; i++) {
      this.particles.push({
        angle: (i / 42) * Math.PI * 2 + (i % 3) * 0.21,
        dist: 0.15 + ((i * 37) % 100) / 110,
        speed: 0.35 + ((i * 19) % 45) / 50,
        size: 2 + (i % 4) * 1.4,
        isPrimary: i % 2 === 0,
      });
    }

    this.resizeIfNeeded(this.dpr);
  }

  public resizeIfNeeded(dpr: number): void {
    if (typeof window === 'undefined') return;
    const w = Math.max(320, window.innerWidth || 1280);
    const h = Math.max(240, window.innerHeight || 720);
    const safeDpr = Math.max(0.75, Math.min(2, dpr || 1));
    const targetW = Math.round(w * safeDpr);
    const targetH = Math.round(h * safeDpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.width = w;
      this.height = h;
      this.dpr = safeDpr;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  public render(elapsedSec: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = this.bgColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial energy glow
    const pulse = 0.85 + Math.sin(elapsedSec * 4.5) * 0.15;
    const popFactor = elapsedSec >= this.colorPopAtSec ? 1.2 : elapsedSec >= this.impactAtSec ? 0.9 : 0.6;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR * 0.72 * pulse);
    grad.addColorStop(0, this.colorB);
    grad.addColorStop(0.28, this.colorA);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.28 * popFactor;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // Rotating starburst rays
    const rayCount = 16;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsedSec * 0.35);
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(maxR, -18);
      ctx.lineTo(maxR, 18);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? this.colorA : this.colorB;
      ctx.globalAlpha = (i % 2 === 0 ? 0.08 : 0.05) * popFactor;
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Expanding shockwave ring on impact
    if (elapsedSec >= this.impactAtSec && elapsedSec <= this.impactAtSec + 0.9) {
      const t = (elapsedSec - this.impactAtSec) / 0.9;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(12, maxR * 0.85 * t), 0, Math.PI * 2);
      ctx.strokeStyle = this.colorB;
      ctx.lineWidth = Math.max(1.5, 10 * (1 - t));
      ctx.globalAlpha = (1 - t) * 0.65;
      ctx.stroke();
      ctx.restore();
    }

    // Converging / orbiting energy particles
    ctx.save();
    for (const p of this.particles) {
      const loopDist =
        elapsedSec < this.impactAtSec
          ? Math.max(0.04, p.dist - elapsedSec * p.speed * 0.45)
          : ((p.dist + elapsedSec * p.speed * 0.35) % 1.0);
      const r = loopDist * maxR * 0.65;
      const a = p.angle + elapsedSec * p.speed * 0.9;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      ctx.fillStyle = p.isPrimary ? this.colorA : this.colorB;
      ctx.globalAlpha = 0.72 * (1 - loopDist * 0.55);
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public dispose(): void {
    this.canvas.remove();
  }
}
