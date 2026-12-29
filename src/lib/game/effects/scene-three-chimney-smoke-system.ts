import { Container, Sprite, Texture, type BLEND_MODES } from "pixi.js";
import type { SceneThreeSmokeControls } from "../types";
import { SMOKE_APPEARANCE_DEFAULTS } from "./smoke-config";

type UpdatableEffect = {
  update: (deltaMs: number) => void;
};

type SmokePuff = {
  sprite: Sprite;
  originX: number;
  originY: number;
  driftX: number;
  riseDistance: number;
  durationMs: number;
  delayMs: number;
  elapsedMs: number;
  baseScale: number;
  scaleGrowth: number;
  alpha: number;
  // Stable per-puff randomness in [-0.5, 0.5] for spread, sway and spin.
  seedX: number;
  seedY: number;
};

const SMOKE_PUFF_CONFIGS = [
  {
    originX: 0,
    originY: 0,
    driftX: -26,
    riseDistance: 74,
    durationMs: 3000,
    delayMs: 0,
    baseScale: 0.92,
    scaleGrowth: 0.62,
    alpha: 0.32,
  },
  {
    originX: 10,
    originY: -6,
    driftX: -18,
    riseDistance: 82,
    durationMs: 3360,
    delayMs: 900,
    baseScale: 0.76,
    scaleGrowth: 0.66,
    alpha: 0.27,
  },
  {
    originX: -8,
    originY: 4,
    driftX: -22,
    riseDistance: 68,
    durationMs: 2840,
    delayMs: 1480,
    baseScale: 0.66,
    scaleGrowth: 0.52,
    alpha: 0.22,
  },
  {
    originX: 6,
    originY: 10,
    driftX: -12,
    riseDistance: 60,
    durationMs: 2600,
    delayMs: 1960,
    baseScale: 0.58,
    scaleGrowth: 0.44,
    alpha: 0.18,
  },
] as const;

const DEFAULT_SMOKE_CONTROLS: SceneThreeSmokeControls = {
  x: 1388,
  y: 325,
  scale: 1.18,
  density: 1.42,
  drift: 0.74,
  rise: 1,
  speed: 1,
  zIndex: 14,
};

function seeded(index: number, salt: number) {
  const value = Math.sin((index + 1) * 12.9898 + salt) * 43758.5453;
  return value - Math.floor(value) - 0.5;
}

