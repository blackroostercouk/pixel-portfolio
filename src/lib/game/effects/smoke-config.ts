import type { SceneSmokeAppearance, SceneSpriteRuntimeSmokeConfig } from "../types";

/** Defaults reproduce the original smoke look, so saved scenes don't change. */
export const SMOKE_APPEARANCE_DEFAULTS: Required<SceneSmokeAppearance> = {
  color: "#cfc9c1",
  colorEnd: "#cfc9c1",
  blendMode: "screen",
  puffCount: 4,
  size: 1,
  growth: 1,
  width: 1,
  softness: 0.5,
  spread: 0,
  wind: 0,
  sway: 0,
  spin: 0,
  fadeIn: 0.22,
  fadeOut: 0.42,
};

export const RUNTIME_SMOKE_DEFAULTS: Required<SceneSpriteRuntimeSmokeConfig> = {
  scale: 1,
  density: 1.42,
  drift: 0.74,
  rise: 1,
  speed: 1,
  ...SMOKE_APPEARANCE_DEFAULTS,
};

type SmokeSliderField = {
  [K in keyof Required<SceneSpriteRuntimeSmokeConfig>]: Required<SceneSpriteRuntimeSmokeConfig>[K] extends number
    ? K
    : never;
}[keyof SceneSpriteRuntimeSmokeConfig];

/** [label, field, min, max, step] */
export const SMOKE_SLIDERS: [string, SmokeSliderField, number, number, number][] = [
  ["Overall Scale", "scale", 0.2, 6, 0.01],
  ["Opacity (density)", "density", 0, 4, 0.01],
  ["Puff Count", "puffCount", 1, 60, 1],
  ["Puff Size", "size", 0.1, 4, 0.01],
  ["Growth", "growth", 0, 5, 0.05],
  ["Width", "width", 0.3, 4, 0.05],
  ["Softness", "softness", 0, 1, 0.01],
  ["Spread", "spread", 0, 400, 1],
  ["Rise", "rise", -3, 6, 0.05],
  ["Drift", "drift", -6, 6, 0.05],
  ["Sway", "sway", 0, 80, 1],
  ["Spin", "spin", -3, 3, 0.05],
  ["Speed", "speed", 0.05, 3, 0.01],
  ["Fade In", "fadeIn", 0.01, 0.9, 0.01],
  ["Fade Out", "fadeOut", 0.05, 1, 0.01],
];

/**
 * GPU blend modes only, as [value, label]. Pixi's "advanced" modes (overlay,
 * soft-light, color-dodge...) render black or invisible under the world dither
 * filter, and native "min" paints the puff's transparent corners black.
 */
export const SMOKE_BLEND_MODES: [string, string][] = [
  ["screen", "Screen"],
  ["normal", "Normal"],
  ["add", "Add (glow)"],
  ["max", "Lighten"],
  ["multiply", "Multiply (dark smoke)"],
];
