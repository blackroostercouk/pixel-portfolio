import {
  BlurFilter,
  Container,
  Sprite,
  Texture,
} from "pixi.js";
import { VIRTUAL_WIDTH } from "../constants";
import type { RainCollisionZone, RainLayerConfig, RainLayerPatch, RainSceneConfig } from "./rain-config";
import { rainSceneOneConfig } from "./rain-scene-configs";

type RainDropRuntime = {
  layerIndex: number;
  sprite: Sprite;
  baseAlpha: number;
  speedX: number;
  speedY: number;
  length: number;
  /** Where on the ground this drop lands: 0 furthest from the viewer, 1 nearest. */
  nearness: number;
  landingY: number;
};

type SplashRuntime = {
  sprite: Sprite;
  active: boolean;
  elapsedMs: number;
  durationMs: number;
  maxWidth: number;
  /** Smaller and fainter the further away it lands. */
  scale: number;
  layer: "scene" | "overlay";
};

type UpdatableEffect = {
  update: (deltaMs: number) => void;
};

// Each layer lands in its own, overlapping part of the ground band (far, mid, near).
const LANDING_BANDS = [[0, 0.45], [0.3, 0.75], [0.6, 1]] as const;

function randomInRange(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function createRainDrop(config: RainLayerConfig) {
  const sprite = new Sprite(Texture.WHITE);

  sprite.anchor.set(0.5, 1);
  sprite.tint = config.tint;
  sprite.blendMode = "screen";
  sprite.roundPixels = true;

  return sprite;
}

function createSplashSprite(tint: number) {
  const sprite = new Sprite(Texture.WHITE);

  sprite.anchor.set(0.5, 0.5);
  sprite.tint = tint;
  sprite.blendMode = "screen";
  sprite.visible = false;
  sprite.roundPixels = true;

  return sprite;
}

export class RainSystem implements UpdatableEffect {
  readonly container = new Container();
  readonly overlayContainer = new Container();

  private readonly farLayer = new Container();
  private readonly midLayer = new Container();
  private readonly nearLayer = new Container();
  private readonly splashLayer = new Container();
  private readonly overlaySplashLayer = new Container();
  private readonly drops: RainDropRuntime[] = [];
  private readonly splashes: SplashRuntime[] = [];
  private readonly layerContainers: Container[];
  private readonly layerConfigs: RainLayerConfig[];
  private readonly layerFilters: (BlurFilter | null)[];
  private dynamicCollisionZones: RainCollisionZone[] = [];
  private enabled = true;
  private groundDepth = 0;
  private groundLine: number | null = null;

  constructor(private readonly config: RainSceneConfig = rainSceneOneConfig) {
    this.container.label = "rain-system";
    this.container.zIndex = 4;
    this.container.sortableChildren = true;
    this.overlayContainer.label = "rain-overlay";
    this.overlayContainer.zIndex = 90;
    this.overlayContainer.sortableChildren = true;
    this.overlayContainer.eventMode = "none"; // rain in front must not swallow clicks

    this.farLayer.zIndex = 1;
    this.midLayer.zIndex = 2;
    this.nearLayer.zIndex = 3;
    this.splashLayer.zIndex = 4;
    this.overlaySplashLayer.zIndex = 4; // above any rain layer moved to the front

    this.container.addChild(this.farLayer);
    this.container.addChild(this.midLayer);
    this.container.addChild(this.nearLayer);
    this.container.addChild(this.splashLayer);
    this.overlayContainer.addChild(this.overlaySplashLayer);

    this.layerContainers = [this.farLayer, this.midLayer, this.nearLayer];
    this.layerConfigs = config.layers.map((l) => ({ ...l }));
    this.layerFilters = this.layerConfigs.map((layerConfig, i) => {
      if (!layerConfig.blur) return null;
      const filter = new BlurFilter({ strength: layerConfig.blur });
      this.layerContainers[i]!.filters = [filter];
      return filter;
    });

    this.initializeDrops();
    this.initializeSplashes();
  }

  updateLayerConfig(layerIndex: number, patch: RainLayerPatch) {
    const layerConfig = this.layerConfigs[layerIndex];
    const container = this.layerContainers[layerIndex];
    if (!layerConfig || !container) return;

    Object.assign(layerConfig, patch);

    // Far/mid/near keep their order in either container.
    if (patch.front !== undefined) {
      (patch.front ? this.overlayContainer : this.container).addChild(container);
    }

    if (patch.blur !== undefined) {
      if (patch.blur > 0) {
        let filter = this.layerFilters[layerIndex];
        if (!filter) {
          filter = new BlurFilter({ strength: patch.blur });
          this.layerFilters[layerIndex] = filter;
          container.filters = [filter];
        } else {
          filter.strength = patch.blur;
        }
      } else {
        container.filters = [];
        this.layerFilters[layerIndex] = null;
      }
    }

    const layerDrops = this.drops.filter((d) => d.layerIndex === layerIndex);

    for (const drop of layerDrops) {
      this.resetDrop(drop, drop.sprite.x, drop.sprite.y);
    }
  }

  update(deltaMs: number) {
    if (!this.enabled) {
      return;
    }

    const deltaSeconds = deltaMs / 1000;

    for (const drop of this.drops) {
      const previousX = drop.sprite.x;
      const previousY = drop.sprite.y;

      drop.sprite.x += drop.speedX * deltaSeconds;
      drop.sprite.y += drop.speedY * deltaSeconds;

      const inLampZone =
        drop.sprite.x >= this.config.lampGlowZone.minX &&
        drop.sprite.x <= this.config.lampGlowZone.maxX &&
        drop.sprite.y >= this.config.lampGlowZone.minY &&
        drop.sprite.y <= this.config.lampGlowZone.maxY;

      drop.sprite.alpha = Math.min(
        drop.baseAlpha + (inLampZone ? this.config.lampGlowZone.alphaBoost : 0),
        0.72,
      );

      const collisionZone = this.findCollisionZone(
        previousX,
        previousY,
        drop.sprite.x,
        drop.sprite.y,
      );

      if (collisionZone) {
        const collisionCenterX = (collisionZone.splashMinX + collisionZone.splashMaxX) * 0.5;
        const spread = Math.max(collisionZone.randomSpread ?? 0, 0);
        const splashX =
          spread > 0
            ? collisionCenterX + randomInRange(-spread, spread)
            : randomInRange(collisionZone.splashMinX, collisionZone.splashMaxX);

        this.spawnSplash(
          splashX,
          collisionZone.splashY,
          collisionZone.splashLayer ?? "scene",
          collisionZone,
        );
        this.resetDrop(drop, undefined, this.config.spawnTop - randomInRange(0, 320));
        continue;
      }

      if (
        drop.sprite.y >= drop.landingY ||
        drop.sprite.x <= -this.config.despawnPaddingX
      ) {
        this.spawnSplash(
          drop.sprite.x,
          drop.landingY - 3,
          // With depth on, splashes land on the painted floor, so they go over the scene art.
          this.groundDepth > 0 || this.layerContainers[drop.layerIndex]!.parent === this.overlayContainer
            ? "overlay"
            : "scene",
          undefined,
          this.groundDepth > 0 ? 0.4 + 0.6 * drop.nearness : 1,
        );
        this.resetDrop(drop, undefined, this.config.spawnTop - randomInRange(0, 320));
      }
    }

    for (const splash of this.splashes) {
      if (!splash.active) {
        continue;
      }

      splash.elapsedMs += deltaMs;
      const progress = Math.min(splash.elapsedMs / splash.durationMs, 1);
      const width = splash.maxWidth * (0.35 + progress * 0.95);

      splash.sprite.width = width;
      splash.sprite.height = Math.max(1, (5 - progress * 2.6) * splash.scale);
      splash.sprite.alpha = 0.28 * (1 - progress) * splash.scale;

      if (progress >= 1) {
        splash.active = false;
        splash.sprite.visible = false;
      }
    }
  }

  destroy() {
    this.container.destroy({
      children: true,
    });
    this.overlayContainer.destroy({
      children: true,
    });
    this.drops.length = 0;
    this.splashes.length = 0;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.container.visible = enabled;
    this.overlayContainer.visible = enabled;

    if (enabled) {
      return;
    }

    for (const splash of this.splashes) {
      splash.active = false;
      splash.elapsedMs = 0;
      splash.sprite.visible = false;
      splash.sprite.alpha = 0;
    }
  }

  /**
   * `line` is the nearest y drops land on (the scene default when omitted), `depth` how far
   * above it they may land. Depth 0 keeps them on one line.
   */
  setGround(depth: number, line?: number) {
    this.groundLine = line ?? null;
    this.groundDepth = Math.max(depth, 0);
    for (const drop of this.drops) {
      this.placeLanding(drop);
    }
  }

  private placeLanding(drop: RainDropRuntime) {
    const [from, to] = LANDING_BANDS[drop.layerIndex] ?? LANDING_BANDS[1];
    drop.nearness = randomInRange(from, to);
    drop.landingY = (this.groundLine ?? this.config.groundY) - this.groundDepth * (1 - drop.nearness);
  }

  setDynamicCollisionZones(zones: readonly RainCollisionZone[]) {
    this.dynamicCollisionZones = [...zones];
  }

  private initializeDrops() {
    this.layerConfigs.forEach((layerConfig, layerIndex) => {
      const parent = this.layerContainers[layerIndex] ?? this.midLayer;

      for (let index = 0; index < layerConfig.count; index += 1) {
        const sprite = createRainDrop(layerConfig);
        const drop: RainDropRuntime = {
          layerIndex,
          sprite,
          baseAlpha: layerConfig.minAlpha,
          speedX: layerConfig.minSpeedX,
          speedY: layerConfig.minSpeedY,
          length: layerConfig.minLength,
          nearness: 1,
          landingY: this.config.groundY,
        };

        this.resetDrop(
          drop,
          randomInRange(-this.config.despawnPaddingX, VIRTUAL_WIDTH + this.config.despawnPaddingX),
          randomInRange(this.config.spawnTop, this.config.groundY),
        );
        parent.addChild(sprite);
        this.drops.push(drop);
      }
    });
  }

  private initializeSplashes() {
    for (let index = 0; index < this.config.splashCount; index += 1) {
      for (const layer of ["scene", "overlay"] as const) {
        const sprite = createSplashSprite(this.config.splashTint);
        const splash: SplashRuntime = {
          sprite,
          active: false,
          elapsedMs: 0,
          durationMs: this.config.splashMinDurationMs,
          maxWidth: 16,
          scale: 1,
          layer,
        };

        if (layer === "overlay") {
          this.overlaySplashLayer.addChild(sprite);
        } else {
          this.splashLayer.addChild(sprite);
        }

        this.splashes.push(splash);
      }
    }
  }

  private resetDrop(
    drop: RainDropRuntime,
    x = randomInRange(
      -this.config.despawnPaddingX,
      VIRTUAL_WIDTH + this.config.despawnPaddingX,
    ),
    y = randomInRange(this.config.spawnTop, this.config.spawnTop - 320),
  ) {
    // The layer's live settings, which the Rain Depth sliders change.
    const config = this.layerConfigs[drop.layerIndex]!;
    const length = randomInRange(config.minLength, config.maxLength);

    drop.baseAlpha = randomInRange(config.minAlpha, config.maxAlpha);
    drop.speedX = randomInRange(config.minSpeedX, config.maxSpeedX);
    drop.speedY = randomInRange(config.minSpeedY, config.maxSpeedY);
    drop.length = length;
    this.placeLanding(drop);

    drop.sprite.position.set(x, y);
    drop.sprite.width = config.width;
    drop.sprite.height = length;
    drop.sprite.rotation = -0.16;
    drop.sprite.alpha = drop.baseAlpha;
  }

  private findCollisionZone(
    previousX: number,
    previousY: number,
    nextX: number,
    nextY: number,
  ) {
    const activeZones = [...this.config.collisionZones, ...this.dynamicCollisionZones];

    return activeZones.find((zone) => {
      const enteredHorizontally =
        nextX >= zone.minX &&
        nextX <= zone.maxX;
      const crossedTopEdge =
        previousY < zone.minY &&
        nextY >= zone.minY;
      const isInsideZone =
        nextY >= zone.minY &&
        nextY <= zone.maxY;

      return enteredHorizontally && (crossedTopEdge || isInsideZone);
    });
  }

  private spawnSplash(
    x: number,
    y: number,
    layer: "scene" | "overlay",
    zone?: RainCollisionZone,
    scale = 1,
  ) {
    const splash = this.splashes.find((entry) => !entry.active && entry.layer === layer);

    if (!splash || x < 70 || x > VIRTUAL_WIDTH - 50) {
      return;
    }

    splash.active = true;
    splash.elapsedMs = 0;
    splash.durationMs = randomInRange(
      zone?.minDurationMs ?? this.config.splashMinDurationMs,
      zone?.maxDurationMs ?? this.config.splashMaxDurationMs,
    );
    splash.maxWidth = randomInRange(
      zone?.minWidth ?? 10,
      zone?.maxWidth ?? 22,
    ) * scale;
    splash.scale = scale;
    splash.sprite.position.set(x, y);
    splash.sprite.width = splash.maxWidth * 0.35;
    splash.sprite.height = 4 * scale;
    splash.sprite.alpha = 0.24 * scale;
    splash.sprite.visible = true;
  }
}
