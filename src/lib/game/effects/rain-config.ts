export type RainLayerConfig = {
  count: number;
  width: number;
  minLength: number;
  maxLength: number;
  minSpeedY: number;
  maxSpeedY: number;
  minSpeedX: number;
  maxSpeedX: number;
  minAlpha: number;
  maxAlpha: number;
  tint: number;
  blur?: number;
  /** Drawn over the whole scene instead of behind it. */
  front?: boolean;
};

export type RainLayerPatch = Partial<Omit<RainLayerConfig, "count" | "tint">>;

/** What the Rain Depth sliders save, one entry per layer (far, mid, near). */
export type RainLayerSettings = { blur?: number; alpha?: number; speed?: number; length?: number; front?: boolean };

export const RAIN_SLIDER_DEFAULTS: Required<Omit<RainLayerSettings, "front">>[] = [
  { blur: 0, alpha: 0.18, speed: 980, length: 28 },
  { blur: 0, alpha: 0.3, speed: 1320, length: 42 },
  { blur: 0, alpha: 0.42, speed: 1680, length: 58 },
];

export function toRainLayerPatch({ blur, alpha, speed, length, front }: RainLayerSettings): RainLayerPatch {
  return {
    ...(front === undefined ? {} : { front }),
    ...(blur === undefined ? {} : { blur }),
    ...(alpha === undefined ? {} : { minAlpha: alpha * 0.7, maxAlpha: alpha }),
    ...(speed === undefined ? {} : { minSpeedY: speed * 0.8, maxSpeedY: speed }),
    ...(length === undefined ? {} : { minLength: length * 0.7, maxLength: length }),
  };
}

export type RainCollisionZone = {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  splashMinX: number;
  splashMaxX: number;
  splashY: number;
  splashLayer?: "scene" | "overlay";
  randomSpread?: number;
  minWidth?: number;
  maxWidth?: number;
  minDurationMs?: number;
  maxDurationMs?: number;
};

export type RainSceneConfig = {
  collisionZones: readonly RainCollisionZone[];
  spawnTop: number;
  despawnPaddingX: number;
  groundY: number;
  splashCount: number;
  splashTint: number;
  splashMinDurationMs: number;
  splashMaxDurationMs: number;
  lampGlowZone: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    alphaBoost: number;
  };
  layers: readonly RainLayerConfig[];
};