function lerpColor(from: number, to: number, t: number) {
  const channel = (shift: number) => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

/** softness 0 = hard edge, 0.5 = original look, 1 = very diffuse. */
function createSmokeTexture(softness: number) {
  const canvas = document.createElement("canvas");

  canvas.width = 96;
  canvas.height = 96;

  const context = canvas.getContext("2d");

  if (!context) {
    return Texture.WHITE;
  }

  context.clearRect(0, 0, canvas.width, canvas.height);

  const mix = (hard: number, mid: number, soft: number) =>
    softness < 0.5
      ? hard + (mid - hard) * (softness / 0.5)
      : mid + (soft - mid) * ((softness - 0.5) / 0.5);
  const midStop = mix(0.95, 0.72, 0.3);
  const midAlpha = mix(1, 0.52, 0.22);

  const circles = [
    { x: 44, y: 40, radius: 24, alpha: 0.9 },
    { x: 64, y: 34, radius: 18, alpha: 0.82 },
    { x: 30, y: 56, radius: 17, alpha: 0.76 },
    { x: 58, y: 58, radius: 16, alpha: 0.72 },
  ];

  for (const circle of circles) {
    const gradient = context.createRadialGradient(
      circle.x,
      circle.y,
      1,
      circle.x,
      circle.y,
      circle.radius,
    );

    gradient.addColorStop(0, `rgba(255,255,255,${circle.alpha})`);
    gradient.addColorStop(midStop, `rgba(255,255,255,${circle.alpha * midAlpha})`);
    gradient.addColorStop(1, "rgba(255,255,255,0)");

    context.fillStyle = gradient;
    context.beginPath();
    context.arc(circle.x, circle.y, circle.radius, 0, Math.PI * 2);
    context.fill();
  }

  return Texture.from(canvas);
}

export class SceneThreeChimneySmokeSystem implements UpdatableEffect {
  readonly container = new Container();

  private readonly puffs: SmokePuff[] = [];
  private enabled = true;
  private controls: SceneThreeSmokeControls = { ...DEFAULT_SMOKE_CONTROLS };
  private texture: Texture;
  private textureSoftness = SMOKE_APPEARANCE_DEFAULTS.softness;
  private colorStart = 0;
  private colorEnd = 0;

  constructor() {
    this.container.label = "scene-three-chimney-smoke-system";
    this.container.zIndex = DEFAULT_SMOKE_CONTROLS.zIndex;

    this.texture = createSmokeTexture(this.textureSoftness);
    this.applyAppearance();
  }

  update(deltaMs: number) {
    if (!this.enabled) {
      return;
    }

    const c = { ...SMOKE_APPEARANCE_DEFAULTS, ...this.controls };

    for (const puff of this.puffs) {
      puff.elapsedMs =
        (puff.elapsedMs + deltaMs * c.speed) % (puff.durationMs + puff.delayMs);

      const originX = puff.originX + puff.seedX * c.spread;
      const originY = puff.originY + puff.seedY * c.spread * 0.35;
      const activeElapsed = puff.elapsedMs - puff.delayMs;

      if (activeElapsed < 0) {
        puff.sprite.alpha = 0;
        puff.sprite.position.set(originX, originY);
        continue;
      }

      const progress = Math.min(1, activeElapsed / puff.durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      const fadeIn = Math.min(1, progress / c.fadeIn);
      const fadeOut = Math.min(1, (1 - progress) / c.fadeOut);
      const sway = Math.sin(progress * Math.PI * 2 + puff.seedX * Math.PI * 2) * c.sway * progress;

      puff.sprite.x = originX + puff.driftX * c.drift * eased + c.wind * progress * progress + sway;
      puff.sprite.y = originY - puff.riseDistance * c.rise * eased;
      puff.sprite.alpha = Math.min(1, puff.alpha * c.density * fadeIn * fadeOut);
      puff.sprite.rotation = c.spin * (progress * Math.PI + puff.seedY * Math.PI * 2);
      puff.sprite.tint = lerpColor(this.colorStart, this.colorEnd, progress);

      const nextScale = (puff.baseScale + puff.scaleGrowth * c.growth * eased) * c.size;
      puff.sprite.scale.set(nextScale * c.width, nextScale);
    }
  }

  destroy() {
    this.container.destroy({
      children: true,
    });
    this.texture.destroy(true);
    this.puffs.length = 0;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.container.visible = enabled;
  }

  getControls(): SceneThreeSmokeControls {
    return { ...this.controls };
  }

  setControls(nextControls: Partial<SceneThreeSmokeControls>) {
    this.controls = {
      ...this.controls,
      ...nextControls,
    };

    this.container.position.set(this.controls.x, this.controls.y);
    this.container.scale.set(this.controls.scale);
    this.container.zIndex = this.controls.zIndex;
    this.container.parent?.sortChildren();
    this.applyAppearance();
  }

  private applyAppearance() {
    const c = { ...SMOKE_APPEARANCE_DEFAULTS, ...this.controls };
    const toNumber = (hex: string) => Number.parseInt(hex.slice(1), 16);

    this.colorStart = toNumber(c.color);
    this.colorEnd = toNumber(c.colorEnd);
    // Set on the container so advanced blend modes cost one pass, not one per puff.
    this.container.blendMode = c.blendMode as BLEND_MODES;

    if (c.softness !== this.textureSoftness) {
      const previous = this.texture;
      this.textureSoftness = c.softness;
      this.texture = createSmokeTexture(c.softness);
      for (const puff of this.puffs) puff.sprite.texture = this.texture;
      previous.destroy(true);
    }

    const count = Math.max(1, Math.round(c.puffCount));
    while (this.puffs.length > count) this.puffs.pop()!.sprite.destroy();
    while (this.puffs.length < count) this.addPuff(this.puffs.length);
  }

  private addPuff(index: number) {
    const base = SMOKE_PUFF_CONFIGS[index % SMOKE_PUFF_CONFIGS.length]!;
    const extra = index >= SMOKE_PUFF_CONFIGS.length;
    const sprite = new Sprite(this.texture);

    sprite.anchor.set(0.5, 0.5);
    sprite.alpha = 0;
    sprite.roundPixels = true;
    sprite.scale.set(base.baseScale);
    sprite.position.set(base.originX, base.originY);

    this.container.addChild(sprite);
    this.puffs.push({
      ...base,
      sprite,
      // Extra puffs are staggered across the cycle so they don't move in clumps.
      elapsedMs:
        base.delayMs +
        (extra ? ((index * 0.618) % 1) * (base.durationMs + base.delayMs) : 0),
      seedX: seeded(index, 1),
      seedY: seeded(index, 2),
    });
  }
}
