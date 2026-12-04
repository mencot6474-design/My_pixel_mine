import { Container, Sprite } from 'pixi.js';
import type { OverclockTier } from '../game/OverclockDomain';
import type { WeatherId } from '../game/WeatherData';
import { VIRTUAL_STAGE_H, VIRTUAL_STAGE_W } from './PixiAppHost';
import { getWeatherParticleDiscTexture, getWeatherRainStreakTexture } from './ProceduralTextures2D';

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

const MAX_WEATHER_PARTICLES = 64;

/**
 * Lightweight pooled 2D PixiJS v8 weather & Fever particle layer.
 * Uses pre-allocated Sprites over cached textures so zero Graphics geometry is rebuilt per frame.
 */
export class WeatherFx2D {
  public readonly root = new Container();
  private readonly particles: WeatherParticle[] = [];
  private readonly sprites: Sprite[] = [];
  private weatherId: WeatherId = 'light_rain';
  private feverTier: 0 | OverclockTier = 0;
  private qualityScale = 1;

  constructor() {
    this.root.eventMode = 'none';
    for (let i = 0; i < MAX_WEATHER_PARTICLES; i++) {
      this.particles.push({
        x: Math.random() * VIRTUAL_STAGE_W,
        y: Math.random() * VIRTUAL_STAGE_H,
        vx: -40,
        vy: 360,
        size: 2.5,
        alpha: 0.45,
      });
      const sprite = new Sprite();
      sprite.anchor.set(0.5);
      sprite.eventMode = 'none';
      sprite.visible = false;
      this.sprites.push(sprite);
      this.root.addChild(sprite);
    }
    this.reseedVelocities();
  }

  public setWeather(weatherId: WeatherId): void {
    if (this.weatherId === weatherId) return;
    this.weatherId = weatherId;
    this.reseedVelocities();
  }

  public setFeverTier(tier: 0 | OverclockTier): void {
    this.feverTier = tier;
  }

  public setQualityScale(scale: number): void {
    this.qualityScale = Math.max(0, Math.min(1, scale));
    this.root.visible = this.qualityScale > 0 || this.feverTier > 0;
  }

  private reseedVelocities(): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (this.weatherId === 'snow_rain') {
        p.vx = -25 + (i % 5) * 10;
        p.vy = 95 + (i % 7) * 14;
        p.size = 2.4 + (i % 3);
        p.alpha = 0.65;
      } else if (this.weatherId === 'bloodmoon' || this.weatherId === 'void') {
        p.vx = ((i % 7) - 3) * 18;
        p.vy = -55 - (i % 5) * 14;
        p.size = 2.2 + (i % 3) * 0.9;
        p.alpha = 0.55;
      } else if (this.weatherId === 'celestial') {
        p.vx = ((i % 5) - 2) * 24;
        p.vy = -35 + ((i % 4) - 1.5) * 20;
        p.size = 2.6 + (i % 3);
        p.alpha = 0.7;
      } else {
        p.vx = -80 - (i % 4) * 12;
        p.vy = 460 + (i % 6) * 30;
        p.size = 2;
        p.alpha = 0.42;
      }
    }
  }

  public update(dtSec: number): void {
    const activeCount =
      this.feverTier > 0
        ? MAX_WEATHER_PARTICLES
        : Math.round(MAX_WEATHER_PARTICLES * this.qualityScale);

    if (activeCount <= 0) {
      for (let i = 0; i < this.sprites.length; i++) {
        if (this.sprites[i].visible) this.sprites[i].visible = false;
      }
      return;
    }

    const color =
      this.feverTier === 3
        ? 0x22d3ee
        : this.feverTier === 2
          ? 0xfb7185
          : this.feverTier === 1
            ? 0xf59e0b
            : this.weatherId === 'bloodmoon'
              ? 0xf43f5e
              : this.weatherId === 'void'
                ? 0xc084fc
                : this.weatherId === 'celestial'
                  ? 0xfde047
                  : this.weatherId === 'snow_rain'
                    ? 0xe0f2fe
                    : 0x7dd3fc;

    const isStreak = this.weatherId === 'light_rain' && this.feverTier === 0;
    const tex = isStreak ? getWeatherRainStreakTexture() : getWeatherParticleDiscTexture();

    for (let i = 0; i < activeCount; i++) {
      const p = this.particles[i];
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (p.y > VIRTUAL_STAGE_H + 20) p.y = -20;
      if (p.y < -20) p.y = VIRTUAL_STAGE_H + 20;
      if (p.x > VIRTUAL_STAGE_W + 20) p.x = -20;
      if (p.x < -20) p.x = VIRTUAL_STAGE_W + 20;

      const sprite = this.sprites[i];
      if (sprite.texture !== tex) sprite.texture = tex;
      sprite.position.set(p.x, p.y);
      sprite.tint = color;
      sprite.alpha = p.alpha;
      sprite.scale.set(isStreak ? 1 : (p.size * 2) / 14);
      sprite.visible = true;
    }

    for (let i = activeCount; i < this.sprites.length; i++) {
      if (this.sprites[i].visible) this.sprites[i].visible = false;
    }
  }

  public destroy(): void {
    this.root.destroy({ children: true });
  }
}
