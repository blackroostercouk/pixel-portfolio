import {
  AnimatedSprite,
  Application,
  Assets,
  BlurFilter,
  ColorMatrixFilter,
  Container,
  DisplacementFilter,
  FederatedPointerEvent,
  Rectangle,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from "pixi.js";
import { gsap } from "gsap";
import type { AnimationClip } from "./animation/animation-clip";
import { SpriteAnimator } from "./animation/sprite-animator";
import {
  MAX_RENDER_RESOLUTION,
  SCENE_SPRITE_OFFSET_Y,
  SCENE_SPRITE_SCALE,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from "./constants";
import { coreAssetsManifest, isHandheld, onDemandAssets } from "./asset-manifest";
import {
  backgroundSprite,
  effectSprites,
  environmentSprites,
  interactiveObjectIds,
  interactiveObjectMessages,
  objectActionMenus,
  sceneFourEnvironmentSprites,
  sceneThreeEnvironmentSprites,
  sceneTwoEnvironmentSprites,
} from "./scene-data";
import { calculateCoverLayout } from "./scene-scale";
import type {
  LayoutSpriteSnapshot,
  SceneActionIconKind,
  SceneLayerName,
  SceneObjectActionMenuConfig,
  SceneSpriteLightConfig,
  SceneSpriteParticleConfig,
  SceneSpriteProjectionShadowConfig,
  SceneSpriteRainSplashConfig,
  SceneSpriteRainSplashSegmentConfig,
  SceneSpriteVisualConfig,
  SceneThreeSmokeControls,
  SceneSpriteRuntimeSmokeConfig,
  SceneMoveActionConfig,
  SceneSequenceStep,
  SceneSpriteConfig,
} from "./types";
import { createCharacterEntity } from "./entities/character-entity";
import { createCatEntity } from "./entities/cat-entity";
import type { SceneActorEntity } from "./entities/scene-actor-entity";
import { DitherFilter } from "./filters/dither-filter";
import characterBubbleMessages from "./content/character-bubble-messages.json";
import type { GameState } from "./core/game-state";
import { RainSystem } from "./effects/rain-system";
import { loadDialogueProgress } from "./dialogue";
import { createHoverHint, type HoverHintKind } from "./hover-hint";
import { PuddleShimmerSystem } from "./effects/puddle-shimmer-system";
import { LampLightSystem } from "./effects/lamp-light-system";
import { LampReflectionSystem } from "./effects/lamp-reflection-system";
import { LampMoteSystem } from "./effects/lamp-mote-system";
import { LampShadowSystem } from "./effects/lamp-shadow-system";
import { CustomLightParticleSystem } from "./effects/custom-light-particle-system";
import type { SceneId } from "./core/game-state";
import { sceneRegistry } from "./scene-registry";
import { SceneTwoLampLightSystem } from "./effects/scene-two-lamp-light-system";
import { SceneTwoLampMoteSystem } from "./effects/scene-two-lamp-mote-system";
import { WalkInCharacterShadowSystem } from "./effects/walk-in-character-shadow-system";
import { LampLightSystem as SceneThreeLampLightSystem } from "./effects/lamp-light-system";
import { LampMoteSystem as SceneThreeLampMoteSystem } from "./effects/lamp-mote-system";
import { SceneThreeChimneySmokeSystem } from "./effects/scene-three-chimney-smoke-system";
import { RUNTIME_SMOKE_DEFAULTS } from "./effects/smoke-config";
import { ShootingStarSystem } from "./effects/shooting-star-system";
import type { RainCollisionZone } from "./effects/rain-config";

type SceneLayers = Record<SceneLayerName, Container>;
type PixelSceneControllerOptions = {
  sceneId?: SceneId;
  runtimeSceneBackgroundSrc?: string | null;
  runtimeSceneBackgroundLayers?: { src: string }[];
  runtimeSceneBackgroundBrightness?: number;
  runtimeSceneBackgroundContrast?: number;
  runtimeSceneBackgroundPlaybackRate?: number;
  runtimeSceneSprites?: SceneSpriteConfig[];
  onLoadProgress?: (progress: number) => void;
  onCharacterClick?: () => void;
  onActionMenuAction?: (objectId: string, actionId: string) => void;
  onInteractiveHoverChange?: (isHovering: boolean) => void;
  onLayoutStateChange?: (state: {
    isEnabled: boolean;
    selectedSpriteId: string | null;
    sprites: LayoutSpriteSnapshot[];
  }) => void;
  getInteractionOverrideMessage?: (objectId: string) => string | null;
  onMoveActionFinished?: (sourceId: string) => void;
  /** Places the main character off the left edge until startWalkIn() is called. */
  walkInFromLeft?: boolean;
  getDefaultObjectActionId?: (objectId: string) => string | null;
};
type UpdatableActor = {
  update: (deltaMs: number) => void;
};

type BubbleState = "hidden" | "fadingIn" | "visible" | "fadingOut";
type BubbleTarget = "character" | "cat";
type BubbleRuntime = {
  sprite: Sprite | null;
  text: Text | null;
  state: BubbleState;
  visibleElapsedMs: number;
  visibleDurationMs: number;
  typingElapsedMs: number;
  displayedTextLength: number;
  baseX: number;
  baseY: number;
  /** How far it was moved sideways to open on screen. */
  nudge?: number;
  baseWidth: number;
  baseHeight: number;
  followSprite: Sprite | null;
  offsetX: number;
  offsetY: number;
};
type ActionMenuIconRuntime = {
  sprite: Sprite;
  menuId: string;
  objectId: string;
  actionId: string;
  kind: SceneActionIconKind;
  message: string;
  inventoryItemId?: string;
  consumeObjectOnUse?: boolean;
  width: number;
  height: number;
  originOffsetX: number;
  originOffsetY: number;
  targetOffsetX: number;
  targetOffsetY: number;
};
type ActionMenuIconsState = "hidden" | "revealing" | "visible";
type LayoutSpriteMotion = {
  sourceId: string;
  action: SceneMoveActionConfig;
  // Where the sprite really lives; snapshots keep reporting this while it is moved.
  origin: { x: number; y: number; width: number; height: number };
  restore: () => void;
  elapsedMs: number;
  returning: boolean;
  lift?: number;
  settled: boolean;
  inSequence?: boolean;
};

type LayoutEditableSpriteRuntime = {
  revealed?: boolean; // an initially hidden sprite that has been shown
  motion?: LayoutSpriteMotion;
  // Where a sequence found this sprite, so it is saved and restored from there.
  sequenceStart?: { x: number; y: number };
  sprite: Sprite;
  config: SceneSpriteConfig;
  animator?: SpriteAnimator;
  baseClip?: AnimationClip; // original full clip, used when animStopFrame changes
  colorFilter?: ColorMatrixFilter;
  blurFilter?: BlurFilter;
  displacementFilter?: DisplacementFilter;
  displacementSprite?: Sprite;
  waterElapsedMs?: number;
  shadowSprite?: Sprite;
};
type CustomLightRuntime = {
  sprite: Sprite;
  elapsedMs: number;
  baseWidth: number;
  baseHeight: number;
  particleSystem?: CustomLightParticleSystem;
};
type SceneWalkInCharacterRuntime = {
  sprite: Sprite;
  animator: SpriteAnimator;
  idleClip: AnimationClip;
  walkClip: AnimationClip;
  talkClip: AnimationClip;
  isTalking: boolean;
  idleWidth: number;
  walkWidth: number;
  walkHeight: number;
  walkWidthRatio: number;
  walkHeightRatio: number;
  height: number;
  idleX: number;
  entryStartX: number;
  walkSpeed: number;
  hasEntered: boolean;
  skipEntryWalk: boolean;
  /** Set from the build until the walk in from the left ends or the visitor takes over. */
  isWalkingIn: boolean;
  targetX: number | null;
  inputDirection: -1 | 0 | 1;
};
type ActiveLayoutDrag = {
  spriteId: string;
  parent: Container;
  offsetX: number;
  offsetY: number;
};
type ActionMenuAnchor = {
  menuId: string;
  x: number;
  y: number;
};

const BUBBLE_FADE_IN_MS = 600;
const BUBBLE_VISIBLE_MS = 4200;
const BUBBLE_FADE_OUT_MS = 450;
const ACTION_MENU_ICONS_REVEAL_MS = 320;
const ACTION_MENU_ICON_HOVER_SCALE = 1.08;
const CHARACTER_TYPING_STEP_MS = 42;
const DEFAULT_CHARACTER_BUBBLE_MESSAGE = "Hi, my name is Kenan.";
const SIGN_HINT_MESSAGE = "You'll need to solve the puzzle before moving on to the next stage.";
const CHARACTER_BUBBLE_MIN_WIDTH = 320;
const CHARACTER_BUBBLE_MAX_WIDTH = 500;
const CHARACTER_BUBBLE_MIN_HEIGHT = 118;
const CHARACTER_BUBBLE_MAX_HEIGHT = 240;
const CHARACTER_BUBBLE_HORIZONTAL_PADDING = 62;
const CHARACTER_BUBBLE_VERTICAL_PADDING = 48;
const CHARACTER_BUBBLE_TAIL_ALLOWANCE = 23;
const CHARACTER_BUBBLE_TEXT_Y_RATIO = 0.54;
const WALKABLE_GROUND_MIN_Y = 930;
const WALKABLE_GROUND_MAX_Y = 1078;
const WALKABLE_GROUND_MIN_X = 80;
const WALKABLE_GROUND_MAX_X = 1840;
const SCENE_TWO_WALK_TRIM_TRAILING_FRAMES = 2;

const _loadedBundles = new Set<string>();
// Images loaded for particular scenes (cache key → URL), so phones can release them.
const _sceneImages = new Map<string, string>();
let _manifestInitialized = false;

function createTrashMouseIdleClip(): AnimationClip {
  const frames = Array.from({ length: 14 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `trash-mouse-idle-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 85,
  }));

  return {
    id: "trash-mouse-idle",
    frames,
    loop: true,
  };
}

function createSceneCatIdleClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `cat-idle-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 70,
  }));

  return {
    id: "scene-cat-idle",
    frames,
    loop: true,
  };
}

function createCharacterIdleClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(4, "0");

    return `character-idle-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));

  return {
    id: "character-idle",
    frames,
    loop: true,
  };
}

// The character shuts the laptop when the phone comes out, and opens it again once
// the phone is put away. There is no opening animation: it is the closing one backwards.
const LAPTOP_FRAME_MS = 55;
const LAPTOP_REOPEN_MS = 600;

function createLaptopClip(direction: "close" | "open"): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => ({
    texture: Assets.get(`character-close-laptop-${index.toString().padStart(3, "0")}`) as Texture,
    durationMs: LAPTOP_FRAME_MS,
  }));

  return {
    id: `character-${direction}-laptop`,
    frames: direction === "close" ? frames : frames.reverse(),
    loop: false,
  };
}

// Leaving the main scene: the character puts the laptop on the bench, stands up and
// puts the raincoat on. The frames share one canvas, lined up with the seated art.
const LEAVE_FRAMES = Array.from(
  { length: 125 },
  (_, index) => `/assets/scene/character-leave/${index.toString().padStart(3, "0")}.webp`,
);
const LEAVE_FRAME_MS = 80;
const LEAVE_HOLD_MS = 1000; // on the last frame, before the scene changes
// Standing up is drawn slowly, so those frames go by quicker.
const LEAVE_STAND_FRAMES = { from: 28, to: 63 };
const LEAVE_STAND_FRAME_MS = 55;
/** When each frame ends, in ms from the start. */
const LEAVE_FRAME_ENDS = LEAVE_FRAMES.reduce<number[]>((ends, _, index) => {
  const standing = index >= LEAVE_STAND_FRAMES.from && index < LEAVE_STAND_FRAMES.to;
  return [...ends, (ends[index - 1] ?? 0) + (standing ? LEAVE_STAND_FRAME_MS : LEAVE_FRAME_MS)];
}, []);
// The canvas against the seated sprite: its size, and where the sprite's feet are in it.
const LEAVE_WIDTH = 1.9003;
const LEAVE_HEIGHT = 1.2119;
const LEAVE_ANCHOR = { x: 0.4856, y: 0.9681 };
// From this frame the raincoat is in his hands, so it leaves the bench.
const LEAVE_COAT_FRAME = 65;
const LEAVE_COAT_SPRITE_ID = "raincot-1786797810954";

function createVinylTurningClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `vinyl-turning-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 60,
  }));

  return {
    id: "vinyl-turning-idle",
    frames,
    loop: true,
  };
}

function createWebflowTypingClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `webflow-typing-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));
  return { id: "webflow-typing-idle", frames, loop: true };
}

function createFrogJumpClip(): AnimationClip {
  // Frame names come from the spritesheet (public/assets/scene/frog-jump/frog-jump.json).
  const frames = Array.from({ length: 36 }, (_, index) => ({
    texture: Assets.get(`frog-jump-${index.toString().padStart(3, "0")}`) as Texture,
    durationMs: 71,
  }));
  return { id: "frog-jump-idle", frames, loop: true };
}

function createFrogIdleClip(): AnimationClip {
  // Frame names come from public/assets/scene/frog-idle/frog-idle.json.
  const frames = Array.from({ length: 36 }, (_, index) => ({
    texture: Assets.get(`frog-idle-${index.toString().padStart(3, "0")}`) as Texture,
    durationMs: 59,
  }));
  return { id: "frog-idle-idle", frames, loop: true };
}

function createCopperIdleClip(): AnimationClip {
  // Frame names come from public/assets/scene/copper-idle/copper-idle.json.
  const frames = Array.from({ length: 36 }, (_, index) => ({
    texture: Assets.get(`copper-idle-${index.toString().padStart(3, "0")}`) as Texture,
    durationMs: 59,
  }));
  return { id: "copper-idle-idle", frames, loop: true };
}

// Characters drawn from a 36-frame spritesheet named after their id. Moss's sheets are mirrored
// so the art faces right, like the other walkers.
// For the walks, only the first `frames` frames form a seamless loop, and `stride` is how far the
// planted foot travels per frame, as a fraction of the sprite's width.
// Frames 0-35 are the resting raven, 36-71 spread its wings. It rests a few idle
// loops (about 2s each) between wing spreads, unevenly so it does not feel clockwork.
const RAVEN_SEQUENCE = [5, 8, 6].flatMap((rests) => [
  ...Array.from({ length: rests * 36 }, (_, i) => i % 36),
  ...Array.from({ length: 36 }, (_, i) => 36 + i),
]);

const HOTSPOT_EDIT_ALPHA = 0.3;

const SHEET_ANIMATIONS = {
  "master-cocoon": { frameMs: 59, width: 981, height: 720, anchorX: 0.5, anchorY: 1 },
  "master-cocoon-update": { frameMs: 120, width: 981, height: 731, anchorX: 0.5, anchorY: 1 },
  "master-idle": { frameMs: 120, width: 900, height: 640, anchorX: 0.5, anchorY: 0.984 },
  "float-1": { frameMs: 117, width: 82, height: 308, anchorX: 0.5, anchorY: 1 },
  "float-2": { frameMs: 119, width: 106, height: 308, anchorX: 0.5, anchorY: 1 },
  "tubes": { frameMs: 120, width: 401, height: 800, anchorX: 0.5, anchorY: 1 },
  "vesper-update": { frameMs: 111, width: 233, height: 390, anchorX: 0.42, anchorY: 0.988 },
  "patrik-idle": { frameMs: 59, width: 283, height: 310, anchorX: 0.5, anchorY: 0.975 },
  "varn-idle": { frameMs: 59, width: 236, height: 380, anchorX: 0.5, anchorY: 0.99 },
  "vesper-idle": { frameMs: 100, width: 224, height: 390, anchorX: 0.38, anchorY: 0.975 },
  "creation-machine": { frameMs: 55, width: 316, height: 630, anchorX: 0.5, anchorY: 0.997 },
  "willow-tree": { frameMs: 64, width: 400, height: 369, anchorX: 0.48, anchorY: 0.99 },
  "raven": { frameMs: 59, sequence: RAVEN_SEQUENCE, width: 222, height: 94, anchorX: 0.5, anchorY: 0.913 },
  "mecha-frog-wave": { frameMs: 66, width: 195, height: 137, anchorX: 0.5, anchorY: 0.99 },
  "mecha-frog-look-up": { frameMs: 59, width: 136, height: 183, anchorX: 0.5, anchorY: 0.99 },
  "mecha-frog-crouch": { frameMs: 59, width: 199, height: 137, anchorX: 0.5, anchorY: 0.98 },
  "mechanical-frog-tamer": { frameMs: 59, width: 181, height: 298, anchorX: 0.5, anchorY: 0.945 },
  "moss-idle": { frameMs: 59, width: 223, height: 347, anchorX: 0.5, anchorY: 0.97 },
  "moss-walk": { frameMs: 36, frames: 29, stride: 0.0167, width: 265, height: 349, anchorX: 0.5, anchorY: 0.95 },
  "moss-pickup": { frameMs: 75, width: 340, height: 351, anchorX: 0.41, anchorY: 0.95 },
  "moss-lantern-walk": { frameMs: 36, frames: 29, stride: 0.021, width: 276, height: 349, anchorX: 0.49, anchorY: 0.95 },
};

type SheetAnimationId = keyof typeof SHEET_ANIMATIONS;

const isSheetAnimation = (id: string | undefined): id is SheetAnimationId =>
  Boolean(id && id in SHEET_ANIMATIONS);

function createSheetClip(id: SheetAnimationId): AnimationClip {
  const animation = SHEET_ANIMATIONS[id];
  const length = "frames" in animation ? animation.frames : 36;
  const order = "sequence" in animation ? animation.sequence : Array.from({ length }, (_, i) => i);
  const frames = order.map((index) => ({
    texture: Assets.get(`${id}-${index.toString().padStart(3, "0")}`) as Texture,
    durationMs: SHEET_ANIMATIONS[id].frameMs,
  }));
  return { id: `${id}-idle`, frames, loop: true };
}

function createTypingGentlyClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `typing-gently-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));
  return { id: "typing-gently-idle", frames, loop: true };
}

function createTheHandsEmergeFroClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `the-hands-emerge-fro-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));
  return { id: "the-hands-emerge-fro-idle", frames, loop: true };
}

function createDontChangeTheImaClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `dont-change-the-ima-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 200, // slower than normal (80ms)
  }));
  return { id: "dont-change-the-ima-idle", frames, loop: true };
}

function createAnimateOnlySubtleClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `animate-only-subtle-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));
  return { id: "animate-only-subtle-idle", frames, loop: true };
}

function createCharacterSlightlyTClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `character-slightly-t-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));
  return { id: "character-slightly-t-idle", frames, loop: true };
}

function createSmallBreathAndBreClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `small-breath-and-bre-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));
  return { id: "small-breath-and-bre-idle", frames, loop: true };
}

function createTwoCharacterFightClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `two-character-fight-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));

  return {
    id: "two-character-fight-idle",
    frames,
    loop: true,
  };
}

function createWorkingDeskClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");
    return `working-desk-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));

  return {
    id: "working-desk-idle",
    frames,
    loop: true,
  };
}

function createStatueAnimatedSprite(config: SceneSpriteConfig): AnimatedSprite {
  const textures = Array.from({ length: 36 }, (_, i) => {
    const alias = `statue-${i.toString().padStart(3, "0")}`;
    return Assets.get(alias) as Texture;
  });
  const sprite = new AnimatedSprite(textures);
  sprite.label = config.id;
  sprite.animationSpeed = config.animSpeed ?? 0.3;
  sprite.loop = false;
  sprite.anchor.set(config.anchorX ?? 0.5, config.anchorY ?? 1);
  sprite.position.set(config.x, config.y);
  sprite.width = config.width;
  sprite.height = config.height;
  sprite.zIndex = config.zIndex ?? 0;
  sprite.alpha = config.alpha ?? 1;
  sprite.rotation = config.rotation ?? 0;
  const restFrame = config.animStopFrame ?? 0;
  sprite.gotoAndStop(restFrame);
  return sprite;
}

function createWindTurbineClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `wind-turbine-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 90,
  }));

  return {
    id: "wind-turbine-idle",
    frames,
    loop: true,
  };
}

function createUfoIdleClip(): AnimationClip {
  const frames = Array.from({ length: 21 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `ufo-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 140,
  }));

  return {
    id: "ufo-idle",
    frames,
    loop: true,
  };
}

function createSceneTwoCharacterClip(): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `scene2-character-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 90,
  }));

  return {
    id: "scene2-character-idle",
    frames,
    loop: true,
  };
}

function createSceneTwoCharacterWalkClip(): AnimationClip {
  const totalFrames = 34;
  const activeFrames = Math.max(1, totalFrames - SCENE_TWO_WALK_TRIM_TRAILING_FRAMES);
  const frames = Array.from({ length: activeFrames }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `scene2-character-walk-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 72,
  }));

  return {
    id: "scene2-character-walk",
    frames,
    loop: true,
  };
}

// The V2 walk frames are drawn on a smaller canvas than the idle frames, so the
// walk size is idle size * (canvas ratio) * 1.2 to keep the character the same on-screen size.
const CHARACTER_V2_WALK_WIDTH_RATIO = 1.37;
const CHARACTER_V2_WALK_HEIGHT_RATIO = 0.98;

function createCharacterV2Clip(kind: "idle" | "walk", durationMs: number): AnimationClip {
  const frames = Array.from({ length: 36 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `character-v2-${kind}-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs,
  }));

  return {
    id: `character-v2-${kind}`,
    frames,
    loop: true,
  };
}

function createSceneTwoCharacterTalkClip(): AnimationClip {
  const frames = Array.from({ length: 25 }, (_, index) => {
    const frameNumber = index.toString().padStart(3, "0");

    return `scene2-character-talk-${frameNumber}`;
  }).map((assetId) => ({
    texture: Assets.get(assetId) as Texture,
    durationMs: 80,
  }));

  return {
    id: "scene2-character-talk",
    frames,
    loop: true,
  };
}

function getRenderResolution() {
  if (typeof window === "undefined") {
    return 1;
  }

  return Math.min(window.devicePixelRatio || 1, MAX_RENDER_RESOLUTION);
}

// Default size and anchor of each animated preset, used to keep the same on-screen
// scale when a move action swaps one animation for another.
const MOVE_ANIMATIONS: Record<
  string,
  { clip: () => AnimationClip; width: number; height: number; anchorX: number; anchorY: number }
> = {
  cat: { clip: createSceneCatIdleClip, width: 99, height: 68, anchorX: 0.5, anchorY: 1 },
  "character-idle": { clip: createCharacterIdleClip, width: 215, height: 354, anchorX: 0.5, anchorY: 1 },
  "wind-turbine": { clip: createWindTurbineClip, width: 306, height: 249, anchorX: 0.5, anchorY: 1 },
  "working-desk": { clip: createWorkingDeskClip, width: 300, height: 300, anchorX: 0.5, anchorY: 1 },
  "vinyl-turning": { clip: createVinylTurningClip, width: 200, height: 141, anchorX: 0.5, anchorY: 1 },
  "two-character-fight": { clip: createTwoCharacterFightClip, width: 200, height: 309, anchorX: 0.5, anchorY: 1 },
  "small-breath-and-bre": { clip: createSmallBreathAndBreClip, width: 261, height: 204, anchorX: 0.5, anchorY: 1 },
  "character-slightly-t": { clip: createCharacterSlightlyTClip, width: 404, height: 174, anchorX: 0.5, anchorY: 1 },
  "animate-only-subtle": { clip: createAnimateOnlySubtleClip, width: 404, height: 174, anchorX: 0.5, anchorY: 1 },
  "dont-change-the-ima": { clip: createDontChangeTheImaClip, width: 206, height: 295, anchorX: 0.5, anchorY: 1 },
  "the-hands-emerge-fro": { clip: createTheHandsEmergeFroClip, width: 218, height: 192, anchorX: 0.5, anchorY: 1 },
  "typing-gently": { clip: createTypingGentlyClip, width: 506, height: 326, anchorX: 0.5, anchorY: 1 },
  "webflow-typing": { clip: createWebflowTypingClip, width: 516, height: 327, anchorX: 0.5, anchorY: 1 },
  "frog-jump": { clip: createFrogJumpClip, width: 160, height: 150, anchorX: 0.49, anchorY: 0.73 },
  "frog-idle": { clip: createFrogIdleClip, width: 96, height: 75, anchorX: 0.5, anchorY: 0.97 },
  "copper-idle": { clip: createCopperIdleClip, width: 360, height: 554, anchorX: 0.5, anchorY: 0.97 },
  "raven": { clip: () => createSheetClip("raven"), ...SHEET_ANIMATIONS["raven"] },
  "willow-tree": { clip: () => createSheetClip("willow-tree"), ...SHEET_ANIMATIONS["willow-tree"] },
  "creation-machine": { clip: () => createSheetClip("creation-machine"), ...SHEET_ANIMATIONS["creation-machine"] },
  "master-cocoon": { clip: () => createSheetClip("master-cocoon"), ...SHEET_ANIMATIONS["master-cocoon"] },
  "master-cocoon-update": { clip: () => createSheetClip("master-cocoon-update"), ...SHEET_ANIMATIONS["master-cocoon-update"] },
  "master-idle": { clip: () => createSheetClip("master-idle"), ...SHEET_ANIMATIONS["master-idle"] },
  "float-1": { clip: () => createSheetClip("float-1"), ...SHEET_ANIMATIONS["float-1"] },
  "float-2": { clip: () => createSheetClip("float-2"), ...SHEET_ANIMATIONS["float-2"] },
  "tubes": { clip: () => createSheetClip("tubes"), ...SHEET_ANIMATIONS["tubes"] },
  "vesper-update": { clip: () => createSheetClip("vesper-update"), ...SHEET_ANIMATIONS["vesper-update"] },
  "patrik-idle": { clip: () => createSheetClip("patrik-idle"), ...SHEET_ANIMATIONS["patrik-idle"] },
  "varn-idle": { clip: () => createSheetClip("varn-idle"), ...SHEET_ANIMATIONS["varn-idle"] },
  "vesper-idle": { clip: () => createSheetClip("vesper-idle"), ...SHEET_ANIMATIONS["vesper-idle"] },
  "mecha-frog-wave": { clip: () => createSheetClip("mecha-frog-wave"), ...SHEET_ANIMATIONS["mecha-frog-wave"] },
  "mecha-frog-look-up": { clip: () => createSheetClip("mecha-frog-look-up"), ...SHEET_ANIMATIONS["mecha-frog-look-up"] },
  "mecha-frog-crouch": { clip: () => createSheetClip("mecha-frog-crouch"), ...SHEET_ANIMATIONS["mecha-frog-crouch"] },
  "mechanical-frog-tamer": { clip: () => createSheetClip("mechanical-frog-tamer"), ...SHEET_ANIMATIONS["mechanical-frog-tamer"] },
  "moss-idle": { clip: () => createSheetClip("moss-idle"), ...SHEET_ANIMATIONS["moss-idle"] },
  "moss-walk": { clip: () => createSheetClip("moss-walk"), ...SHEET_ANIMATIONS["moss-walk"] },
  "moss-pickup": { clip: () => createSheetClip("moss-pickup"), ...SHEET_ANIMATIONS["moss-pickup"] },
  "moss-lantern-walk": { clip: () => createSheetClip("moss-lantern-walk"), ...SHEET_ANIMATIONS["moss-lantern-walk"] },
};

// The frog leaves the ground about this far into its clip and lands symmetrically.
const HOP_TAKEOFF = 0.22;

const getJumpHeight = (action: SceneMoveActionConfig) =>
  action.jumpHeight ?? (action.animation === "frog-jump" ? 80 : 0);

export class PixelSceneController {
  constructor(private readonly options: PixelSceneControllerOptions = {}) {}

  private app: Application | null = null;
  private host: HTMLElement | null = null;
  private world: Container | null = null;
  private layers: SceneLayers | null = null;
  private scaledSceneRoot: Container | null = null;
  private environmentSpritesById = new Map<string, Sprite>();
  private layoutEditableSpritesById = new Map<string, LayoutEditableSpriteRuntime>();
  /** Sprites this build could not draw. They stay in every snapshot, or saving would delete them. */
  private skippedSprites: LayoutSpriteSnapshot[] = [];
  private collectedLayoutSpriteIds = new Set<string>();
  private customLightsById = new Map<string, CustomLightRuntime>();
  private runtimeSmokeSystemsById = new Map<string, SceneThreeChimneySmokeSystem>();
  private actorEntities: UpdatableActor[] = [];
  /** How far the visitor has dragged the view from the centre, in screen pixels. */
  private look = { x: 0, y: 0 };
  private leave: {
    sprite: Sprite;
    elapsed: number;
    done: (finished: boolean) => void;
  } | null = null;
  private leaveFrames: Promise<unknown> | null = null;
  private laptop: {
    sprite: Sprite;
    animator: SpriteAnimator;
    idle: AnimationClip;
    state: "typing" | "closing" | "closed" | "opening";
    elapsed: number;
    /** Stays shut until openLaptop(). */
    held: boolean;
  } | null = null;
  private environmentAnimators: UpdatableActor[] = [];
  private effectSystems: UpdatableActor[] = [];
  private characterEntity: SceneActorEntity<"idle" | "closeLaptop" | "standUp" | "walk" | "exit"> | null = null;
  private rainSystem: RainSystem | null = null;
  private puddleShimmerSystem: PuddleShimmerSystem | null = null;
  private lampLightSystem: LampLightSystem | null = null;
  private lampReflectionSystem: LampReflectionSystem | null = null;
  private lampMoteSystem: LampMoteSystem | null = null;
  private lampShadowSystem: LampShadowSystem | null = null;
  private sceneTwoLampLightSystem: SceneTwoLampLightSystem | null = null;
  private sceneTwoLampMoteSystem: SceneTwoLampMoteSystem | null = null;
  private actorCharacterShadowSystem: WalkInCharacterShadowSystem | null = null;
  private walkInCharacterShadowSystem: WalkInCharacterShadowSystem | null = null;
  private sceneThreeLampLightSystem: SceneThreeLampLightSystem | null = null;
  private sceneThreeLampMoteSystem: SceneThreeLampMoteSystem | null = null;
  private sceneThreeChimneySmokeSystem: SceneThreeChimneySmokeSystem | null = null;
  private shootingStarSystem: ShootingStarSystem | null = null;
  private sceneWalkInCharacterRuntime: SceneWalkInCharacterRuntime | null = null;
  private lightingEnabled = true;
  private ditherFilter: DitherFilter | null = null;
  private characterBubble: BubbleRuntime = {
    sprite: null,
    text: null,
    state: "hidden",
    visibleElapsedMs: 0,
    visibleDurationMs: BUBBLE_VISIBLE_MS,
    typingElapsedMs: 0,
    displayedTextLength: 0,
    baseX: 960,
    baseY: 580,
    baseWidth: 320,
    baseHeight: 118,
    followSprite: null,
    offsetX: 48,
    offsetY: -18,
  };
  private catBubble: BubbleRuntime = {
    sprite: null,
    text: null,
    state: "hidden",
    visibleElapsedMs: 0,
    visibleDurationMs: BUBBLE_VISIBLE_MS,
    typingElapsedMs: 0,
    displayedTextLength: 0,
    baseX: 1098,
    baseY: 833,
    baseWidth: 104,
    baseHeight: 107,
    followSprite: null,
    offsetX: -16,
    offsetY: -10,
  };
  private characterBubbleMessageIndex = 0;
  private activeCharacterBubbleMessageIndex = 0;
  private activeCharacterBubbleOverrideMessage: string | null = null;
  private actionMenuIcons: ActionMenuIconRuntime[] = [];
  private hoveredSpriteId: string | null = null;
  private hoverHint: { kind: HoverHintKind; label: string; graphic: ReturnType<typeof createHoverHint> } | null = null;
  private hoverHintElapsedMs = 0;
  private actionMenuIconsState: ActionMenuIconsState = "hidden";
  private actionMenuIconsElapsedMs = 0;
  private actionMenuAnchor: ActionMenuAnchor | null = null;
  private actionMenuConfigByObjectId = new Map(
    objectActionMenus.map((config) => [config.objectId, config]),
  );
  private assetsLoaded = false;
  private isLayoutModeEnabled = false;
  // False while loading and after destroy. The sprite list is incomplete then,
  // and emitting it would make the editor auto-save an empty scene.
  private isSceneBuilt = false;
  private _bgVideoElements: HTMLVideoElement[] = [];
  get isInLayoutMode() { return this.isLayoutModeEnabled; }
  private selectedLayoutSpriteId: string | null = null;
  private activeLayoutDrag: ActiveLayoutDrag | null = null;
  private readonly sceneId: SceneId = this.options.sceneId ?? "scene-builder";

  private hasTextureAsset(assetId: string) {
    try {
      return Boolean(Assets.get(assetId));
    } catch {
      return false;
    }
  }

  private static isVideoSrc(src: string) {
    return /\.(mp4|webm)(\?|$)/i.test(src);
  }

  private createVideoBackgroundSprite(src: string): Sprite | null {
    const texture = Assets.get<Texture>(src);
    if (!texture) return null;

    // Ensure video element is playing with correct settings
    const rawSource = texture.source as { resource?: unknown };
    const video = rawSource?.resource instanceof HTMLVideoElement ? rawSource.resource : null;
    if (video) {
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.playbackRate = this.options.runtimeSceneBackgroundPlaybackRate ?? 1;
      this._bgVideoElements.push(video);
      void video.play().catch(() => { /* autoplay may require user gesture */ });
    }

    const sprite = new Sprite(texture);
    sprite.label = backgroundSprite.id;
    sprite.anchor.set(0.5, 0.5);
    sprite.position.set(VIRTUAL_WIDTH * 0.5, VIRTUAL_HEIGHT * 0.5);

    // texture.width/height are available after Assets.load resolves
    const w = texture.width;
    const h = texture.height;
    if (w && h) {
      sprite.scale.set(Math.max(VIRTUAL_WIDTH / w, VIRTUAL_HEIGHT / h));
    }

    return sprite;
  }

  /**
   * Draws a frame and returns the canvas holding it. Read it right away: the browser
   * clears a WebGL canvas once the current task ends.
   */
  renderFrame() {
    if (!this.app) return null;
    this.app.render();
    return this.app.canvas;
  }

  async mount(host: HTMLElement) {
    this.host = host;

    const app = new Application();
    await app.init({
      antialias: false,
      autoDensity: true,
      backgroundAlpha: 0,
      preference: "webgl",
      resolution: getRenderResolution(),
      width: Math.max(host.clientWidth, 1),
      height: Math.max(host.clientHeight, 1),
    });

    app.canvas.style.width = "100%";
    app.canvas.style.height = "100%";
    app.canvas.style.display = "block";
    app.canvas.setAttribute("aria-hidden", "true");

    if (this.host !== host) {
      app.destroy(true, {
        children: true,
      });
      return;
    }

    this.app = app;
    host.appendChild(app.canvas);
    app.canvas.addEventListener("pointerdown", this.handleLookStart);

    await this.loadAssets();
    this.buildScene();
    this.resize(host.clientWidth, host.clientHeight);
    this.startLoop();
  }

  resize(width: number, height: number) {
    if (!this.app || !this.world) {
      return;
    }

    const safeWidth = Math.max(width, 1);
    const safeHeight = Math.max(height, 1);

    this.app.renderer.resize(safeWidth, safeHeight);
    this.ditherFilter?.setResolution(safeWidth, safeHeight);

    this.world.scale.set(calculateCoverLayout(safeWidth, safeHeight).scale);
    this.placeCamera();
  }

  /** Centres the scene, moved by wherever the visitor has dragged it, never past its edges. */
  private placeCamera() {
    if (!this.app || !this.world) return;
    const { width, height } = this.app.screen;
    const layout = calculateCoverLayout(width, height);
    // How far the centred scene can move before an edge would show.
    const roomX = -layout.offsetX;
    const roomY = -layout.offsetY;
    this.look.x = Math.max(-roomX, Math.min(roomX, this.look.x));
    this.look.y = Math.max(-roomY, Math.min(roomY, this.look.y));
    this.world.position.set(layout.offsetX + this.look.x, layout.offsetY + this.look.y);
  }

  // A finger held on the scene and dragged looks around the parts a small screen cuts off.
  private readonly handleLookStart = (down: PointerEvent) => {
    if (down.pointerType === "mouse" || !down.isPrimary || this.isLayoutModeEnabled) return;
    let last = { x: down.clientX, y: down.clientY };
    let dragging = false;

    const move = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      // A tap that wobbles is still a tap.
      if (!dragging && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 10) return;
      // A drag must not also tap what it started or ended on.
      if (!dragging && this.app) this.app.stage.interactiveChildren = false;
      dragging = true;
      this.look.x += event.clientX - last.x;
      this.look.y += event.clientY - last.y;
      last = { x: event.clientX, y: event.clientY };
      this.placeCamera();
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      // After Pixi has dealt with this release.
      setTimeout(() => {
        if (this.app?.stage) this.app.stage.interactiveChildren = true;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  syncSceneState(state: Pick<GameState, "hiddenSceneObjectIds" | "flags">) {
    for (const [objectId, sprite] of this.environmentSpritesById.entries()) {
      if (objectId === "trash") {
        const isAnimatedTrashVisible = state.flags.trash_mouse_awake === true;
        sprite.visible = !isAnimatedTrashVisible;
        sprite.eventMode = sprite.visible && this.isSpriteTappable(objectId) ? "static" : "none";
        continue;
      }

      if (objectId === "trash-active") {
        const isAnimatedTrashVisible = state.flags.trash_mouse_awake === true;
        sprite.visible = isAnimatedTrashVisible;
        sprite.eventMode = "none";
        continue;
      }

      const isHidden = state.hiddenSceneObjectIds.includes(objectId);
      sprite.visible = !isHidden;
      sprite.eventMode = sprite.visible && this.isSpriteTappable(objectId) ? "static" : "none";
    }
  }

  destroy() {
    this.isSceneBuilt = false;
    this.sequence = null;
    if (this.app?.ticker) {
      this.app.ticker.remove(this.handleTick);
    }

    this.actorEntities = [];
    this.environmentAnimators = [];
    this.laptop = null;
    this.leave?.done(false);
    this.leave = null;
    if (this.leaveFrames) {
      // About 100 MB of pictures: let go once nothing draws them any more.
      this.leaveFrames = null;
      setTimeout(() => void Assets.unload(LEAVE_FRAMES), 500);
    }
    this.look = { x: 0, y: 0 };
    this.effectSystems = [];
    this.characterEntity = null;
    this.rainSystem?.destroy();
    this.rainSystem = null;
    this.puddleShimmerSystem?.destroy();
    this.puddleShimmerSystem = null;
    this.lampLightSystem?.destroy();
    this.lampLightSystem = null;
    this.lampReflectionSystem?.destroy();
    this.lampReflectionSystem = null;
    this.lampMoteSystem?.destroy();
    this.lampMoteSystem = null;
    this.lampShadowSystem?.destroy();
    this.lampShadowSystem = null;
    this.sceneTwoLampLightSystem?.destroy();
    this.sceneTwoLampLightSystem = null;
    this.sceneTwoLampMoteSystem?.destroy();
    this.sceneTwoLampMoteSystem = null;
    this.actorCharacterShadowSystem?.destroy();
    this.actorCharacterShadowSystem = null;
    this.walkInCharacterShadowSystem?.destroy();
    this.walkInCharacterShadowSystem = null;
    this.sceneThreeLampLightSystem?.destroy();
    this.sceneThreeLampLightSystem = null;
    this.sceneThreeLampMoteSystem?.destroy();
    this.sceneThreeLampMoteSystem = null;
    for (const runtime of this.customLightsById.values()) {
      runtime.particleSystem?.destroy();
    }
    this.sceneThreeChimneySmokeSystem?.destroy();
    this.sceneThreeChimneySmokeSystem = null;
    for (const system of this.runtimeSmokeSystemsById.values()) {
      system.destroy();
    }
    this.runtimeSmokeSystemsById.clear();
    this.shootingStarSystem?.destroy();
    this.shootingStarSystem = null;
    this.sceneWalkInCharacterRuntime = null;
    this.ditherFilter = null;
    this.characterBubble = {
      sprite: null,
      text: null,
      state: "hidden",
      visibleElapsedMs: 0,
    visibleDurationMs: BUBBLE_VISIBLE_MS,
      typingElapsedMs: 0,
      displayedTextLength: 0,
      baseX: 960,
      baseY: 580,
      baseWidth: 320,
      baseHeight: 118,
      followSprite: null,
      offsetX: 48,
      offsetY: -18,
    };
    this.catBubble = {
      sprite: null,
      text: null,
      state: "hidden",
      visibleElapsedMs: 0,
    visibleDurationMs: BUBBLE_VISIBLE_MS,
      typingElapsedMs: 0,
      displayedTextLength: 0,
      baseX: 1098,
      baseY: 833,
      baseWidth: 104,
      baseHeight: 107,
      followSprite: null,
      offsetX: -16,
      offsetY: -10,
    };
    this.characterBubbleMessageIndex = 0;
    this.activeCharacterBubbleMessageIndex = 0;
    this.activeCharacterBubbleOverrideMessage = null;
    this.environmentSpritesById = new Map();
    this.layoutEditableSpritesById = new Map();
    this.actionMenuIcons = [];
    this.actionMenuIconsState = "hidden";
    this.actionMenuIconsElapsedMs = 0;
    this.isLayoutModeEnabled = false;
    this.selectedLayoutSpriteId = null;
    this.activeLayoutDrag = null;
    this.layers = null;
    this.scaledSceneRoot = null;
    this.world = null;
    this.assetsLoaded = false;

    for (const vid of this._bgVideoElements) {
      vid.pause();
    }
    this._bgVideoElements = [];

    if (this.app) {
      this.app.destroy(true, {
        children: true,
      });
      this.app = null;
    }

    this.host = null;
  }

  setRainEnabled(enabled: boolean) {
    this.rainSystem?.setEnabled(enabled);
  }

  setShootingStarsEnabled(enabled: boolean) {
    this.shootingStarSystem?.setEnabled(enabled);
  }

  setRainGround(depth: number, line?: number) {
    this.rainSystem?.setGround(depth, line);
  }

  updateRainLayerConfig(layerIndex: number, patch: import("./effects/rain-config").RainLayerPatch) {
    this.rainSystem?.updateLayerConfig(layerIndex, patch);
  }

  setLightingEnabled(enabled: boolean) {
    this.lightingEnabled = enabled;
    this.lampLightSystem?.setEnabled(enabled);
    this.lampReflectionSystem?.setEnabled(enabled);
    this.lampShadowSystem?.setEnabled(enabled);
    this.sceneTwoLampLightSystem?.setEnabled(enabled);
    this.sceneTwoLampMoteSystem?.container && (this.sceneTwoLampMoteSystem.container.visible = enabled);
    this.sceneThreeLampLightSystem?.setEnabled(enabled);
    this.sceneThreeLampMoteSystem?.container && (this.sceneThreeLampMoteSystem.container.visible = enabled);
    this.sceneThreeChimneySmokeSystem?.setEnabled(enabled);
    for (const runtime of this.customLightsById.values()) {
      runtime.sprite.visible = enabled;
      runtime.particleSystem?.setEnabled(enabled);
    }
  }

  showCharacterBubble(message: string) {
    this.activeCharacterBubbleOverrideMessage = message;
    this.showBubble("character");
  }

  startWalkIn() {
    const runtime = this.sceneWalkInCharacterRuntime;
    if (!runtime?.isWalkingIn || this.isLayoutModeEnabled || !this.scaledSceneRoot) return;
    // The scene is drawn smaller than the screen, so x = 0 is well inside it. Start a
    // full sprite width beyond the real left edge.
    runtime.sprite.position.x = this.scaledSceneRoot.toLocal({ x: 0, y: 0 }).x - runtime.walkWidth;
    runtime.targetX = runtime.idleX;
  }

  private finishWalkIn() {
    const runtime = this.sceneWalkInCharacterRuntime;
    if (!runtime?.isWalkingIn) return;
    runtime.isWalkingIn = false;
    runtime.targetX = null;
    runtime.sprite.position.x = runtime.idleX;
    runtime.sprite.scale.x = Math.abs(runtime.sprite.scale.x);
    runtime.animator.setSize(runtime.idleWidth, runtime.height);
    runtime.animator.play(runtime.idleClip);
    this.syncWalkInCharacterShadow();
  }

  setLayoutMode(enabled: boolean) {
    this.isLayoutModeEnabled = enabled;
    // The editor can pick any animation, so it needs all of them.
    if (enabled) void Assets.load(onDemandAssets());

    // Put moved sprites back before editing, so their saved position stays untouched.
    if (enabled) {
      this.finishWalkIn();
      this.stopSequence();
      for (const entry of this.layoutEditableSpritesById.values()) {
        this.resetLayoutSpriteMotion(entry);
      }
    }

    if (!enabled) {
      this.activeLayoutDrag = null;
    }

    for (const entry of this.layoutEditableSpritesById.values()) {
      if (entry.config.runtimeType === "hotspot") {
        entry.sprite.alpha = enabled ? HOTSPOT_EDIT_ALPHA : 0;
      }
    }

    this.refreshLayoutEditableSpriteInteractions();
    this.emitLayoutStateChange();
  }

  setSelectedLayoutSprite(spriteId: string | null) {
    if (spriteId && !this.layoutEditableSpritesById.has(spriteId)) {
      return;
    }

    this.selectedLayoutSpriteId = spriteId;
    this.emitLayoutStateChange();
  }

  nudgeSelectedLayoutSprite(dx: number, dy: number) {
    if (!this.isLayoutModeEnabled || !this.selectedLayoutSpriteId) return;
    const entry = this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId);
    if (!entry) return;
    this.stopSequence(); // editing ends a preview
    entry.sprite.position.set(
      Math.round(entry.sprite.position.x + dx),
      Math.round(entry.sprite.position.y + dy),
    );
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteInteraction(
    nextInteraction: Partial<NonNullable<SceneSpriteConfig["interaction"]>>,
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const currentInteraction = selectedSprite.config.interaction ?? {};
    const mergedInteraction = {
      ...currentInteraction,
      ...nextInteraction,
    };

    selectedSprite.config.interaction = Object.values(mergedInteraction).some(
      (value) => value !== undefined,
    )
      ? mergedInteraction
      : undefined;

    this.refreshLayoutEditableSpriteInteractions();
    this.rebuildActionMenuIcons();
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteRainSplash(
    nextRainSplash: Partial<SceneSpriteRainSplashConfig>,
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const currentRainSplash = selectedSprite.config.rainSplash ?? {};
    const mergedRainSplash = {
      ...currentRainSplash,
      ...nextRainSplash,
    };

    selectedSprite.config.rainSplash = Object.values(mergedRainSplash).some(
      (value) => value !== undefined,
    )
      ? mergedRainSplash
      : undefined;

    if (!selectedSprite.config.rainSplashSegments?.length && selectedSprite.config.rainSplash) {
      selectedSprite.config.rainSplashSegments = [selectedSprite.config.rainSplash];
    }

    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteVisuals(
    nextVisuals: Partial<SceneSpriteVisualConfig>,
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const currentVisuals = selectedSprite.config.visuals ?? {};
    const mergedVisuals = {
      ...currentVisuals,
      ...nextVisuals,
    };

    selectedSprite.config.visuals = Object.values(mergedVisuals).some(
      (value) => value !== undefined,
    )
      ? mergedVisuals
      : undefined;

    this.applyVisualsToLayoutSprite(selectedSprite);
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteLight(
    nextLight: Partial<SceneSpriteLightConfig>,
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite || selectedSprite.config.runtimeType !== "light") {
      return;
    }

    const currentLight = selectedSprite.config.light ?? {};
    const mergedLight = {
      ...currentLight,
      ...nextLight,
    };

    selectedSprite.config.light = Object.values(mergedLight).some(
      (value) => value !== undefined,
    )
      ? mergedLight
      : undefined;

    this.applyCustomLightConfig(selectedSprite.config.id);
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteSmokeControls(next: Partial<SceneSpriteRuntimeSmokeConfig>) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite || selectedSprite.config.runtimeType !== "smoke") {
      return;
    }

    selectedSprite.config.smokeControls = {
      ...(selectedSprite.config.smokeControls ?? {}),
      ...next,
    };

    const smokeSystem = this.runtimeSmokeSystemsById.get(selectedSprite.config.id);
    if (smokeSystem) {
      const sc = selectedSprite.config.smokeControls;
      smokeSystem.setControls({
        ...smokeSystem.getControls(),
        ...RUNTIME_SMOKE_DEFAULTS,
        ...sc,
      });
    }

    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteParticles(
    nextParticles: Partial<SceneSpriteParticleConfig>,
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite || selectedSprite.config.runtimeType !== "light") {
      return;
    }

    const currentParticles = selectedSprite.config.particles ?? {};
    const mergedParticles = {
      ...currentParticles,
      ...nextParticles,
    };

    selectedSprite.config.particles = Object.values(mergedParticles).some(
      (value) => value !== undefined,
    )
      ? mergedParticles
      : undefined;

    this.applyCustomLightConfig(selectedSprite.config.id);
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteAlpha(alpha: number) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite || !Number.isFinite(alpha)) {
      return;
    }

    selectedSprite.config.alpha = Math.max(0, Math.min(1, alpha));

    if (selectedSprite.config.runtimeType === "light") {
      this.applyCustomLightConfig(selectedSprite.config.id);
    } else {
      selectedSprite.sprite.alpha = selectedSprite.config.alpha;
    }

    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteAnimSpeed(speed: number) {
    const entry = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId) : null;
    if (!entry) return;
    entry.config.animSpeed = speed;
    if (entry.sprite instanceof AnimatedSprite) entry.sprite.animationSpeed = speed;
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteAnimStopFrame(frame: number) {
    const entry = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId) : null;
    if (!entry) return;
    entry.config.animStopFrame = frame;
    if (entry.sprite instanceof AnimatedSprite && !entry.sprite.playing) {
      entry.sprite.gotoAndStop(frame);
    } else if (entry.config.animControlEnabled && entry.animator?.baseClip) {
      const base = entry.animator.baseClip;
      entry.animator.forcePlay({
        ...base,
        frames: base.frames.slice(0, frame + 1),
        loop: frame > 0,
      });
    }
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteAnimControlEnabled(enabled: boolean) {
    const entry = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId) : null;
    if (!entry) return;
    entry.config.animControlEnabled = enabled;
    if (entry.animator?.baseClip) {
      const base = entry.animator.baseClip;
      if (enabled && entry.config.animStopFrame !== undefined) {
        entry.animator.forcePlay({
          ...base,
          frames: base.frames.slice(0, entry.config.animStopFrame + 1),
          loop: entry.config.animStopFrame > 0,
        });
      } else {
        entry.animator.forcePlay(base);
      }
    }
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteAnimClickFrame(frame: number) {
    const entry = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId) : null;
    if (!entry) return;
    entry.config.animClickFrame = frame;
    this.emitLayoutStateChange();
  }

  updateSelectedLayoutSpriteShadow(
    nextShadow: Partial<SceneSpriteProjectionShadowConfig>,
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const currentShadow = selectedSprite.config.shadow ?? {};
    selectedSprite.config.shadow = { ...currentShadow, ...nextShadow };

    this.applyShadowToLayoutSprite(selectedSprite);
    this.emitLayoutStateChange();
  }

  private clickAnimationTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private statueToggleState = new Map<string, 0 | 1>();

  triggerSpriteClickAnimation(spriteId: string) {
    const entry = this.layoutEditableSpritesById.get(spriteId);
    if (!entry) return;
    const frames = entry.config.interaction?.clickAnimateFrames;
    if (!frames?.length) return;
    this.playClickAnimation(spriteId, frames, entry.config.interaction?.clickAnimateFrameMs ?? 80);
  }

  private playClickAnimation(spriteId: string, frames: string[], frameMs: number) {
    const entry = this.layoutEditableSpritesById.get(spriteId);
    if (!entry) return;

    // Cancel any in-progress animation for this sprite
    const existing = this.clickAnimationTimers.get(spriteId);
    if (existing !== undefined) clearTimeout(existing);

    const sprite = entry.sprite;
    const originalTexture = sprite.texture;

    const playFrame = (index: number) => {
      if (index >= frames.length) {
        sprite.texture = originalTexture;
        this.clickAnimationTimers.delete(spriteId);
        return;
      }
      const src = frames[index]!;
      void Assets.load(src).then((texture: Texture) => {
        sprite.texture = texture;
        sprite.width = entry.config.width;
        sprite.height = entry.config.height;
        const timer = setTimeout(() => playFrame(index + 1), frameMs);
        this.clickAnimationTimers.set(spriteId, timer);
      });
    };

    playFrame(0);
  }

  private sequence: {
    steps: SceneSequenceStep[];
    index: number;
    preview: boolean;
  } | null = null;

  /** Runs the move action configured on `sourceId`. Returns false if nothing started. */
  runMoveAction(sourceId: string) {
    const action = this.layoutEditableSpritesById.get(sourceId)?.config.interaction?.moveAction;
    if (!action || this.isLayoutModeEnabled) return false;

    const targetId = action.targetSpriteId ?? sourceId;
    const entry = this.layoutEditableSpritesById.get(targetId);
    // One run at a time; the walking main character has its own movement system.
    if (!entry || entry.motion || entry.sprite === this.sceneWalkInCharacterRuntime?.sprite) {
      return false;
    }

    this.startMotion(entry, sourceId, action);
    return true;
  }

  /** The sequence, on any object in this scene, that waits for a conversation. */
  findDialogueSequence(dialogueId: string | undefined) {
    for (const entry of this.layoutEditableSpritesById.values()) {
      const sequence = entry.config.interaction?.sequence;
      if (sequence?.trigger === "dialogue" && sequence.dialogueId === dialogueId) return sequence;
    }
    return undefined;
  }

  isSequencePlaying() {
    return this.sequence !== null;
  }

  /** Plays steps one after another. A preview also works in layout mode and rewinds itself. */
  runSequence(steps: SceneSequenceStep[], preview = false) {
    if (preview) this.stopSequence();
    if (this.sequence || !steps.length || (this.isLayoutModeEnabled && !preview)) return false;
    // Every run starts from the saved positions.
    this.stopSequence();
    this.sequence = { steps, index: 0, preview };
    this.startSequenceStep();
    return true;
  }

  stopSequence() {
    this.sequence = null;
    for (const entry of this.layoutEditableSpritesById.values()) {
      if (entry.sequenceStart) this.resetLayoutSpriteMotion(entry);
    }
  }

  private startSequenceStep() {
    const sequence = this.sequence;
    if (!sequence) return;
    const step = sequence.steps[sequence.index];
    if (!step) {
      this.sequence = null;
      if (sequence.preview) {
        setTimeout(() => {
          if (!this.sequence) this.stopSequence();
        }, 1000);
      }
      this.refreshLayoutEditableSpriteInteractions();
      return;
    }
    sequence.index += 1;

    const entry = this.layoutEditableSpritesById.get(step.spriteId);
    if (!entry || entry.sprite === this.sceneWalkInCharacterRuntime?.sprite) {
      this.startSequenceStep();
      return;
    }
    if (entry.motion) this.resetLayoutSpriteMotion(entry);
    entry.sequenceStart ??= { x: entry.sprite.position.x, y: entry.sprite.position.y };
    // A step that only hides something must not flash a hidden object first.
    if (!(step.after === "hide" && step.durationMs <= 0)) entry.sprite.alpha = entry.config.alpha ?? 1;
    this.startMotion(entry, step.spriteId, {
      trigger: "click",
      animation: step.animation,
      dx: step.dx,
      dy: step.dy,
      durationMs: step.durationMs,
      endBehavior: step.after,
      flip: step.faceLeft,
      freeze: step.freeze,
    }, true);
  }

  private startMotion(
    entry: LayoutEditableSpriteRuntime,
    sourceId: string,
    action: SceneMoveActionConfig,
    inSequence = false,
  ) {
    const { sprite, config } = entry;
    const start = {
      x: sprite.position.x,
      y: sprite.position.y,
      width: Math.abs(sprite.width),
      height: Math.abs(sprite.height),
      anchorX: sprite.anchor.x,
      anchorY: sprite.anchor.y,
      scaleSign: Math.sign(sprite.scale.x) || 1,
      texture: sprite.texture,
      alpha: sprite.alpha,
    };

    let animator = entry.animator;
    const previousClip = animator?.currentClip ?? null;
    const previousSize = animator?.size;
    const wasPlaying = sprite instanceof AnimatedSprite && sprite.playing;
    let temporaryAnimator: SpriteAnimator | null = null;

    const animation = action.animation ? MOVE_ANIMATIONS[action.animation] : undefined;
    if (animation) {
      if (sprite instanceof AnimatedSprite) sprite.stop();
      if (!animator) {
        temporaryAnimator = new SpriteAnimator(sprite);
        animator = temporaryAnimator;
        this.environmentAnimators.push(temporaryAnimator);
      }
      const base = MOVE_ANIMATIONS[config.runtimeType ?? ""];
      const width = base ? animation.width * (start.width / base.width) : start.width;
      const height = base ? animation.height * (start.height / base.height) : start.height;
      if (base) sprite.anchor.set(animation.anchorX, animation.anchorY);
      animator.setSize(width, height);
      let clip = animation.clip();
      if (getJumpHeight(action) > 0) {
        // One loop of the clip per hop, so take-off and landing line up with the arc.
        const durationMs = action.durationMs / Math.max(1, action.hops ?? 1) / clip.frames.length;
        clip = { ...clip, frames: clip.frames.map((frame) => ({ ...frame, durationMs })) };
      }
      if (action.freeze) clip = { ...clip, frames: clip.frames.slice(-1) };
      // Keep the feet planted: play the walk exactly as fast as the sprite covers ground.
      const distance = Math.hypot(action.dx, action.dy);
      if (isSheetAnimation(action.animation) && distance > 0) {
        const sheet = SHEET_ANIMATIONS[action.animation];
        if ("stride" in sheet) {
          const durationMs = Math.max(16, (action.durationMs * sheet.stride * width) / distance);
          clip = { ...clip, frames: clip.frames.map((frame) => ({ ...frame, durationMs })) };
        }
      }
      animator.forcePlay(clip);
    }

    if (action.flip) sprite.scale.x *= -1;

    entry.motion = {
      sourceId,
      action,
      inSequence,
      origin: { x: start.x, y: start.y, width: start.width, height: start.height },
      elapsedMs: 0,
      returning: false,
      settled: false,
      restore: () => {
        if (temporaryAnimator) {
          const index = this.environmentAnimators.indexOf(temporaryAnimator);
          if (index >= 0) this.environmentAnimators.splice(index, 1);
          sprite.texture = start.texture;
        } else if (animation && animator && previousSize) {
          animator.setSize(previousSize.width, previousSize.height);
          if (previousClip) animator.forcePlay(previousClip);
        }
        if (wasPlaying && sprite instanceof AnimatedSprite) sprite.play();
        sprite.anchor.set(start.anchorX, start.anchorY);
        sprite.width = start.width;
        sprite.height = start.height;
        sprite.scale.x = Math.abs(sprite.scale.x) * start.scaleSign;
        sprite.alpha = start.alpha;
      },
    };
  }

  private updateLayoutSpriteMotion(entry: LayoutEditableSpriteRuntime, deltaMs: number) {
    const motion = entry.motion;
    if (!motion || motion.settled) return;

    const { action, origin } = motion;
    motion.elapsedMs += deltaMs;
    const progress = Math.min(1, motion.elapsedMs / Math.max(1, action.durationMs));
    let travelled = progress;
    let lift = 0;
    const jumpHeight = getJumpHeight(action);
    if (jumpHeight > 0 && progress < 1) {
      const hops = Math.max(1, Math.round(action.hops ?? 1));
      const hop = Math.floor(progress * hops);
      const inHop = progress * hops - hop;
      const air = Math.min(1, Math.max(0, (inHop - HOP_TAKEOFF) / (1 - HOP_TAKEOFF * 2)));
      travelled = (hop + air) / hops;
      lift = 4 * air * (1 - air) * jumpHeight;
    }
    if (motion.returning) travelled = 1 - travelled;
    motion.lift = lift;
    entry.sprite.position.set(
      origin.x + action.dx * travelled,
      origin.y + action.dy * travelled - lift,
    );

    if (progress >= 1) {
      if (action.endBehavior === "return" && !motion.returning) {
        motion.returning = true;
        motion.elapsedMs = 0;
        entry.sprite.scale.x *= -1;
      } else if (action.endBehavior === "return") {
        this.resetLayoutSpriteMotion(entry);
        this.options.onMoveActionFinished?.(motion.sourceId);
      } else {
        motion.restore();
        motion.settled = true;
        if (action.endBehavior === "hide") {
          entry.sprite.alpha = 0;
          entry.sprite.eventMode = "none";
        }
        if (motion.inSequence) {
          entry.motion = undefined;
          if (entry.config.shadow?.enabled) this.applyShadowToLayoutSprite(entry);
          this.startSequenceStep();
          return;
        }
        this.options.onMoveActionFinished?.(motion.sourceId);
      }
    }

    if (entry.config.shadow?.enabled) this.applyShadowToLayoutSprite(entry);
  }

  private resetLayoutSpriteMotion(entry: LayoutEditableSpriteRuntime) {
    const motion = entry.motion;
    const origin = entry.sequenceStart ?? motion?.origin;
    if (!origin) return;
    if (motion && !motion.settled) motion.restore();
    // After a sequence, a hidden object goes back to being hidden.
    const stayHidden = entry.sequenceStart && entry.config.initiallyHidden && !entry.revealed;
    entry.motion = undefined;
    entry.sequenceStart = undefined;
    entry.sprite.position.set(origin.x, origin.y);
    entry.sprite.alpha = stayHidden ? 0 : entry.config.alpha ?? 1;
    if (entry.config.shadow?.enabled) this.applyShadowToLayoutSprite(entry);
  }

  private applyShadowToLayoutSprite(entry: LayoutEditableSpriteRuntime) {
    const shadow = entry.config.shadow;
    const main = entry.sprite;

    if (!shadow?.enabled) {
      if (entry.shadowSprite) {
        entry.shadowSprite.parent?.removeChild(entry.shadowSprite);
        entry.shadowSprite.destroy();
        entry.shadowSprite = undefined;
      }
      return;
    }

    if (!entry.shadowSprite) {
      const s = new Sprite(main.texture);
      s.tint = 0x000000;
      s.label = `${entry.config.id}__shadow`;
      entry.shadowSprite = s;
    }

    const s = entry.shadowSprite;
    // The sprite can change layer after its shadow was made.
    if (main.parent && s.parent !== main.parent) main.parent.addChild(s);
    const angle = shadow.angle ?? 0;
    const length = shadow.length ?? 0.3;
    const alpha = shadow.alpha ?? 0.35;

    const flipY = shadow.flipY ?? false;
    const offsetX = shadow.offsetX ?? 0;
    const offsetY = shadow.offsetY ?? 0;
    s.texture = main.texture;
    const bottomY = main.position.y + Math.abs(main.height) * (1 - main.anchor.y)
      // A hopping sprite leaves its shadow on the ground.
      + (entry.motion?.lift ?? 0);
    s.width = Math.abs(main.width);
    s.height = Math.abs(main.height) * length;
    s.skew.x = angle;
    s.alpha = alpha;
    s.zIndex = (main.zIndex ?? 0) - 0.5;
    if (flipY) {
      s.anchor.set(main.anchor.x, 1);
      s.position.set(main.position.x + offsetX, bottomY + offsetY);
      s.scale.y = -Math.abs(s.scale.y);
    } else {
      s.anchor.set(main.anchor.x, 0);
      s.position.set(main.position.x + offsetX, bottomY + offsetY);
      s.scale.y = Math.abs(s.scale.y);
    }
    s.scale.x = main.scale.x < 0 ? -Math.abs(s.scale.x) : Math.abs(s.scale.x);
    s.visible = main.visible && main.alpha > 0;
  }

  setSelectedLayoutSpriteRainSplashSegments(
    segments: SceneSpriteRainSplashSegmentConfig[],
  ) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    selectedSprite.config.rainSplashSegments = segments.length > 0 ? segments : undefined;
    selectedSprite.config.rainSplash = segments[0];

    this.emitLayoutStateChange();
  }

  scaleSelectedLayoutSprite(multiplier: number) {
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      return;
    }

    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const nextWidth = Math.max(8, Math.round(Math.abs(selectedSprite.sprite.width) * multiplier));
    const nextHeight = Math.max(8, Math.round(Math.abs(selectedSprite.sprite.height) * multiplier));

    selectedSprite.config.width = nextWidth;
    selectedSprite.config.height = nextHeight;

    const scaleRuntimeType = selectedSprite.config.runtimeType;
    if ((scaleRuntimeType === "character" || scaleRuntimeType === "character-idle") && this.sceneWalkInCharacterRuntime) {
      const cr = this.sceneWalkInCharacterRuntime;
      cr.idleWidth = nextWidth;
      cr.height = nextHeight;
      cr.walkWidth = Math.round(nextWidth * cr.walkWidthRatio);
      cr.walkHeight = Math.round(nextHeight * cr.walkHeightRatio);
    }

    if (selectedSprite.animator) {
      selectedSprite.animator.setSize(nextWidth, nextHeight);
    } else {
      selectedSprite.sprite.width = nextWidth;
      selectedSprite.sprite.height = nextHeight;
    }
    this.emitLayoutStateChange();
  }

  setSizeSelectedLayoutSprite(width: number, height: number) {
    const w = Math.max(8, Math.round(width));
    const h = Math.max(8, Math.round(height));

    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) return;

    selectedSprite.config.width = w;
    selectedSprite.config.height = h;

    const runtimeType = selectedSprite.config.runtimeType;
    const isWalkCharacter = runtimeType === "character" || runtimeType === "character-idle";

    if (isWalkCharacter && this.sceneWalkInCharacterRuntime) {
      const cr = this.sceneWalkInCharacterRuntime;
      cr.idleWidth = w;
      cr.height = h;
      cr.walkWidth = Math.round(w * cr.walkWidthRatio);
      cr.walkHeight = Math.round(h * cr.walkHeightRatio);
    }

    // A light pulses around its base size every frame, so the base has to change too.
    const light = this.customLightsById.get(selectedSprite.config.id);
    if (light) {
      light.baseWidth = w;
      light.baseHeight = h;
    }

    if (selectedSprite.animator) {
      selectedSprite.animator.setSize(w, h);
    } else {
      selectedSprite.sprite.width = w;
      selectedSprite.sprite.height = h;
    }
    this.emitLayoutStateChange();
  }

  flipSelectedLayoutSpriteHorizontally() {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    selectedSprite.config.flipX = !selectedSprite.config.flipX || undefined;
    selectedSprite.sprite.scale.x *= -1;
    if (selectedSprite.config.shadow?.enabled) this.applyShadowToLayoutSprite(selectedSprite);
    this.emitLayoutStateChange();
  }

  offsetSelectedLayoutSpriteZIndex(delta: number) {
    if (!Number.isFinite(delta) || delta === 0) {
      return;
    }

    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    selectedSprite.sprite.zIndex = Math.round(selectedSprite.sprite.zIndex + delta);
    selectedSprite.sprite.parent?.sortChildren();
    this.emitLayoutStateChange();
  }

  bringSelectedLayoutSpriteToFront() {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const parent = selectedSprite.sprite.parent;

    if (!parent) {
      return;
    }

    const siblingZIndexes = parent.children
      .filter((child) => child !== selectedSprite.sprite)
      .map((child) => child.zIndex);
    const maxSiblingZIndex = siblingZIndexes.length > 0 ? Math.max(...siblingZIndexes) : 0;

    selectedSprite.sprite.zIndex = maxSiblingZIndex + 1;
    parent.sortChildren();
    this.emitLayoutStateChange();
  }

  sendSelectedLayoutSpriteToBack() {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    const parent = selectedSprite.sprite.parent;

    if (!parent) {
      return;
    }

    const siblingZIndexes = parent.children
      .filter((child) => child !== selectedSprite.sprite)
      .map((child) => child.zIndex);
    const minSiblingZIndex = siblingZIndexes.length > 0 ? Math.min(...siblingZIndexes) : 0;

    selectedSprite.sprite.zIndex = minSiblingZIndex - 1;
    parent.sortChildren();
    this.emitLayoutStateChange();
  }

  setSelectedLayoutSpriteLayer(layerName: SceneLayerName) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite || !this.layers) {
      return;
    }

    const targetLayer = this.layers[layerName];

    if (!targetLayer) {
      return;
    }

    selectedSprite.sprite.removeFromParent();
    targetLayer.addChild(selectedSprite.sprite);
    selectedSprite.config.layer = layerName;
    this.emitLayoutStateChange();
  }

  setSelectedLayoutSpriteInitiallyHidden(hidden: boolean) {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;
    if (!selectedSprite) return;
    selectedSprite.config.initiallyHidden = hidden || undefined;
    this.emitLayoutStateChange();
  }

  deleteSelectedLayoutSprite() {
    const selectedSprite = this.selectedLayoutSpriteId
      ? this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId)
      : null;

    if (!selectedSprite) {
      return;
    }

    selectedSprite.sprite.removeFromParent();
    this.layoutEditableSpritesById.delete(selectedSprite.config.id);
    this.environmentSpritesById.delete(selectedSprite.config.id);
    const customLightRuntime = this.customLightsById.get(selectedSprite.config.id);
    customLightRuntime?.particleSystem?.destroy();
    this.customLightsById.delete(selectedSprite.config.id);

    const animatorIndex = this.environmentAnimators.findIndex(
      (entry) => selectedSprite.animator !== undefined && entry === selectedSprite.animator,
    );

    if (animatorIndex >= 0) {
      this.environmentAnimators.splice(animatorIndex, 1);
    }

    this.selectedLayoutSpriteId = null;
    this.emitLayoutStateChange();
  }

  getLayoutSnapshot() {
    return Array.from(this.layoutEditableSpritesById.values())
      .map((entry) => this.createLayoutSnapshot(entry))
      .concat(this.skippedSprites)
      .sort((left, right) => left.id.localeCompare(right.id));
  }

  getSelectedLayoutSpriteSnapshot() {
    if (!this.selectedLayoutSpriteId) {
      return null;
    }

    const entry = this.layoutEditableSpritesById.get(this.selectedLayoutSpriteId);

    if (!entry) {
      return null;
    }

    return this.createLayoutSnapshot(entry);
  }

  getSelectedLayoutSpriteInteraction() {
    if (!this.selectedLayoutSpriteId) {
      return null;
    }

    return this.getResolvedInteractionConfig(this.selectedLayoutSpriteId);
  }

  getLayoutSpriteSnapshotById(spriteId: string) {
    const entry = this.layoutEditableSpritesById.get(spriteId);

    if (!entry) {
      return null;
    }

    return this.createLayoutSnapshot(entry);
  }

  // Small image of what the sprite currently shows, for the editor's object pickers.
  getLayoutSpriteThumbnail(spriteId: string) {
    const texture = this.layoutEditableSpritesById.get(spriteId)?.sprite.texture;
    const source = texture?.source.resource as CanvasImageSource | undefined;
    if (!texture || !source) return undefined;

    const { x, y, width, height } = texture.frame;
    const resolution = texture.source.resolution;
    const scale = Math.min(1, 96 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));

    try {
      canvas.getContext("2d")?.drawImage(
        source,
        x * resolution,
        y * resolution,
        width * resolution,
        height * resolution,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      return canvas.toDataURL();
    } catch {
      return undefined;
    }
  }

  getSceneThreeSmokeControls() {
    return this.sceneThreeChimneySmokeSystem?.getControls() ?? null;
  }

  updateSceneThreeSmokeControls(nextControls: Partial<SceneThreeSmokeControls>) {
    this.sceneThreeChimneySmokeSystem?.setControls(nextControls);
  }

  /** Frees the images only earlier scenes used; the shared ones stay. */
  private async releaseOtherScenes(sceneAssets: { alias: string; src: string }[]) {
    const wanted = new Map<string, string>(sceneAssets.map(({ alias, src }) => [alias, src]));
    for (const layer of this.options.runtimeSceneBackgroundLayers ?? []) wanted.set(layer.src, layer.src);
    const background = this.options.runtimeSceneBackgroundSrc;
    if (background) wanted.set(background, background);
    for (const sprite of this.options.runtimeSceneSprites ?? []) {
      if (sprite.src) wanted.set(sprite.assetId, sprite.src);
    }

    const shared = new Set(
      (coreAssetsManifest.bundles[0]!.assets as { alias: string; src: string }[]).flatMap(
        ({ alias, src }) => [alias, src],
      ),
    );
    const wantedSrcs = new Set(wanted.values());
    const stale = [..._sceneImages].filter(([, src]) => !wantedSrcs.has(src));
    for (const [key, src] of stale) {
      _sceneImages.delete(key);
      if (shared.has(key) || shared.has(src)) continue;
      await Assets.unload(key).catch(() => {});
    }
    for (const [key, src] of wanted) _sceneImages.set(key, src);
  }

  private async loadAssets() {
    if (this.assetsLoaded) {
      this.options.onLoadProgress?.(1);
      return;
    }

    const onProgress = this.options.onLoadProgress;

    if (!_manifestInitialized) {
      await Assets.init({ manifest: coreAssetsManifest });
      _manifestInitialized = true;
    }

    const bundlesToLoad: string[] = [];
    if (!_loadedBundles.has("shared")) bundlesToLoad.push("shared");

    if (bundlesToLoad.length === 0) {
      onProgress?.(1);
    } else {
      const count = bundlesToLoad.length;
      for (let i = 0; i < count; i++) {
        const bundle = bundlesToLoad[i];
        const startP = i / count;
        const endP = (i + 1) / count;
        onProgress?.(startP);
        await Assets.loadBundle(bundle, (p: number) => {
          onProgress?.(startP + p * (endP - startP));
        });
        _loadedBundles.add(bundle);
      }
      onProgress?.(1);
    }

    const sceneAssets = onDemandAssets(this.options.runtimeSceneSprites ?? []);
    // Before loading, so the old and the new scene are never both in memory.
    if (isHandheld()) await this.releaseOtherScenes(sceneAssets);
    await Promise.all(
      sceneAssets.map(({ alias, src, fullSrc }) =>
        // A sheet without a half-size copy still has to show.
        Assets.load({ alias, src }).catch((error) => (fullSrc ? Assets.load(fullSrc) : Promise.reject(error))),
      ),
    );

    const bgSrcsToLoad: string[] = [];
    const bgVideoSrcsToLoad: string[] = [];
    if (this.options.runtimeSceneBackgroundLayers?.length) {
      for (const l of this.options.runtimeSceneBackgroundLayers) {
        (PixelSceneController.isVideoSrc(l.src) ? bgVideoSrcsToLoad : bgSrcsToLoad).push(l.src);
      }
    } else if (this.options.runtimeSceneBackgroundSrc) {
      (PixelSceneController.isVideoSrc(this.options.runtimeSceneBackgroundSrc) ? bgVideoSrcsToLoad : bgSrcsToLoad).push(this.options.runtimeSceneBackgroundSrc);
    }
    // Unload stale cached video textures before reloading — prevents dead texture on controller remount
    await Promise.allSettled(
      bgVideoSrcsToLoad.map((src) =>
        Assets.get(src) ? Assets.unload(src).catch(() => {}) : Promise.resolve(),
      ),
    );
    await Promise.allSettled([
      ...bgSrcsToLoad.map((src) =>
        Assets.load(src).catch((error) => {
          console.error("[PixelSceneController] Failed to load runtime background", { sceneId: this.sceneId, src, error });
        }),
      ),
      ...bgVideoSrcsToLoad.map((src) =>
        Assets.load({ src, data: { autoPlay: true, loop: true, muted: true } }).catch((error) => {
          console.error("[PixelSceneController] Failed to load video background", { sceneId: this.sceneId, src, error });
        }),
      ),
    ]);

    const runtimeSpriteAssets = (this.options.runtimeSceneSprites ?? []).filter(
      (sprite): sprite is SceneSpriteConfig & { src: string } => Boolean(sprite.src),
    );

    if (runtimeSpriteAssets.length > 0) {
      await Promise.allSettled(
        runtimeSpriteAssets.map((sprite) =>
          Assets.load({
            alias: sprite.assetId,
            src: sprite.src!,
          }).catch((error) => {
            console.error("[PixelSceneController] Failed to load runtime sprite asset", {
              sceneId: this.sceneId,
              spriteId: sprite.id,
              assetId: sprite.assetId,
              src: sprite.src,
              error,
            });
          }),
        ),
      );
    }

    this.assetsLoaded = true;
    this.options.onLoadProgress?.(1);
  }

  private buildScene() {
    if (!this.app) {
      return;
    }

    const sceneDefinition = sceneRegistry[this.sceneId];
    const hasRuntimeSceneSprites =
      this.sceneId !== "scene-builder" && (this.options.runtimeSceneSprites?.length ?? 0) > 0;

    const world = new Container();
    world.sortableChildren = true;
    const ditherFilter = new DitherFilter();
    const scaledSceneRoot = new Container();
    scaledSceneRoot.scale.set(SCENE_SPRITE_SCALE);
    scaledSceneRoot.position.set(
      (1 - SCENE_SPRITE_SCALE) * 0.5 * VIRTUAL_WIDTH,
      (1 - SCENE_SPRITE_SCALE) * VIRTUAL_HEIGHT + SCENE_SPRITE_OFFSET_Y,
    );
    scaledSceneRoot.eventMode = "static";
    // Keep the current visual composition, but expand the interaction bounds so
    // sprites dragged near the left/right edges remain hittable after the scene
    // root is scaled down and shifted inward.
    scaledSceneRoot.hitArea = new Rectangle(
      -VIRTUAL_WIDTH,
      -VIRTUAL_HEIGHT,
      VIRTUAL_WIDTH * 3,
      VIRTUAL_HEIGHT * 3,
    );
    scaledSceneRoot.on("pointertap", this.handleSceneGroundClick);

    const layers: SceneLayers = {
      backgroundLayer: new Container(),
      environmentLayer: new Container(),
      actorLayer: new Container(),
      effectsLayer: new Container(),
    };
    this.layers = layers;

    layers.backgroundLayer.zIndex = 0;
    layers.environmentLayer.zIndex = 10;
    layers.actorLayer.zIndex = 20;
    layers.effectsLayer.zIndex = 30;
    layers.backgroundLayer.sortableChildren = true;

    const bgBrightness = this.options.runtimeSceneBackgroundBrightness;
    const bgContrast = this.options.runtimeSceneBackgroundContrast;
    if (bgBrightness !== undefined || bgContrast !== undefined) {
      const bgColorFilter = new ColorMatrixFilter();
      bgColorFilter.brightness(1 + (bgBrightness ?? 0), false);
      bgColorFilter.contrast(1 + (bgContrast ?? 0), true);
      layers.backgroundLayer.filters = [bgColorFilter];
    }
    layers.environmentLayer.sortableChildren = true;
    layers.actorLayer.sortableChildren = true;
    layers.effectsLayer.sortableChildren = true;

    world.filters = [ditherFilter];
    this.app.stage.sortableChildren = true;
    this.app.stage.eventMode = "static";
    this.app.stage.addChild(world);
    this.app.stage.on("globalpointermove", this.handleLayoutPointerMove);
    this.app.stage.on("pointerup", this.handleLayoutPointerUp);
    this.app.stage.on("pointerupoutside", this.handleLayoutPointerUp);

    world.addChild(layers.backgroundLayer);
    scaledSceneRoot.zIndex = 4; // above rain (1) and foregroundBgLayer (2)
    world.addChild(scaledSceneRoot);

    scaledSceneRoot.addChild(layers.environmentLayer);
    scaledSceneRoot.addChild(layers.actorLayer);
    scaledSceneRoot.addChild(layers.effectsLayer);

    if (this.options.runtimeSceneBackgroundLayers?.length) {
      // Layer 1 goes behind everything (backgroundLayer, zIndex 0 in world).
      // Layers 2+ go into a foreground container (zIndex 1 in world, above scaledSceneRoot
      // which has default zIndex 0), so they render above rain and scene sprites.
      const foregroundBgLayer = new Container();
      foregroundBgLayer.zIndex = 2; // above rain (1), below scene items (4)
      foregroundBgLayer.sortableChildren = true;
      world.addChild(foregroundBgLayer);

      this.options.runtimeSceneBackgroundLayers.forEach((layer, i) => {
        const isVideo = PixelSceneController.isVideoSrc(layer.src);
        const sprite = isVideo
          ? this.createVideoBackgroundSprite(layer.src)
          : (this.hasTextureAsset(layer.src) ? this.createBackgroundSprite(layer.src) : null);
        if (!sprite) return;
        if (i === 0) {
          layers.backgroundLayer.addChild(sprite);
        } else {
          sprite.zIndex = i;
          foregroundBgLayer.addChild(sprite);
        }
      });
    } else if (this.options.runtimeSceneBackgroundSrc !== null) {
      const src = this.options.runtimeSceneBackgroundSrc;
      if (src && PixelSceneController.isVideoSrc(src)) {
        const vs = this.createVideoBackgroundSprite(src);
        if (vs) layers.backgroundLayer.addChild(vs);
      } else {
        const resolvedBackgroundAssetId =
          src && this.hasTextureAsset(src)
            ? src
            : sceneDefinition.backgroundAssetId;
        layers.backgroundLayer.addChild(this.createBackgroundSprite(resolvedBackgroundAssetId));
      }
    }

    if (sceneDefinition.enablePuddleShimmer) {
      const puddleShimmerSystem = new PuddleShimmerSystem();
      layers.environmentLayer.addChild(puddleShimmerSystem.container);
      this.puddleShimmerSystem = puddleShimmerSystem;
      this.effectSystems = [...this.effectSystems, puddleShimmerSystem];
    }

    const shootingStarSystem = new ShootingStarSystem();
    layers.effectsLayer.addChild(shootingStarSystem.container);
    this.shootingStarSystem = shootingStarSystem;
    this.effectSystems = [...this.effectSystems, shootingStarSystem];

    if (sceneDefinition.enableLampEffects) {
      const lampLightSystem = new LampLightSystem();
      layers.effectsLayer.addChild(lampLightSystem.container);
      this.lampLightSystem = lampLightSystem;
      this.effectSystems = [...this.effectSystems, lampLightSystem];

      const lampShadowSystem = new LampShadowSystem();
      layers.environmentLayer.addChild(lampShadowSystem.container);
      this.lampShadowSystem = lampShadowSystem;
      this.effectSystems = [...this.effectSystems, lampShadowSystem];

      const lampMoteSystem = new LampMoteSystem();
      layers.effectsLayer.addChild(lampMoteSystem.container);
      this.lampMoteSystem = lampMoteSystem;
      this.effectSystems = [...this.effectSystems, lampMoteSystem];

      const lampReflectionSystem = new LampReflectionSystem();
      layers.effectsLayer.addChild(lampReflectionSystem.container);
      world.addChild(lampReflectionSystem.overlayContainer);
      this.lampReflectionSystem = lampReflectionSystem;
      this.effectSystems = [...this.effectSystems, lampReflectionSystem];
    }


    const rainSystem = new RainSystem(sceneDefinition.rainConfig);
    // Rain renders directly in world (zIndex 1) so it sits above layer 1 (0),
    // below foreground bg layers (2), and below scene items (scaledSceneRoot, 4).
    rainSystem.container.zIndex = 1;
    world.addChild(rainSystem.container);
    world.addChild(rainSystem.overlayContainer);
    this.rainSystem = rainSystem;
    this.effectSystems = [...this.effectSystems, rainSystem];

    if (sceneDefinition.enableEnvironmentSprites) {
      const activeEnvironmentSprites =
        this.sceneId === "scene-builder"
          ? this.options.runtimeSceneSprites ?? []
          : hasRuntimeSceneSprites
            ? this.options.runtimeSceneSprites ?? []
          :
        this.sceneId === "scene-2"
          ? sceneTwoEnvironmentSprites
          : this.sceneId === "scene-3"
            ? sceneThreeEnvironmentSprites
            : this.sceneId === "scene-4"
              ? sceneFourEnvironmentSprites
            : environmentSprites;

      for (const spriteConfig of activeEnvironmentSprites) {
        const isRuntimeLight = spriteConfig.runtimeType === "light";
        const isRuntimeSmoke = spriteConfig.runtimeType === "smoke";
        const isRuntimeHotspot = spriteConfig.runtimeType === "hotspot";

        if (!isRuntimeLight && !isRuntimeSmoke && !isRuntimeHotspot && !this.hasTextureAsset(spriteConfig.assetId)) {
          console.warn("[PixelSceneController] Skipping missing sprite texture", {
            sceneId: this.sceneId,
            spriteId: spriteConfig.id,
            assetId: spriteConfig.assetId,
            src: spriteConfig.src,
          });
          this.skippedSprites.push(spriteConfig as LayoutSpriteSnapshot);
          continue;
        }

        const isRuntimeCharacter = spriteConfig.runtimeType === "character";
        const isRuntimeCharacterIdle = spriteConfig.runtimeType === "character-idle";
        const isRuntimeCat = spriteConfig.runtimeType === "cat";
        const isRuntimeWindTurbine = spriteConfig.runtimeType === "wind-turbine";
        const isRuntimeStatue = spriteConfig.runtimeType === "statue";
        const isRuntimeWorkingDesk = spriteConfig.runtimeType === "working-desk";
        const isRuntimeVinylTurning = spriteConfig.runtimeType === "vinyl-turning";
        const isRuntimeTwoCharacterFight = spriteConfig.runtimeType === "two-character-fight";
        const isRuntimeSmallBreathAndBre = spriteConfig.runtimeType === "small-breath-and-bre";
        const isRuntimeCharacterSlightlyT = spriteConfig.runtimeType === "character-slightly-t";
        const isRuntimeAnimateOnlySubtle = spriteConfig.runtimeType === "animate-only-subtle";
        const isRuntimeDontChangeTheIma = spriteConfig.runtimeType === "dont-change-the-ima";
        const isRuntimeTheHandsEmergeFro = spriteConfig.runtimeType === "the-hands-emerge-fro";
        const isRuntimeTypingGently = spriteConfig.runtimeType === "typing-gently";
        const isRuntimeWebflowTyping = spriteConfig.runtimeType === "webflow-typing";
        const isRuntimeFrogJump = spriteConfig.runtimeType === "frog-jump";
        const isRuntimeFrogIdle = spriteConfig.runtimeType === "frog-idle";
        const isRuntimeCopperIdle = spriteConfig.runtimeType === "copper-idle";
        const sprite =
          spriteConfig.id === "trash-active"
            ? this.createAnimatedEnvironmentSprite(spriteConfig, createTrashMouseIdleClip())
            : spriteConfig.id === "scene2-character" ||
                spriteConfig.id === "scene3-character" ||
                spriteConfig.id === "scene4-character" ||
                isRuntimeCharacter
              ? this.createSceneTwoCharacterSprite(spriteConfig)
              : isRuntimeCharacterIdle
                ? this.createAnimatedEnvironmentSprite(spriteConfig, createCharacterIdleClip())
              : isRuntimeLight
                ? this.createCustomLightSprite(spriteConfig)
                : isRuntimeSmoke
                  ? this.createSmokeHandleSprite(spriteConfig)
                : isRuntimeHotspot
                  ? this.createHotspotSprite(spriteConfig)
                : isRuntimeWindTurbine
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createWindTurbineClip())
              : isRuntimeStatue
                  ? createStatueAnimatedSprite(spriteConfig)
              : isRuntimeWorkingDesk
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createWorkingDeskClip())
              : isRuntimeVinylTurning
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createVinylTurningClip())
              : isRuntimeTwoCharacterFight
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createTwoCharacterFightClip())
              : isRuntimeSmallBreathAndBre
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createSmallBreathAndBreClip())
              : isRuntimeCharacterSlightlyT
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createCharacterSlightlyTClip())
              : isRuntimeAnimateOnlySubtle
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createAnimateOnlySubtleClip())
              : isRuntimeDontChangeTheIma
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createDontChangeTheImaClip())
              : isRuntimeTheHandsEmergeFro
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createTheHandsEmergeFroClip())
              : isRuntimeTypingGently
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createTypingGentlyClip())
              : isRuntimeWebflowTyping
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createWebflowTypingClip())
              : isRuntimeFrogIdle
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createFrogIdleClip())
              : isRuntimeCopperIdle
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createCopperIdleClip())
              : isSheetAnimation(spriteConfig.runtimeType)
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createSheetClip(spriteConfig.runtimeType))
              : isRuntimeFrogJump
                  ? this.createAnimatedEnvironmentSprite(spriteConfig, createFrogJumpClip())
              : spriteConfig.id === "scene3-cat" ||
                  spriteConfig.id === "scene4-cat" ||
                  isRuntimeCat
                ? this.createAnimatedEnvironmentSprite(spriteConfig, createSceneCatIdleClip())
                : this.createSprite(spriteConfig);

        if (
          spriteConfig.id === "scene2-character" ||
          spriteConfig.id === "scene3-character" ||
          spriteConfig.id === "scene4-character" ||
          isRuntimeCharacter ||
          isRuntimeCharacterIdle
        ) {
          sprite.eventMode = "static";
          sprite.cursor = "default";
          sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
          sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));
        }

        if (spriteConfig.id === "sign") {
          sprite.eventMode = "static";
          sprite.cursor = "pointer";
          sprite.on("pointertap", this.handleSignClick);
          sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
          sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));
        }

        if (
          spriteConfig.id !== "sign" &&
          spriteConfig.id !== "scene2-character" &&
          spriteConfig.id !== "scene3-character" &&
          spriteConfig.id !== "scene4-character" &&
          !isRuntimeCharacter &&
          !isRuntimeCharacterIdle &&
          !isRuntimeLight &&
          !isRuntimeSmoke
        ) {
          sprite.eventMode = "static";
          sprite.cursor = "pointer";
          sprite.on("pointertap", (event: FederatedPointerEvent) =>
            this.handleObjectActionMenuClick(spriteConfig.id, event),
          );
          sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
          sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));
        }

        this.environmentSpritesById.set(spriteConfig.id, sprite);
        if (isRuntimeLight) {
          this.customLightsById.set(spriteConfig.id, {
            sprite,
            elapsedMs: 0,
            baseWidth: spriteConfig.width,
            baseHeight: spriteConfig.height,
          });
          sprite.visible = this.lightingEnabled;
        }
        if (spriteConfig.initiallyHidden) {
          sprite.alpha = 0;
        }

        const targetLayer =
          spriteConfig.layer === "actorLayer"
            ? layers.actorLayer
            : spriteConfig.layer === "effectsLayer"
              ? layers.effectsLayer
              : layers.environmentLayer;
        if (spriteConfig.ignoreSceneScale) {
          sprite.zIndex = spriteConfig.zIndex ?? 80;
          world.addChild(sprite);
        } else {
          targetLayer.addChild(sprite);
        }
        this.registerLayoutEditableSprite(
          spriteConfig,
          sprite,
          spriteConfig.id === "trash-active"
            ? this.environmentAnimators.at(-1) instanceof SpriteAnimator
              ? (this.environmentAnimators.at(-1) as SpriteAnimator)
              : undefined
            : spriteConfig.id === "scene2-character" ||
                spriteConfig.id === "scene3-character" ||
                spriteConfig.id === "scene4-character" ||
                isRuntimeCharacter
              ? this.sceneWalkInCharacterRuntime?.animator
              : isRuntimeCharacterIdle
                ? this.environmentAnimators.at(-1) instanceof SpriteAnimator
                  ? (this.environmentAnimators.at(-1) as SpriteAnimator)
                  : undefined
              : isRuntimeWindTurbine || isRuntimeWorkingDesk || isRuntimeVinylTurning || isRuntimeTwoCharacterFight || isRuntimeSmallBreathAndBre || isRuntimeCharacterSlightlyT || isRuntimeAnimateOnlySubtle || isRuntimeDontChangeTheIma || isRuntimeTheHandsEmergeFro || isRuntimeTypingGently || isRuntimeWebflowTyping || isRuntimeFrogJump || isRuntimeFrogIdle || isRuntimeCopperIdle || isSheetAnimation(spriteConfig.runtimeType)
                ? this.environmentAnimators.at(-1) instanceof SpriteAnimator
                  ? (this.environmentAnimators.at(-1) as SpriteAnimator)
                  : undefined
              : spriteConfig.id === "scene3-cat" ||
                  spriteConfig.id === "scene4-cat" ||
                  isRuntimeCat
                ? this.environmentAnimators.at(-1) instanceof SpriteAnimator
                  ? (this.environmentAnimators.at(-1) as SpriteAnimator)
                  : undefined
                : undefined,
        );
        if (isRuntimeLight) {
          this.applyCustomLightConfig(spriteConfig.id);
          targetLayer.sortChildren();
        }
        if (isRuntimeSmoke) {
          const smokeSystem = new SceneThreeChimneySmokeSystem();
          const sc = spriteConfig.smokeControls ?? {};
          smokeSystem.setControls({
            x: spriteConfig.x,
            y: spriteConfig.y,
            ...RUNTIME_SMOKE_DEFAULTS,
            ...sc,
            zIndex: (spriteConfig.zIndex ?? 12) - 0.5,
          });
          targetLayer.addChild(smokeSystem.container);
          targetLayer.sortChildren();
          this.runtimeSmokeSystemsById.set(spriteConfig.id, smokeSystem);
          this.effectSystems = [...this.effectSystems, smokeSystem];
        }
      }

      if (this.sceneWalkInCharacterRuntime) {
        const walkInShadow = new WalkInCharacterShadowSystem();
        layers.environmentLayer.addChild(walkInShadow.container);
        this.walkInCharacterShadowSystem = walkInShadow;
        this.effectSystems = [...this.effectSystems, walkInShadow];
        this.syncWalkInCharacterShadow();
      }
    }

    if (sceneDefinition.enableActorSprites) {
      const characterTexture = Assets.get("character") as Texture;
      const catTexture = Assets.get("cat") as Texture;
      const characterEntity = createCharacterEntity(characterTexture);
      const catEntity = createCatEntity(catTexture);

      characterEntity.sprite.eventMode = "static";
      characterEntity.sprite.cursor = "pointer";
      characterEntity.sprite.on("pointertap", this.handleCharacterClick);
      characterEntity.sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
      characterEntity.sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));
      catEntity.sprite.eventMode = "static";
      catEntity.sprite.cursor = "pointer";
      catEntity.sprite.on("pointertap", this.handleCatClick);
      catEntity.sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
      catEntity.sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));

      this.actorEntities = [...this.actorEntities, characterEntity, catEntity];
      this.characterEntity = characterEntity;

      const actorCharacterShadowSystem = new WalkInCharacterShadowSystem();
      layers.environmentLayer.addChild(actorCharacterShadowSystem.container);
      this.actorCharacterShadowSystem = actorCharacterShadowSystem;
      this.effectSystems = [...this.effectSystems, actorCharacterShadowSystem];

      layers.actorLayer.addChild(characterEntity.sprite);
      layers.actorLayer.addChild(catEntity.sprite);
    }

    const characterBubble = this.createBubbleSprite(
      "character-bubble",
      "bubble",
      960,
      580,
      320,
      118,
      true,
    );
    const catBubble = this.createBubbleSprite(
      "cat-bubble",
      "bubbleMouse",
      1098,
      833,
      104,
      107,
      false,
    );
    layers.effectsLayer.addChild(characterBubble.sprite);
    characterBubble.sprite.zIndex = 20;
    if (characterBubble.text) {
      characterBubble.text.zIndex = 21;
      layers.effectsLayer.addChild(characterBubble.text);
    }
    catBubble.sprite.zIndex = 22;
    layers.effectsLayer.addChild(catBubble.sprite);
    this.actionMenuIcons = this.createActionMenuIcons();
    for (const icon of this.actionMenuIcons) {
      icon.sprite.zIndex = 30;
      layers.effectsLayer.addChild(icon.sprite);
    }

    this.characterBubble.sprite = characterBubble.sprite;
    this.characterBubble.text = characterBubble.text;
    this.characterBubble.followSprite =
      this.sceneWalkInCharacterRuntime?.sprite ?? this.characterEntity?.sprite ?? null;
    this.catBubble.sprite = catBubble.sprite;
    this.catBubble.followSprite =
      this.environmentSpritesById.get("scene4-cat") ??
      this.environmentSpritesById.get("scene3-cat") ??
      null;

    if (sceneDefinition.enableEffectSprites && !hasRuntimeSceneSprites) {
      for (const spriteConfig of effectSprites) {
        const sprite = this.createSprite(spriteConfig);
        if (spriteConfig.initiallyHidden) {
          sprite.alpha = 0;
        } else if (spriteConfig.alpha !== undefined) {
          sprite.alpha = spriteConfig.alpha;
        }

        if (spriteConfig.id !== "logo") {
          sprite.eventMode = "static";
          sprite.cursor = "pointer";
          sprite.on("pointertap", (event: FederatedPointerEvent) =>
            this.handleObjectActionMenuClick(spriteConfig.id, event),
          );
          sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
          sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));
        }

        this.registerLayoutEditableSprite(spriteConfig, sprite);

        if (spriteConfig.ignoreSceneScale) {
          sprite.zIndex = 80;
          world.addChild(sprite);
        } else {
          layers.effectsLayer.addChild(sprite);
        }
      }
    }

    this.world = world;
    this.ditherFilter = ditherFilter;
    this.scaledSceneRoot = scaledSceneRoot;
    this.layers = layers;
    this.refreshLayoutEditableSpriteInteractions();
    this.isSceneBuilt = true;
    this.emitLayoutStateChange();
  }

  private startLoop() {
    if (!this.app) {
      return;
    }

    this.app.ticker.remove(this.handleTick);
    this.app.ticker.add(this.handleTick);
  }

  private createSprite(config: SceneSpriteConfig) {
    const texture = Assets.get(config.assetId) as Texture;
    const sprite = new Sprite(texture);

    sprite.label = config.id;
    sprite.anchor.set(config.anchorX, config.anchorY);
    sprite.position.set(config.x, config.y);
    sprite.width = config.width;
    sprite.height = config.height;
    if (config.scaleX !== undefined || config.scaleY !== undefined) {
      sprite.scale.set(config.scaleX ?? 1, config.scaleY ?? 1);
    }
    sprite.rotation = config.rotation ?? 0;
    sprite.alpha = config.alpha ?? 1;
    sprite.zIndex = config.zIndex ?? 0;
    if (config.blendMode) {
      sprite.blendMode = config.blendMode;
    }

    return sprite;
  }

  private createCustomLightTexture(color: string) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;

    const context = canvas.getContext("2d");

    if (!context) {
      return Texture.WHITE;
    }

    const gradient = context.createRadialGradient(128, 128, 10, 128, 128, 128);

    gradient.addColorStop(0, this.hexToRgba(color, 0.8));
    gradient.addColorStop(0.34, this.hexToRgba(color, 0.42));
    gradient.addColorStop(1, this.hexToRgba(color, 0));

    context.clearRect(0, 0, 256, 256);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);

    return Texture.from(canvas);
  }

  /** Invisible while playing, tinted while editing so it can be placed. */
  private createHotspotSprite(config: SceneSpriteConfig) {
    const sprite = new Sprite(Texture.WHITE);
    sprite.label = config.id;
    sprite.anchor.set(config.anchorX ?? 0.5, config.anchorY ?? 1);
    sprite.position.set(config.x, config.y);
    sprite.width = config.width ?? 150;
    sprite.height = config.height ?? 300;
    sprite.tint = 0x5ad1ff;
    sprite.alpha = this.isLayoutModeEnabled ? HOTSPOT_EDIT_ALPHA : 0;
    sprite.zIndex = config.zIndex ?? 20;
    return sprite;
  }

  private createSmokeHandleSprite(config: SceneSpriteConfig) {
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 40;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.beginPath();
      ctx.arc(20, 20, 17, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(180,180,200,0.45)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath(); ctx.arc(20, 22, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(14, 20, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(26, 20, 5, 0, Math.PI * 2); ctx.fill();
    }
    const sprite = new Sprite(Texture.from(canvas));
    sprite.label = config.id;
    sprite.anchor.set(0.5, 0.5);
    sprite.position.set(config.x, config.y);
    sprite.width = 40;
    sprite.height = 40;
    sprite.alpha = 0;
    sprite.zIndex = config.zIndex ?? 12;
    sprite.eventMode = "static";
    sprite.cursor = "pointer";
    return sprite;
  }

  private createCustomLightSprite(config: SceneSpriteConfig) {
    const sprite = new Sprite(
      this.createCustomLightTexture(config.light?.color ?? "#e47c3e"),
    );
    sprite.label = config.id;
    sprite.anchor.set(config.anchorX, config.anchorY);
    sprite.position.set(config.x, config.y);
    sprite.width = config.width;
    sprite.height = config.height;
    sprite.alpha = config.alpha ?? 0.22;
    sprite.zIndex = config.zIndex ?? 6;
    sprite.blendMode = config.light?.blendMode ?? "screen";
    sprite.roundPixels = true;
    sprite.eventMode = "static";
    sprite.cursor = "pointer";

    return sprite;
  }

  private hexToRgba(hex: string, alpha: number) {
    const normalized = hex.replace("#", "");
    const safeHex =
      normalized.length === 3
        ? normalized
            .split("")
            .map((char) => `${char}${char}`)
            .join("")
        : normalized.padEnd(6, "0").slice(0, 6);
    const red = Number.parseInt(safeHex.slice(0, 2), 16);
    const green = Number.parseInt(safeHex.slice(2, 4), 16);
    const blue = Number.parseInt(safeHex.slice(4, 6), 16);

    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  private applyCustomLightConfig(spriteId: string) {
    const entry = this.layoutEditableSpritesById.get(spriteId);
    const runtime = this.customLightsById.get(spriteId);

    if (!entry || !runtime) {
      return;
    }

    const light = entry.config.light;
    runtime.sprite.texture = this.createCustomLightTexture(light?.color ?? "#e47c3e");
    runtime.baseWidth = entry.config.width;
    runtime.baseHeight = entry.config.height;
    runtime.sprite.width = runtime.baseWidth;
    runtime.sprite.height = runtime.baseHeight;

    runtime.sprite.alpha = Math.max(
      0,
      Math.min(1, (entry.config.alpha ?? 0.22) * (light?.intensity ?? 1)),
    );
    runtime.sprite.blendMode = light?.blendMode ?? "screen";

    const particleConfig = entry.config.particles;

    if (particleConfig?.enabled) {
      if (!runtime.particleSystem && this.layers) {
        runtime.particleSystem = new CustomLightParticleSystem(runtime.sprite);
        this.layers.effectsLayer.addChild(runtime.particleSystem.container);
      }

      runtime.particleSystem?.setConfig(particleConfig);
      runtime.particleSystem?.setEnabled(this.lightingEnabled);
    } else if (runtime.particleSystem) {
      runtime.particleSystem.destroy();
      runtime.particleSystem = undefined;
    }
  }

  private static createWaveDisplacementTexture(size = 256): Texture {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const imageData = ctx.createImageData(size, size);
    const { data } = imageData;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        // R channel drives horizontal displacement, G drives vertical
        const r = Math.sin((x / size) * Math.PI * 4 + (y / size) * Math.PI * 2) * 0.5 + 0.5;
        const g = Math.cos((y / size) * Math.PI * 4 + (x / size) * Math.PI * 2) * 0.5 + 0.5;
        data[i]     = Math.round(r * 255);
        data[i + 1] = Math.round(g * 255);
        data[i + 2] = 128;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    return Texture.from(canvas);
  }

  private applyVisualsToLayoutSprite(entry: LayoutEditableSpriteRuntime) {
    const visuals = entry.config.visuals;
    const sprite = entry.sprite;

    const filters: (ColorMatrixFilter | DisplacementFilter | BlurFilter)[] = [];

    if (visuals?.brightness !== undefined || visuals?.contrast !== undefined) {
      let colorFilter = entry.colorFilter;
      if (!colorFilter) {
        colorFilter = new ColorMatrixFilter();
        entry.colorFilter = colorFilter;
      }
      colorFilter.reset();
      colorFilter.brightness(1 + (visuals.brightness ?? 0), false);
      colorFilter.contrast(1 + (visuals.contrast ?? 0), true);
      filters.push(colorFilter);
    } else if (entry.colorFilter) {
      entry.colorFilter = undefined;
    }

    if (visuals?.waterRipple) {
      if (!entry.displacementFilter) {
        const dispTexture = PixelSceneController.createWaveDisplacementTexture();
        const dispSprite = new Sprite(dispTexture);
        dispSprite.texture.source.addressMode = "repeat";
        // A small repeating tile. Stretched over the whole sprite, the waves get so
        // long on a big image that their movement cannot be seen.
        dispSprite.width = 384;
        dispSprite.height = 160;
        const dispFilter = new DisplacementFilter({ sprite: dispSprite, scale: 4 });
        entry.displacementSprite = dispSprite;
        entry.displacementFilter = dispFilter;
        entry.waterElapsedMs = 0;
        sprite.addChild(dispSprite);
      }
      const strength = visuals.waterRippleStrength ?? 4;
      entry.displacementFilter.scale.set(strength, strength);
      filters.push(entry.displacementFilter);
    } else if (entry.displacementFilter) {
      entry.displacementSprite?.destroy();
      entry.displacementSprite = undefined;
      entry.displacementFilter.destroy();
      entry.displacementFilter = undefined;
    }

    if (visuals?.blur) {
      entry.blurFilter ??= new BlurFilter({ quality: 4 });
      entry.blurFilter.strength = visuals.blur;
      filters.push(entry.blurFilter);
    } else if (entry.blurFilter) {
      entry.blurFilter.destroy();
      entry.blurFilter = undefined;
    }

    sprite.filters = filters;
  }

  private createBackgroundSprite(
    assetId:
      | "background"
      | "backgroundScene2"
      | "backgroundScene3"
      | "backgroundScene4"
      | "__runtime-scene-background__"
      | string,
  ) {
    const texture = Assets.get(assetId) as Texture;

    if (!texture) {
      throw new Error(`Background texture not loaded for assetId: ${assetId}`);
    }

    const sprite = new Sprite(texture);
    const coverScale = Math.max(VIRTUAL_WIDTH / texture.width, VIRTUAL_HEIGHT / texture.height);

    sprite.label = backgroundSprite.id;
    sprite.anchor.set(0.5, 0.5);
    sprite.position.set(VIRTUAL_WIDTH * 0.5, VIRTUAL_HEIGHT * 0.5);
    sprite.scale.set(coverScale);

    return sprite;
  }

  /**
   * In layout mode only the painted pixels of an image can be picked, so a large
   * overlay that is mostly transparent does not swallow clicks meant for what is
   * behind it. Play mode keeps the whole rectangle, which is easier to hit.
   */
  private passClicksThroughTransparency(sprite: Sprite) {
    const { width, height } = sprite.texture.orig;
    const resource = (sprite.texture.source as { resource?: unknown }).resource;
    if (!(resource instanceof ImageBitmap || resource instanceof HTMLImageElement)) return;

    // A small copy is precise enough for clicking.
    const scale = Math.min(1, 512 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    context.drawImage(resource, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

    sprite.hitArea = {
      // x and y are relative to the sprite's anchor point.
      contains: (x: number, y: number) => {
        const u = x + sprite.anchor.x * width;
        const v = y + sprite.anchor.y * height;
        if (u < 0 || v < 0 || u >= width || v >= height) return false;
        if (!this.isLayoutModeEnabled) return true;
        const column = Math.min(canvas.width - 1, Math.floor(u * scale));
        const row = Math.min(canvas.height - 1, Math.floor(v * scale));
        return data[(row * canvas.width + column) * 4 + 3] > 16;
      },
    };
  }

  private registerLayoutEditableSprite(
    config: SceneSpriteConfig,
    sprite: Sprite,
    animator?: SpriteAnimator,
  ) {
    if (config.id === backgroundSprite.id || config.id === "trash-active") {
      return;
    }
    if (config.flipX) sprite.scale.x = -Math.abs(sprite.scale.x);
    if (config.src && !config.runtimeType && !(sprite instanceof AnimatedSprite)) {
      this.passClicksThroughTransparency(sprite);
    }

    sprite.on("pointerdown", (event: FederatedPointerEvent) =>
      this.handleLayoutPointerDown(config.id, event),
    );
    sprite.on("pointerover", () => {
      this.hoveredSpriteId = config.id;
    });
    sprite.on("pointerout", () => {
      if (this.hoveredSpriteId === config.id) this.hoveredSpriteId = null;
    });
    sprite.on("pointertap", (event: FederatedPointerEvent) => {
      if (!this.isLayoutModeEnabled) {
        const moveTrigger = config.interaction?.moveAction?.trigger;
        if (moveTrigger === "click") {
          this.runMoveAction(config.id);
          event.stopPropagation();
          return;
        }
        const completeTrigger = config.interaction?.onComplete?.trigger;
        if (
          config.interaction?.dialogue ||
          (config.interaction?.sequence && config.interaction.sequence.trigger !== "dialogue") ||
          moveTrigger === "item" ||
          completeTrigger === "click" ||
          completeTrigger === "item" ||
          config.interaction?.telescopeImageSrc
        ) {
          this.handleObjectActionMenuClick(config.id, event);
          event.stopPropagation();
          return;
        }
        if (sprite instanceof AnimatedSprite) {
          const restFrame = config.animStopFrame ?? 0;
          const clickFrame = config.animClickFrame ?? (sprite.totalFrames - 1);
          const speed = config.animSpeed ?? 0.3;
          const currentState = this.statueToggleState.get(config.id) ?? 0;
          sprite.onComplete = undefined;
          if (currentState === 0) {
            this.statueToggleState.set(config.id, 1);
            sprite.animationSpeed = speed;
            sprite.gotoAndPlay(restFrame);
            const ticker = this.app?.ticker;
            if (ticker) {
              const stopTicker = () => {
                if (sprite.currentFrame >= clickFrame) {
                  sprite.gotoAndStop(clickFrame);
                  ticker.remove(stopTicker);
                }
              };
              ticker.add(stopTicker);
            }
          } else {
            this.statueToggleState.set(config.id, 0);
            sprite.animationSpeed = -speed;
            sprite.gotoAndPlay(clickFrame);
            const ticker = this.app?.ticker;
            if (ticker) {
              const stopTicker = () => {
                if (sprite.currentFrame <= restFrame) {
                  sprite.gotoAndStop(restFrame);
                  sprite.animationSpeed = speed;
                  ticker.remove(stopTicker);
                }
              };
              ticker.add(stopTicker);
            }
          }
          event.stopPropagation();
          return;
        }
        // SpriteAnimator click toggle (animated sprites with animControlEnabled + animClickFrame)
        if (animator && config.animControlEnabled && config.animClickFrame !== undefined) {
          const baseClip = animator.baseClip;
          if (baseClip && baseClip.frames.length > 0) {
            const restFrame = Math.min(config.animStopFrame ?? 0, baseClip.frames.length - 1);
            const clickFrame = Math.min(config.animClickFrame, baseClip.frames.length - 1);
            const currentState = this.statueToggleState.get(config.id) ?? 0;
            if (currentState === 0) {
              this.statueToggleState.set(config.id, 1);
              const forwardFrames = baseClip.frames.slice(restFrame, clickFrame + 1);
              if (forwardFrames.length > 0) {
                animator.forcePlay({ id: `${config.id}-click-fwd`, frames: forwardFrames, loop: false });
              }
            } else {
              this.statueToggleState.set(config.id, 0);
              const reverseFrames = [...baseClip.frames.slice(restFrame, clickFrame + 1)].reverse();
              if (reverseFrames.length > 0) {
                animator.forcePlay({ id: `${config.id}-click-rev`, frames: reverseFrames, loop: false });
              }
            }
            event.stopPropagation();
            return;
          }
        }
        const frames = config.interaction?.clickAnimateFrames;
        if (frames && frames.length > 0) {
          this.playClickAnimation(config.id, frames, config.interaction?.clickAnimateFrameMs ?? 80);
          event.stopPropagation();
          return;
        }
        this.handleObjectActionMenuClick(config.id, event);
        event.stopPropagation();
      }
    });
    sprite.on("pointerover", () => this.handleInteractiveHoverChange(true));
    sprite.on("pointerout", () => this.handleInteractiveHoverChange(false));
    const entry: LayoutEditableSpriteRuntime = { sprite, config, animator };
    this.layoutEditableSpritesById.set(config.id, entry);
    if (config.shadow?.enabled) {
      this.applyShadowToLayoutSprite(entry);
    }
  }

  private rebuildActionMenuIcons() {
    const effectsLayer = this.layers?.effectsLayer;
    if (!effectsLayer) return;

    for (const icon of this.actionMenuIcons) {
      effectsLayer.removeChild(icon.sprite);
      icon.sprite.destroy();
    }

    this.actionMenuIcons = this.createActionMenuIcons();
    for (const icon of this.actionMenuIcons) {
      icon.sprite.zIndex = 30;
      effectsLayer.addChild(icon.sprite);
    }
  }

  private refreshLayoutEditableSpriteInteractions() {
    for (const [spriteId, entry] of this.layoutEditableSpritesById.entries()) {
      const sprite = entry.sprite;
      const canUseGameplayInteraction = this.isSpriteTappable(spriteId);

      if (this.isLayoutModeEnabled) {
        sprite.eventMode = "static";
        sprite.cursor = this.selectedLayoutSpriteId === spriteId ? "grabbing" : "grab";
        continue;
      }

      if (canUseGameplayInteraction) {
        sprite.eventMode = "static";
        sprite.cursor = "pointer";
        continue;
      }

      sprite.eventMode = "none";
      sprite.cursor = "default";
    }
  }

  private createLayoutSnapshot(entry: LayoutEditableSpriteRuntime): LayoutSpriteSnapshot {
    const { config, sprite } = entry;
    const isSceneWalkCharacter =
      config.id === "scene2-character" ||
      config.id === "scene3-character" ||
      config.id === "scene4-character" ||
      config.runtimeType === "character";
    const snapshotX = isSceneWalkCharacter && !this.isLayoutModeEnabled ? config.x : Math.round(sprite.position.x);
    const snapshotY = isSceneWalkCharacter && !this.isLayoutModeEnabled ? config.y : Math.round(sprite.position.y);
    // A light's drawn size pulses; report and save the size it was given.
    const keepsConfigSize = isSceneWalkCharacter || this.customLightsById.has(config.id);
    const snapshotWidth = keepsConfigSize ? config.width : Math.round(Math.abs(sprite.width));
    const snapshotHeight = keepsConfigSize ? config.height : Math.round(Math.abs(sprite.height));
    const resolvedInteraction = this.getResolvedInteractionConfig(config.id);
    const movedFrom = entry.motion?.origin;
    const sequenceStart = entry.sequenceStart;
    const nextInteraction =
      resolvedInteraction.clickable ||
      resolvedInteraction.hasInfo ||
      resolvedInteraction.hasDrawer ||
      resolvedInteraction.collectible ||
      resolvedInteraction.bubbleMessage !== undefined ||
      resolvedInteraction.infoTitle !== undefined ||
      resolvedInteraction.infoDescription !== undefined ||
      resolvedInteraction.infoImageSrc !== undefined ||
      resolvedInteraction.infoModal !== undefined ||
      resolvedInteraction.drawer !== undefined ||
      resolvedInteraction.givesCollectibleItemId !== undefined ||
      resolvedInteraction.acceptedCollectibleItemId !== undefined ||
      resolvedInteraction.hasGame ||
      (resolvedInteraction.slots && resolvedInteraction.slots.length > 0) ||
      resolvedInteraction.animTriggerItemId !== undefined ||
      resolvedInteraction.moveAction !== undefined ||
      resolvedInteraction.onComplete !== undefined ||
      resolvedInteraction.telescopeImageSrc !== undefined ||
      resolvedInteraction.dialogue !== undefined ||
      resolvedInteraction.sequence !== undefined ||
      resolvedInteraction.spotifyUrl !== undefined
        ? resolvedInteraction
        : undefined;

    return {
      id: config.id,
      assetId: config.assetId,
      src: config.src,
      runtimeType: config.runtimeType,
      x: Math.round(sequenceStart?.x ?? movedFrom?.x ?? snapshotX),
      y: Math.round(sequenceStart?.y ?? movedFrom?.y ?? snapshotY),
      width: movedFrom ? Math.round(movedFrom.width) : snapshotWidth,
      height: movedFrom ? Math.round(movedFrom.height) : snapshotHeight,
      anchorX: config.anchorX,
      anchorY: config.anchorY,
      scaleX: config.scaleX,
      scaleY: config.scaleY,
      rotation: config.rotation,
      alpha: config.alpha,
      blendMode: config.blendMode,
      ignoreSceneScale: config.ignoreSceneScale,
      layer: config.layer,
      zIndex: sprite.zIndex,
      interaction: nextInteraction,
      rainSplash: config.rainSplash,
      rainSplashSegments: config.rainSplashSegments,
      visuals: config.visuals,
      light: config.light,
      particles: config.particles,
      shadow: config.shadow,
      smokeControls: config.smokeControls,
      initiallyHidden: config.initiallyHidden,
      flipX: config.flipX,
      animSpeed: config.animSpeed,
      animStopFrame: config.animStopFrame,
      animClickFrame: config.animClickFrame,
      animControlEnabled: config.animControlEnabled,
    };
  }

  private getBaseInteractionConfig(spriteId: string) {
    const menu = this.actionMenuConfigByObjectId.get(spriteId);
    const actions = menu
      ? this.actionMenuIcons.filter((icon) => icon.menuId === menu.objectId)
      : [];

    return {
      clickable:
        interactiveObjectIds.has(spriteId) ||
        spriteId === "sign" ||
        spriteId === "scene2-character" ||
        spriteId === "scene3-character" ||
        spriteId === "scene4-character",
      hasInfo: actions.some((action) => action.kind === "info"),
      hasDrawer: false,
      collectible: actions.some((action) => action.kind === "collect"),
    };
  }

  private getResolvedInteractionConfig(spriteId: string) {
    const baseConfig = this.getBaseInteractionConfig(spriteId);
    const layoutConfig = this.layoutEditableSpritesById.get(spriteId)?.config.interaction;

    return {
      // Saving writes this back, so a field not named below must not be lost.
      ...layoutConfig,
      clickable: layoutConfig?.clickable ?? baseConfig.clickable,
      hasInfo: layoutConfig?.hasInfo ?? baseConfig.hasInfo,
      hasDrawer: layoutConfig?.hasDrawer ?? baseConfig.hasDrawer,
      collectible: layoutConfig?.collectible ?? baseConfig.collectible,
      collectLabel: layoutConfig?.collectLabel,
      collectIconSrc: layoutConfig?.collectIconSrc,
      collectTargetObjectId: layoutConfig?.collectTargetObjectId,
      collectTargetAction: layoutConfig?.collectTargetAction,
      collectTargetCollectibleSrc: layoutConfig?.collectTargetCollectibleSrc,
      collectTargetCollectibleLabel: layoutConfig?.collectTargetCollectibleLabel,
      collectConsumeOnUse: layoutConfig?.collectConsumeOnUse,
      bubbleMessage: layoutConfig?.bubbleMessage,
      infoTitle: layoutConfig?.infoTitle,
      infoDescription: layoutConfig?.infoDescription,
      infoImageSrc: layoutConfig?.infoImageSrc,
      infoModal: layoutConfig?.infoModal,
      drawer: layoutConfig?.drawer,
      givesCollectibleItemId: layoutConfig?.givesCollectibleItemId,
      acceptedCollectibleItemId: layoutConfig?.acceptedCollectibleItemId,
      onAcceptAction: layoutConfig?.onAcceptAction,
      onAcceptGivesItemId: layoutConfig?.onAcceptGivesItemId,
      hasGame: layoutConfig?.hasGame,
      gameId: layoutConfig?.gameId,
      onGameWinAction: layoutConfig?.onGameWinAction,
      onGameWinItemId: layoutConfig?.onGameWinItemId,
      slots: layoutConfig?.slots,
      slotsRewardItemId: layoutConfig?.slotsRewardItemId,
      animTriggerItemId: layoutConfig?.animTriggerItemId,
      moveAction: layoutConfig?.moveAction,
      onComplete: layoutConfig?.onComplete,
      telescopeImageSrc: layoutConfig?.telescopeImageSrc,
      dialogue: layoutConfig?.dialogue,
      sequence: layoutConfig?.sequence,
      spotifyUrl: layoutConfig?.spotifyUrl,
      youtubeUrl: layoutConfig?.youtubeUrl,
      hasYesNo: layoutConfig?.hasYesNo,
      yesNoQuestion: layoutConfig?.yesNoQuestion,
      yesNoYesAction: layoutConfig?.yesNoYesAction,
      yesNoYesScene: layoutConfig?.yesNoYesScene,
      yesNoNoMessage: layoutConfig?.yesNoNoMessage,
    };
  }

  // Whether the sprite should receive pointer events during gameplay. A move action
  // needs them even when "Clickable" is off.
  private isSpriteTappable(spriteId: string) {
    const entry = this.layoutEditableSpritesById.get(spriteId);
    if (entry?.motion?.settled && entry.motion.action.endBehavior === "hide") return false;
    // Invisible until revealed, so it must not catch clicks either.
    if (entry?.config.initiallyHidden && !entry.revealed) return false;
    const interaction = entry?.config.interaction;
    const completeTrigger = interaction?.onComplete?.trigger;
    return (
      this.isSpriteClickableForGameplay(spriteId) ||
      interaction?.moveAction !== undefined ||
      interaction?.dialogue !== undefined ||
      (interaction?.sequence && interaction.sequence.trigger !== "dialogue") ||
      completeTrigger === "click" ||
      completeTrigger === "item" ||
      !!interaction?.telescopeImageSrc
    );
  }

  /** What the hovered object offers: a conversation still to be had, or something to look at. */
  private getHoverHintKind(spriteId: string): HoverHintKind | null {
    const entry = this.layoutEditableSpritesById.get(spriteId);
    if (!entry || !this.isSpriteTappable(spriteId) || !entry.sprite.visible) return null;
    const interaction = entry.config.interaction;
    const dialogue = interaction?.dialogue;

    if (dialogue?.trigger === "click") {
      const { passed } = loadDialogueProgress();
      const pending =
        dialogue.final && passed.has(dialogue.final.after)
          ? [dialogue.final.dialogueId]
          : [dialogue.dialogueId, ...(dialogue.then ?? []).map((step) => step.dialogueId)];
      if (pending.some((id) => !passed.has(id))) return "talk";
    }

    const resolved = this.getResolvedInteractionConfig(spriteId);
    const hasSomethingElse =
      resolved.hasInfo ||
      resolved.hasDrawer ||
      (resolved.collectible && !this.collectedLayoutSpriteIds.has(spriteId)) ||
      resolved.bubbleMessage ||
      interaction?.hasGame ||
      interaction?.hasYesNo ||
      interaction?.spotifyUrl ||
      interaction?.youtubeUrl ||
      interaction?.moveAction ||
      interaction?.onComplete ||
      interaction?.telescopeImageSrc ||
      interaction?.acceptedCollectibleItemId ||
      interaction?.slots?.length ||
      interaction?.clickAnimateFrames?.length ||
      (interaction?.sequence && interaction.sequence.trigger !== "dialogue");
    // A character who has nothing left to say and nothing else to offer gets no badge.
    return hasSomethingElse || (!dialogue && resolved.clickable) ? "inspect" : null;
  }

  private updateHoverHint(deltaMs: number) {
    const spriteId = this.hoveredSpriteId;
    const entry = spriteId ? this.layoutEditableSpritesById.get(spriteId) : undefined;
    const idle =
      !this.isLayoutModeEnabled && !this.sequence && this.actionMenuIconsState === "hidden";
    const kind = spriteId && idle ? this.getHoverHintKind(spriteId) : null;

    const label = entry?.config.interaction?.hoverText ?? "";

    // A rebuilt scene destroys the old world and the badge with it.
    const stale = this.hoverHint && (this.hoverHint.kind !== kind || this.hoverHint.label !== label);
    if (this.hoverHint && (stale || this.hoverHint.graphic.destroyed)) {
      if (!this.hoverHint.graphic.destroyed) this.hoverHint.graphic.destroy({ children: true });
      this.hoverHint = null;
    }
    if (!kind || !entry || !this.world || !this.app) return;

    if (!this.hoverHint) {
      this.hoverHint = { kind, label, graphic: createHoverHint(kind, label) };
      this.world.addChild(this.hoverHint.graphic);
    }

    this.hoverHintElapsedMs += deltaMs;
    const bounds = entry.sprite.getBounds();
    // Kept on screen, text included, for objects that reach past an edge.
    const margin = Math.max(36, this.hoverHint.graphic.width / 2 + 8) * this.world.scale.x;
    const top = this.world.toLocal({
      // An object dragged out of view takes its label with it.
      x:
        bounds.x + bounds.width < 0 || bounds.x > this.app.screen.width
          ? bounds.x + bounds.width / 2
          : Math.min(Math.max(bounds.x + bounds.width / 2, margin), this.app.screen.width - margin),
      y: Math.max(bounds.y, 80 * this.world.scale.y),
    });
    this.hoverHint.graphic.position.set(
      Math.round(top.x),
      Math.round(top.y - 6 + Math.sin(this.hoverHintElapsedMs / 250) * 4),
    );
  }

  private isSpriteClickableForGameplay(spriteId: string) {
    return this.getResolvedInteractionConfig(spriteId).clickable;
  }

  private getEnabledActionMenuIcons(menuId: string) {
    const interaction = this.getResolvedInteractionConfig(menuId);

    return this.actionMenuIcons.filter((icon) => {
      if (icon.menuId !== menuId) {
        return false;
      }

      if (icon.kind === "info" && !interaction.hasInfo) {
        return false;
      }

      if (icon.kind === "collect" && (!interaction.collectible || this.collectedLayoutSpriteIds.has(menuId))) {
        return false;
      }

      return true;
    });
  }

  private emitLayoutStateChange() {
    if (!this.isSceneBuilt) return;

    this.refreshLayoutSpriteVisuals();
    this.options.onLayoutStateChange?.({
      isEnabled: this.isLayoutModeEnabled,
      selectedSpriteId: this.selectedLayoutSpriteId,
      sprites: this.getLayoutSnapshot(),
    });
  }

  private refreshLayoutSpriteVisuals() {
    for (const entry of this.layoutEditableSpritesById.values()) {
      this.applyVisualsToLayoutSprite(entry);
    }
  }

  private createActionIcon(
    menuId: string,
    objectId: string,
    kind: SceneActionIconKind,
    label: string,
    message: string,
    actionId: string,
    inventoryItemId: string | undefined,
    consumeObjectOnUse: boolean | undefined,
    originOffsetX: number,
    originOffsetY: number,
    targetOffsetX: number,
    targetOffsetY: number,
    width: number,
    height: number,
  ) {
    const texture = Assets.get(kind === "info" ? "infoIcon" : "collectIcon") as Texture;
    const sprite = new Sprite(texture);

    sprite.label = label;
    sprite.anchor.set(0.5, 1);
    sprite.position.set(0, 0);
    sprite.width = width;
    sprite.height = height;
    sprite.alpha = 0;
    sprite.scale.set(0.6);
    sprite.visible = false;
    sprite.zIndex = 40;
    sprite.eventMode = "static";
    sprite.cursor = "pointer";

    return {
      sprite,
      menuId,
      objectId,
      actionId,
      kind,
      message,
      inventoryItemId,
      consumeObjectOnUse,
      width,
      height,
      originOffsetX,
      originOffsetY,
      targetOffsetX,
      targetOffsetY,
    };
  }

  private createActionMenuIcons() {
    const icons: ActionMenuIconRuntime[] = [];

    for (const menu of objectActionMenus) {
      for (const action of menu.actions) {
        const baseSprite = environmentSprites.find((sprite) => sprite.id === menu.objectId);
        const baseX = baseSprite?.x ?? 0;
        const baseY = baseSprite?.y ?? 0;
        const icon = this.createActionIcon(
          menu.objectId,
          menu.objectId,
          action.kind,
          `${action.id}-icon`,
          action.message,
          action.id,
          action.inventoryItemId,
          action.consumeObjectOnUse,
          menu.originX - baseX,
          menu.originY - baseY,
          action.targetX - baseX,
          action.targetY - baseY,
          action.width,
          action.height,
        );

        icon.sprite.on("pointertap", () => this.handleActionMenuIconClick(icon));
        icon.sprite.on("pointerover", () => this.handleActionMenuIconHover(icon, true));
        icon.sprite.on("pointerout", () => this.handleActionMenuIconHover(icon, false));
        icons.push(icon);
      }
    }

    for (const [objectId, entry] of this.layoutEditableSpritesById.entries()) {
      const existingMenu = this.actionMenuConfigByObjectId.get(objectId);

      if (existingMenu && existingMenu.actions.length > 0) {
        continue;
      }

      const interaction = entry.config.interaction;

      if (
        !interaction?.clickable ||
        (!interaction.hasInfo && !interaction.collectible)
      ) {
        continue;
      }

      const objectWidth = Math.max(Math.abs(entry.sprite.width), 1);
      const objectHeight = Math.max(Math.abs(entry.sprite.height), 1);
      const verticalLift = Math.min(Math.max(objectHeight * 0.34, 46), 88);
      const horizontalSpread = Math.min(Math.max(objectWidth * 0.28, 32), 54);
      const revealRise = 18;
      const iconSize = 44;
      const message = interaction.bubbleMessage ?? "";

      const genericActions: Array<{
        kind: SceneActionIconKind;
        actionId: string;
        targetOffsetX: number;
      }> = [];

      if (interaction.hasInfo) {
        genericActions.push({
          kind: "info",
          actionId: `${objectId}-generic-info`,
          targetOffsetX: interaction.collectible ? -horizontalSpread : 0,
        });
      }

      if (interaction.collectible) {
        genericActions.push({
          kind: "collect",
          actionId: `${objectId}-generic-collect`,
          targetOffsetX: interaction.hasInfo || interaction.hasDrawer ? horizontalSpread : 0,
        });
      }

      for (const action of genericActions) {
        const icon = this.createActionIcon(
          objectId,
          objectId,
          action.kind,
          `${action.actionId}-icon`,
          message,
          action.actionId,
          undefined,
          false,
          0,
          -verticalLift + revealRise,
          action.targetOffsetX,
          -verticalLift,
          iconSize,
          iconSize,
        );

        icon.sprite.on("pointertap", () => this.handleActionMenuIconClick(icon));
        icon.sprite.on("pointerover", () => this.handleActionMenuIconHover(icon, true));
        icon.sprite.on("pointerout", () => this.handleActionMenuIconHover(icon, false));
        icons.push(icon);
      }
    }

    return icons;
  }

  private createAnimatedEnvironmentSprite(
    config: SceneSpriteConfig,
    clip: AnimationClip,
  ) {
    // If animation control is enabled and animStopFrame is set, trim the clip.
    // stopFrame=0 → single frame (static); stopFrame=N → loops frames 0..N.
    const effectiveClip: AnimationClip =
      config.animControlEnabled && config.animStopFrame !== undefined
        ? {
            ...clip,
            frames: clip.frames.slice(0, config.animStopFrame + 1),
            loop: config.animStopFrame > 0,
          }
        : clip;

    const texture = effectiveClip.frames[0]?.texture ?? (Assets.get(config.assetId) as Texture);
    const sprite = new Sprite(texture);

    sprite.label = config.id;
    sprite.anchor.set(config.anchorX, config.anchorY);
    sprite.position.set(config.x, config.y);
    sprite.width = config.width;
    sprite.height = config.height;
    if (config.scaleX !== undefined || config.scaleY !== undefined) {
      sprite.scale.set(config.scaleX ?? 1, config.scaleY ?? 1);
    }
    sprite.alpha = config.alpha ?? 1;
    sprite.zIndex = config.zIndex ?? 0;
    if (config.blendMode) {
      sprite.blendMode = config.blendMode;
    }

    const animator = new SpriteAnimator(sprite);
    animator.baseClip = clip; // store original full clip for stop-frame updates
    animator.setSize(config.width, config.height);
    animator.play(effectiveClip);
    this.environmentAnimators.push(animator);

    if (clip.id === "character-idle") {
      this.laptop = { animator, sprite, idle: effectiveClip, state: "typing", elapsed: 0, held: false };
    }

    return sprite;
  }

  /** Fetches the leaving animation ahead of time, so it starts without a wait. */
  preloadLeave() {
    if (!this.laptop) return Promise.resolve();
    this.leaveFrames ??= Assets.load(LEAVE_FRAMES);
    return this.leaveFrames;
  }

  /**
   * Plays the seated character getting up to leave, if this scene has one.
   * Resolves false if the scene was torn down first.
   */
  async playLeave(): Promise<boolean> {
    const laptop = this.laptop;
    if (!laptop || this.isLayoutModeEnabled || this.leave) return true;
    try {
      await this.preloadLeave();
    } catch (error) {
      console.error(error);
      return true;
    }
    if (this.laptop !== laptop) return false;
    if (this.leave) return true; // asked twice while loading

    const seated = laptop.sprite;
    const sprite = new Sprite(Assets.get(LEAVE_FRAMES[0]) as Texture);
    sprite.anchor.set(LEAVE_ANCHOR.x, LEAVE_ANCHOR.y);
    sprite.position.copyFrom(seated.position);
    sprite.width = Math.abs(seated.width) * LEAVE_WIDTH;
    sprite.height = Math.abs(seated.height) * LEAVE_HEIGHT;
    sprite.zIndex = seated.zIndex;
    seated.parent?.addChild(sprite);
    seated.visible = false;

    return new Promise((done) => {
      this.leave = { sprite, elapsed: 0, done };
    });
  }

  /** For trying the animation out: plays it, and the next call sits him back down. */
  toggleLeave() {
    const leave = this.leave;
    if (!leave) {
      void this.playLeave();
      return;
    }
    this.leave = null;
    leave.done(false);
    leave.sprite.destroy();
    if (this.laptop) this.laptop.sprite.visible = true;
    const coat = this.layoutEditableSpritesById.get(LEAVE_COAT_SPRITE_ID)?.sprite;
    if (coat) coat.visible = true;
  }

  private updateLeave(deltaMs: number) {
    const leave = this.leave;
    if (!leave || leave.sprite.destroyed) return;
    const before = leave.elapsed;
    leave.elapsed += deltaMs;

    const next = LEAVE_FRAME_ENDS.findIndex((ends) => leave.elapsed < ends);
    const index = next === -1 ? LEAVE_FRAMES.length - 1 : next;
    leave.sprite.texture = Assets.get(LEAVE_FRAMES[index]) as Texture;
    const coat = this.layoutEditableSpritesById.get(LEAVE_COAT_SPRITE_ID)?.sprite;
    if (coat && index >= LEAVE_COAT_FRAME) coat.visible = false;

    const played = LEAVE_FRAME_ENDS[LEAVE_FRAME_ENDS.length - 1];
    const end = played + LEAVE_HOLD_MS;
    if (before < end && leave.elapsed >= end) leave.done(true);
  }

  /** Shuts the laptop and keeps it shut. Returns how long until it is closed. */
  closeLaptop() {
    const laptop = this.laptop;
    if (!laptop || this.isLayoutModeEnabled || this.leave) return 0;
    laptop.held = true;
    const duration = 36 * LAPTOP_FRAME_MS;
    if (laptop.state === "closed") return 0;
    if (laptop.state === "closing") return duration - laptop.elapsed;

    // Caught half open, it shuts again from where it is.
    const from = laptop.state === "opening" ? Math.max(0, duration - laptop.elapsed) : 0;
    laptop.state = "closing";
    laptop.elapsed = from;
    laptop.animator.forcePlay(createLaptopClip("close"));
    laptop.animator.update(from);
    return duration - from;
  }

  /** Lets the character open it again, shortly. */
  openLaptop() {
    if (!this.laptop) return;
    this.laptop.held = false;
    if (this.laptop.state === "closed") this.laptop.elapsed = 0;
  }

  private updateLaptop(deltaMs: number) {
    const laptop = this.laptop;
    if (!laptop || laptop.state === "typing") return;
    laptop.elapsed += deltaMs;

    if (laptop.state === "closing" && laptop.elapsed >= 36 * LAPTOP_FRAME_MS) {
      laptop.state = "closed";
      laptop.elapsed = 0;
    } else if (laptop.state === "closed" && !laptop.held && laptop.elapsed >= LAPTOP_REOPEN_MS) {
      laptop.state = "opening";
      laptop.elapsed = 0;
      laptop.animator.forcePlay(createLaptopClip("open"));
    } else if (laptop.state === "opening" && laptop.elapsed >= 36 * LAPTOP_FRAME_MS) {
      laptop.state = "typing";
      laptop.animator.forcePlay(laptop.idle);
    }
  }

  private createSceneTwoCharacterSprite(config: SceneSpriteConfig) {
    const defaultConfig =
      sceneTwoEnvironmentSprites.find((sprite) => sprite.id === config.id) ??
      sceneThreeEnvironmentSprites.find((sprite) => sprite.id === config.id) ??
      sceneFourEnvironmentSprites.find((sprite) => sprite.id === config.id);

    if (defaultConfig) {
      if (!Number.isFinite(config.width) || config.width < 48 || config.width > 260) {
        config.width = defaultConfig.width;
      }

      if (!Number.isFinite(config.height) || config.height < 120 || config.height > 420) {
        config.height = defaultConfig.height;
      }

      if (!Number.isFinite(config.x) || config.x < -200 || config.x > VIRTUAL_WIDTH + 200) {
        config.x = defaultConfig.x;
      }

      if (!Number.isFinite(config.y) || config.y < 700 || config.y > VIRTUAL_HEIGHT + 200) {
        config.y = defaultConfig.y;
      }
    }

    const isCharacterV2 = config.assetId === "characterV2";
    const idleClip = isCharacterV2 ? createCharacterV2Clip("idle", 90) : createSceneTwoCharacterClip();
    const walkClip = isCharacterV2 ? createCharacterV2Clip("walk", 64) : createSceneTwoCharacterWalkClip();
    const talkClip = isCharacterV2 ? idleClip : createSceneTwoCharacterTalkClip();
    const walkWidthRatio = isCharacterV2 ? CHARACTER_V2_WALK_WIDTH_RATIO : 1.31;
    const walkHeightRatio = isCharacterV2 ? CHARACTER_V2_WALK_HEIGHT_RATIO : 1.05;
    const texture = walkClip.frames[0]?.texture ?? idleClip.frames[0]?.texture;
    const sprite = new Sprite(texture);
    const idleHeight = config.height;
    const idleWidth = config.width;
    const walkWidth = Math.round(idleWidth * walkWidthRatio);
    const walkHeight = Math.round(idleHeight * walkHeightRatio);

    const skipEntryWalk = config.runtimeType === "character";

    sprite.label = config.id;
    sprite.anchor.set(config.anchorX, config.anchorY);
    // A walk in is an ordinary walk to a target, so a click or an arrow key can redirect it.
    const walksInFromLeft = skipEntryWalk && Boolean(this.options.walkInFromLeft);
    // Until startWalkIn() knows where the screen edge is, wait far outside any screen.
    const startX = walksInFromLeft ? -10_000 : skipEntryWalk ? config.x : config.x - 520;
    sprite.position.set(startX, config.y);
    sprite.width = skipEntryWalk ? idleWidth : walkWidth;
    sprite.height = skipEntryWalk ? idleHeight : walkHeight;
    if (config.scaleX !== undefined || config.scaleY !== undefined) {
      sprite.scale.set(config.scaleX ?? 1, config.scaleY ?? 1);
    }
    sprite.alpha = config.alpha ?? 1;
    sprite.zIndex = config.zIndex ?? 0;
    if (config.blendMode) {
      sprite.blendMode = config.blendMode;
    }

    const animator = new SpriteAnimator(sprite);
    if (skipEntryWalk) {
      animator.setSize(idleWidth, idleHeight);
      animator.play(idleClip);
    } else {
      animator.setSize(walkWidth, walkHeight);
      animator.play(walkClip);
    }
    this.environmentAnimators.push(animator);
    this.sceneWalkInCharacterRuntime = {
      sprite,
      animator,
      idleClip,
      walkClip,
      talkClip,
      isTalking: false,
      idleWidth,
      walkWidth,
      walkHeight,
      walkWidthRatio,
      walkHeightRatio,
      height: idleHeight,
      idleX: config.x,
      entryStartX: config.x - 520,
      walkSpeed: 0.11,
      hasEntered: skipEntryWalk,
      skipEntryWalk,
      isWalkingIn: walksInFromLeft,
      targetX: null,
      inputDirection: 0,
    };

    return sprite;
  }

  private readonly handleTick = () => {
    if (!this.app) {
      return;
    }

    const deltaMs = this.app.ticker.deltaMS;

    for (const animator of this.environmentAnimators) {
      animator.update(deltaMs);
    }
    this.updateLaptop(deltaMs);
    this.updateLeave(deltaMs);

    for (const entity of this.actorEntities) {
      entity.update(deltaMs);
    }

    for (const effectSystem of this.effectSystems) {
      effectSystem.update(deltaMs);
    }

    // Animate water ripple displacement + sync animated shadow textures
    for (const entry of this.layoutEditableSpritesById.values()) {
      this.updateLayoutSpriteMotion(entry, deltaMs);
      if (entry.displacementSprite && entry.displacementFilter) {
        entry.waterElapsedMs = (entry.waterElapsedMs ?? 0) + deltaMs;
        // Scroll the tile; wrapping by one tile is seamless.
        const { width, height } = entry.displacementSprite;
        entry.displacementSprite.x = (entry.waterElapsedMs * 0.03) % width;
        entry.displacementSprite.y = (entry.waterElapsedMs * 0.045) % height;
      }
      // Shadows follow their sprite: walking, move actions, dragging and nudging.
      if (entry.shadowSprite) this.applyShadowToLayoutSprite(entry);
    }

    if (this.lightingEnabled) {
      for (const runtime of this.customLightsById.values()) {
        runtime.elapsedMs += deltaMs;
        const pulse = (Math.sin(runtime.elapsedMs * 0.00115) + 1) * 0.5;
        const scalePulse = Math.sin(runtime.elapsedMs * 0.00082 + 0.8) * 0.03;
        const entry = this.layoutEditableSpritesById.get(runtime.sprite.label);
        const baseAlpha =
          ((entry?.config.alpha ?? 0.22) * (entry?.config.light?.intensity ?? 1));

        runtime.sprite.alpha = Math.max(0, Math.min(1, baseAlpha + pulse * 0.03));
        runtime.sprite.width = runtime.baseWidth * (1 + scalePulse);
        runtime.sprite.height = runtime.baseHeight * (1 + scalePulse * 0.76);
        runtime.particleSystem?.update(deltaMs);

        // Particles are ordered with their light, whichever layer and Z it is given.
        const particles = runtime.particleSystem?.container;
        const parent = runtime.sprite.parent;
        if (particles && parent) {
          if (particles.parent !== parent) parent.addChild(particles);
          particles.zIndex = runtime.sprite.zIndex + 0.5;
        }
      }
    }

    for (const [spriteId, smokeSystem] of this.runtimeSmokeSystemsById) {
      const entry = this.layoutEditableSpritesById.get(spriteId);
      if (entry) {
        const sx = entry.sprite.position.x;
        const sy = entry.sprite.position.y;
        const sz = entry.sprite.zIndex;
        const current = smokeSystem.getControls();
        if (current.x !== sx || current.y !== sy || current.zIndex !== sz - 0.5) {
          smokeSystem.setControls({ x: sx, y: sy, zIndex: sz - 0.5 });
        }
      }
    }

    this.updateSceneTwoCharacter(deltaMs);
    this.syncActorCharacterShadow();
    this.syncSceneWalkCharacterRainSplashes();

    this.updateActionMenuIcons(deltaMs);
    this.updateHoverHint(deltaMs);
    this.syncBubbleToTarget("character");
    this.syncBubbleToTarget("cat");
    this.updateBubble("character", deltaMs);
    this.updateBubble("cat", deltaMs);
  };

  private updateSceneTwoCharacter(deltaMs: number) {
    const runtime = this.sceneWalkInCharacterRuntime;

    if (!runtime) {
      return;
    }

    if (!runtime.hasEntered) {
      const nextX = Math.min(runtime.idleX, runtime.sprite.position.x + deltaMs * runtime.walkSpeed);
      runtime.sprite.position.x = nextX;

      if (nextX >= runtime.idleX) {
        runtime.sprite.position.x = runtime.idleX;
        runtime.animator.setSize(runtime.idleWidth, runtime.height);
        runtime.animator.play(runtime.idleClip);
        runtime.hasEntered = true;
      }

      this.syncWalkInCharacterShadow();
      this.syncSceneWalkCharacterRainSplashes();

      return;
    }

    if (runtime.inputDirection !== 0) {
      const speed = deltaMs * runtime.walkSpeed;
      const nextX = Math.max(
        WALKABLE_GROUND_MIN_X,
        Math.min(WALKABLE_GROUND_MAX_X, runtime.sprite.position.x + runtime.inputDirection * speed),
      );

      runtime.targetX = null;
      runtime.animator.setSize(runtime.walkWidth, runtime.walkHeight);
      runtime.animator.play(runtime.walkClip);
      runtime.sprite.scale.x =
        runtime.inputDirection > 0 ? Math.abs(runtime.sprite.scale.x) : -Math.abs(runtime.sprite.scale.x);
      runtime.sprite.position.x = nextX;
      this.syncWalkInCharacterShadow();
      this.syncSceneWalkCharacterRainSplashes();
      return;
    }

    if (runtime.targetX === null) {
      return;
    }

    const distance = runtime.targetX - runtime.sprite.position.x;

    if (Math.abs(distance) <= 4) {
      runtime.sprite.position.x = runtime.targetX;
      runtime.targetX = null;
      runtime.isWalkingIn = false;
      runtime.animator.setSize(runtime.idleWidth, runtime.height);
      runtime.animator.play(runtime.idleClip);
      runtime.sprite.scale.x = Math.abs(runtime.sprite.scale.x);
      this.syncWalkInCharacterShadow();
      this.syncSceneWalkCharacterRainSplashes();
      return;
    }

    const direction = distance > 0 ? 1 : -1;
    const speed = deltaMs * runtime.walkSpeed;
    const nextX =
      direction > 0
        ? Math.min(runtime.targetX, runtime.sprite.position.x + speed)
        : Math.max(runtime.targetX, runtime.sprite.position.x - speed);

    runtime.animator.setSize(runtime.walkWidth, runtime.walkHeight);
    runtime.animator.play(runtime.walkClip);
    runtime.sprite.scale.x = direction > 0 ? Math.abs(runtime.sprite.scale.x) : -Math.abs(runtime.sprite.scale.x);
    runtime.sprite.position.x = nextX;
    this.syncWalkInCharacterShadow();
    this.syncSceneWalkCharacterRainSplashes();
  }

  private syncWalkInCharacterShadow() {
    if (!this.walkInCharacterShadowSystem || !this.sceneWalkInCharacterRuntime) {
      return;
    }

    const sprite = this.sceneWalkInCharacterRuntime.sprite;
    this.walkInCharacterShadowSystem.setTarget(
      sprite.position.x,
      sprite.position.y,
      Math.abs(sprite.width),
    );
  }

  private syncActorCharacterShadow() {
    if (!this.actorCharacterShadowSystem || !this.characterEntity) {
      return;
    }

    const sprite = this.characterEntity.sprite;
    this.actorCharacterShadowSystem.setTarget(
      sprite.position.x,
      sprite.position.y,
      Math.abs(sprite.width),
    );
  }

  private syncSceneWalkCharacterRainSplashes() {
    if (!this.rainSystem) {
      return;
    }

    const dynamicZones: RainCollisionZone[] = [];

    for (const [spriteId, entry] of this.layoutEditableSpritesById.entries()) {
      const rainSplashSegments =
        entry.config.rainSplashSegments?.length
          ? entry.config.rainSplashSegments
          : entry.config.rainSplash
            ? [entry.config.rainSplash]
            : [];

      if (rainSplashSegments.length === 0) {
        continue;
      }

      const sprite = entry.sprite;
      const width = Math.abs(sprite.width);
      const height = Math.abs(sprite.height);
      const left = sprite.position.x - width * entry.config.anchorX;
      const top = sprite.position.y - height * entry.config.anchorY;

      rainSplashSegments.forEach((rainSplash, index) => {
        if (!rainSplash?.enabled) {
          return;
        }

        const widthScale = Math.max(rainSplash.widthRatio ?? 1, 0);
        const splashXOffset = rainSplash.splashXOffset ?? 0;
        const baseSplashMinX = left + width * (rainSplash.splashLeft ?? 0.25) + splashXOffset;
        const baseSplashMaxX = left + width * (rainSplash.splashRight ?? 0.75) + splashXOffset;
        const baseSplashCenterX = (baseSplashMinX + baseSplashMaxX) * 0.5;
        const baseSplashHalfWidth = Math.max((baseSplashMaxX - baseSplashMinX) * 0.5, 0);
        const scaledSplashHalfWidth = baseSplashHalfWidth * widthScale;

        dynamicZones.push({
          id: `${spriteId}-rain-splash-${index}`,
          minX: left + width * (rainSplash.zoneLeft ?? 0.2),
          maxX: left + width * (rainSplash.zoneRight ?? 0.8),
          minY: top + height * (rainSplash.zoneTop ?? 0.1),
          maxY: top + height * (rainSplash.zoneBottom ?? 0.3),
          splashMinX: baseSplashCenterX - scaledSplashHalfWidth,
          splashMaxX: baseSplashCenterX + scaledSplashHalfWidth,
          splashY: top + height * (rainSplash.splashY ?? 0.12),
          splashLayer: rainSplash.splashLayer,
          randomSpread: rainSplash.randomSpread,
          minWidth:
            rainSplash.minWidthRatio !== undefined
              ? width * rainSplash.minWidthRatio
              : rainSplash.minWidth,
          maxWidth:
            rainSplash.maxWidthRatio !== undefined
              ? width * rainSplash.maxWidthRatio
              : rainSplash.maxWidth,
          minDurationMs: rainSplash.minDurationMs,
          maxDurationMs: rainSplash.maxDurationMs,
        });
      });
    }

    this.rainSystem.setDynamicCollisionZones(dynamicZones);
  }

  private readonly handleSceneGroundClick = (event: FederatedPointerEvent) => {
    if (this.isLayoutModeEnabled) {
      return;
    }

    const runtime = this.sceneWalkInCharacterRuntime;

    if (!runtime || !runtime.hasEntered || !this.scaledSceneRoot) {
      return;
    }

    const localPoint = this.scaledSceneRoot.toLocal(event.global);

    if (localPoint.y < WALKABLE_GROUND_MIN_Y || localPoint.y > WALKABLE_GROUND_MAX_Y) {
      return;
    }

    runtime.isWalkingIn = false;
    runtime.targetX = Math.max(WALKABLE_GROUND_MIN_X, Math.min(WALKABLE_GROUND_MAX_X, localPoint.x));
    this.hideActionMenuIcons();
    this.hideBubble("character");
    this.hideBubble("cat");
    event.stopPropagation();
  };

  setWalkInputDirection(direction: -1 | 0 | 1) {
    const runtime = this.sceneWalkInCharacterRuntime;

    if (!runtime || !runtime.hasEntered) {
      return;
    }

    runtime.inputDirection = direction;
    if (direction !== 0) runtime.isWalkingIn = false;

    if (direction !== 0 && runtime.isTalking) {
      runtime.isTalking = false;
    }

    if (direction === 0 && runtime.targetX === null) {
      const shouldResumeTalk = runtime.isTalking;
      runtime.animator.setSize(runtime.idleWidth, runtime.height);
      runtime.animator.play(shouldResumeTalk ? runtime.talkClip : runtime.idleClip);
      runtime.sprite.scale.x = Math.abs(runtime.sprite.scale.x);
      this.syncWalkInCharacterShadow();
      this.syncSceneWalkCharacterRainSplashes();
    }
  }

  private readonly handleCharacterClick = () => {
    const overrideMessage = this.options.getInteractionOverrideMessage?.("character");

    if (overrideMessage) {
      this.activeCharacterBubbleOverrideMessage = overrideMessage;
      this.hideActionMenuIcons();
      this.showBubble("character");
      return;
    }

    this.activeCharacterBubbleOverrideMessage = null;
    this.hideActionMenuIcons();
    this.activeCharacterBubbleMessageIndex = this.characterBubbleMessageIndex;
    this.showBubble("character");

    if (characterBubbleMessages.length === 0) {
      return;
    }

    this.characterBubbleMessageIndex =
      (this.characterBubbleMessageIndex + 1) % characterBubbleMessages.length;

    this.options.onCharacterClick?.();
  };

  private readonly handleCatClick = () => {
    const overrideMessage = this.options.getInteractionOverrideMessage?.("cat");

    if (overrideMessage) {
      this.activeCharacterBubbleOverrideMessage = overrideMessage;
      this.hideActionMenuIcons();
      this.showBubble("character");
      return;
    }

    this.hideActionMenuIcons();
    this.showBubble("cat");
  };

  private readonly handleSignClick = () => {
    if (this.isLayoutModeEnabled) {
      this.setSelectedLayoutSprite("sign");
      return;
    }

    const overrideMessage = this.options.getInteractionOverrideMessage?.("sign");

    if (overrideMessage) {
      this.activeCharacterBubbleOverrideMessage = overrideMessage;
      this.hideActionMenuIcons();
      this.showBubble("character");
      return;
    }

    this.activeCharacterBubbleOverrideMessage = SIGN_HINT_MESSAGE;
    this.hideActionMenuIcons();
    this.showBubble("character");
  };

  private handleObjectActionMenuClick(objectId: string, event?: FederatedPointerEvent) {
    if (this.isLayoutModeEnabled) {
      this.setSelectedLayoutSprite(objectId);
      return;
    }

    const overrideMessage = this.options.getInteractionOverrideMessage?.(objectId);

    if (overrideMessage != null) {
      if (overrideMessage) {
        this.activeCharacterBubbleOverrideMessage = overrideMessage;
        this.hideActionMenuIcons();
        this.showBubble("character");
      }
      return;
    }

    if (!this.isSpriteClickableForGameplay(objectId)) {
      return;
    }

    const menu = this.actionMenuConfigByObjectId.get(objectId);
    const message = interactiveObjectMessages.get(objectId) ?? null;
    const defaultActionId = this.options.getDefaultObjectActionId?.(objectId);
    const enabledIcons = this.getEnabledActionMenuIcons(objectId);
    const interaction = this.getResolvedInteractionConfig(objectId);

    if (defaultActionId) {
      this.hideActionMenuIcons();
      this.options.onActionMenuAction?.(objectId, defaultActionId);
      return;
    }

    const opensDirectly = this.layoutEditableSpritesById.get(objectId)?.config.interaction?.infoModal?.direct;
    if (opensDirectly || (interaction.hasDrawer && !interaction.hasInfo)) {
      this.hideActionMenuIcons();
      this.options.onActionMenuAction?.(objectId, `${objectId}-generic-info`);
      return;
    }

    if (enabledIcons.length === 0) {
      if (interaction.bubbleMessage || message) {
        this.activeCharacterBubbleOverrideMessage = interaction.bubbleMessage ?? message;
        this.hideActionMenuIcons();
        this.showBubble("character");
      }

      return;
    }

    this.activeCharacterBubbleOverrideMessage =
      interaction.bubbleMessage ?? menu?.onInteractMessage ?? message;
    this.updateActionMenuAnchor(objectId, event);
    this.showActionMenuIcons(objectId);
    this.showBubble("character");
  }

  private updateActionMenuAnchor(objectId: string, event?: FederatedPointerEvent) {
    if (!event || !this.layers) {
      this.actionMenuAnchor = null;
      return;
    }

    const localPoint = this.layers.effectsLayer.toLocal(event.global);
    this.actionMenuAnchor = {
      menuId: objectId,
      x: localPoint.x,
      y: localPoint.y,
    };
  }

  private handleActionMenuIconClick(icon: ActionMenuIconRuntime) {
    const layoutInteraction = this.layoutEditableSpritesById.get(icon.objectId)?.config.interaction;
    const shouldPreferLayoutInfo =
      icon.kind === "info" &&
      Boolean(
        layoutInteraction?.infoModal ||
          layoutInteraction?.hasInfo,
      );

    if (shouldPreferLayoutInfo) {
      this.options.onActionMenuAction?.(icon.objectId, `${icon.objectId}-generic-info`);
      this.hideActionMenuIcons();

      return;
    }

    if (icon.actionId.endsWith("-generic-info") || icon.actionId.endsWith("-generic-collect")) {
      this.options.onActionMenuAction?.(icon.objectId, icon.actionId);
      this.hideActionMenuIcons();

      return;
    }

    this.options.onActionMenuAction?.(icon.objectId, icon.actionId);
    this.hideActionMenuIcons();

    if (icon.consumeObjectOnUse) {
      this.consumeSceneObject(icon.objectId);
    }

    if (icon.message) {
      this.activeCharacterBubbleOverrideMessage = icon.message;
      this.showBubble("character");
    }
  }

  private handleActionMenuIconHover(icon: ActionMenuIconRuntime, isHovering: boolean) {
    if (!icon.sprite.visible) {
      return;
    }

    const { targetY: baseTargetY } = this.getActionMenuIconPositions(icon);
    const targetScale =
      (this.actionMenuIconsState === "revealing" ? icon.sprite.scale.x : 1) *
      (isHovering ? ACTION_MENU_ICON_HOVER_SCALE : 1);
    const baseScale = this.actionMenuIconsState === "revealing" ? icon.sprite.scale.x : 1;
    const scaleDelta = targetScale - baseScale;
    const hoverTargetY = baseTargetY + (icon.height * scaleDelta) / 2;

    gsap.to(icon.sprite.scale, {
      x: targetScale,
      y: targetScale,
      duration: 0.18,
      ease: "power2.out",
      overwrite: true,
    });

    gsap.to(icon.sprite.position, {
      y: isHovering ? hoverTargetY : baseTargetY,
      duration: 0.18,
      ease: "power2.out",
      overwrite: true,
    });
  }

  private handleInteractiveHoverChange(isHovering: boolean) {
    if (this.isLayoutModeEnabled) {
      this.options.onInteractiveHoverChange?.(false);
      return;
    }

    this.options.onInteractiveHoverChange?.(isHovering);
  }

  private handleLayoutPointerDown(spriteId: string, event: FederatedPointerEvent) {
    if (!this.isLayoutModeEnabled) {
      return;
    }
    this.stopSequence(); // editing ends a preview

    const entry = this.layoutEditableSpritesById.get(spriteId);
    const parent = entry?.sprite.parent;

    if (!entry || !parent) {
      return;
    }

    const localPoint = parent.toLocal(event.global);

    this.selectedLayoutSpriteId = spriteId;
    this.activeLayoutDrag = {
      spriteId,
      parent,
      offsetX: entry.sprite.position.x - localPoint.x,
      offsetY: entry.sprite.position.y - localPoint.y,
    };

    this.refreshLayoutEditableSpriteInteractions();
    this.emitLayoutStateChange();
    event.stopPropagation();
  }

  private readonly handleLayoutPointerMove = (event: FederatedPointerEvent) => {
    if (!this.isLayoutModeEnabled || !this.activeLayoutDrag) {
      return;
    }

    const entry = this.layoutEditableSpritesById.get(this.activeLayoutDrag.spriteId);

    if (!entry) {
      return;
    }

    const localPoint = this.activeLayoutDrag.parent.toLocal(event.global);
    entry.sprite.position.set(
      Math.round(localPoint.x + this.activeLayoutDrag.offsetX),
      Math.round(localPoint.y + this.activeLayoutDrag.offsetY),
    );
    this.emitLayoutStateChange();
  };

  private readonly handleLayoutPointerUp = () => {
    if (!this.activeLayoutDrag) {
      return;
    }

    this.activeLayoutDrag = null;
    this.refreshLayoutEditableSpriteInteractions();
    this.emitLayoutStateChange();
  };

  private consumeSceneObject(objectId: string) {
    const sprite = this.environmentSpritesById.get(objectId);

    if (!sprite) {
      return;
    }

    sprite.visible = false;
    sprite.eventMode = "none";
  }

  public consumeLayoutSprite(objectId: string) {
    const entry = this.layoutEditableSpritesById.get(objectId);

    if (!entry) {
      return;
    }

    this.collectedLayoutSpriteIds.add(objectId);
    entry.sprite.visible = false;
    entry.sprite.eventMode = "none";
  }

  public hideLayoutSprite(objectId: string) {
    const entry = this.layoutEditableSpritesById.get(objectId);
    if (!entry) return;
    entry.sprite.alpha = 0;
    const smokeSystem = this.runtimeSmokeSystemsById.get(objectId);
    if (smokeSystem) smokeSystem.container.visible = false;
  }

  public showLayoutSprite(objectId: string, animate = false) {
    const entry = this.layoutEditableSpritesById.get(objectId);
    if (!entry) return;
    const targetAlpha = entry.config.alpha ?? 1;
    entry.revealed = true;
    this.refreshLayoutEditableSpriteInteractions();
    const smokeSystem = this.runtimeSmokeSystemsById.get(objectId);
    if (smokeSystem) smokeSystem.container.visible = true;
    if (animate) {
      entry.sprite.alpha = 0;
      gsap.to(entry.sprite, { alpha: targetAlpha, duration: 0.8, ease: "power2.out" });
    } else {
      entry.sprite.alpha = targetAlpha;
    }
  }

  public async changeLayoutSpriteTexture(objectId: string, src: string) {
    const entry = this.layoutEditableSpritesById.get(objectId);
    if (!entry) return;
    try {
      const texture = await Assets.load(src);
      entry.sprite.texture = texture;
    } catch {
      // src failed to load, leave texture unchanged
    }
  }

  private showActionMenuIcons(menuId: string) {
    this.actionMenuIconsState = "revealing";
    this.actionMenuIconsElapsedMs = 0;
    const enabledIconIds = new Set(this.getEnabledActionMenuIcons(menuId).map((icon) => icon.actionId));

    for (const icon of this.actionMenuIcons) {
      const isActive = icon.menuId === menuId && enabledIconIds.has(icon.actionId);
      const { originX, originY } = this.getActionMenuIconPositions(icon);
      icon.sprite.visible = isActive;
      icon.sprite.alpha = 0;
      icon.sprite.scale.set(0.6);
      icon.sprite.position.set(originX, originY);
    }
  }

  private hideActionMenuIcons() {
    this.actionMenuIconsState = "hidden";
    this.actionMenuIconsElapsedMs = 0;
    this.actionMenuAnchor = null;

    for (const icon of this.actionMenuIcons) {
      const { originX, originY } = this.getActionMenuIconPositions(icon);
      icon.sprite.visible = false;
      icon.sprite.alpha = 0;
      icon.sprite.scale.set(0.6);
      icon.sprite.position.set(originX, originY);
    }
  }

  private updateActionMenuIcons(deltaMs: number) {
    if (this.actionMenuIconsState !== "revealing") {
      return;
    }

    this.actionMenuIconsElapsedMs += deltaMs;
    const progress = Math.min(this.actionMenuIconsElapsedMs / ACTION_MENU_ICONS_REVEAL_MS, 1);
    const easedProgress = 1 - (1 - progress) * (1 - progress);

    for (const icon of this.actionMenuIcons) {
      if (!icon.sprite.visible) {
        continue;
      }

      const { originX, originY, targetX, targetY } = this.getActionMenuIconPositions(icon);
      icon.sprite.alpha = easedProgress;
      icon.sprite.scale.set(0.6 + 0.4 * easedProgress);
      icon.sprite.position.set(
        originX + (targetX - originX) * easedProgress,
        originY + (targetY - originY) * easedProgress,
      );
    }

    if (progress >= 1) {
      this.actionMenuIconsState = "visible";
    }
  }

  private getActionMenuIconPositions(icon: ActionMenuIconRuntime) {
    if (this.actionMenuAnchor && this.actionMenuAnchor.menuId === icon.menuId) {
      return {
        originX: this.actionMenuAnchor.x + icon.originOffsetX,
        originY: this.actionMenuAnchor.y + icon.originOffsetY,
        targetX: this.actionMenuAnchor.x + icon.targetOffsetX,
        targetY: this.actionMenuAnchor.y + icon.targetOffsetY,
      };
    }

    const objectSprite = this.environmentSpritesById.get(icon.objectId);
    const baseX = objectSprite?.position.x ?? 0;
    const baseY = objectSprite?.position.y ?? 0;

    return {
      originX: baseX + icon.originOffsetX,
      originY: baseY + icon.originOffsetY,
      targetX: baseX + icon.targetOffsetX,
      targetY: baseY + icon.targetOffsetY,
    };
  }

  private createBubbleSprite(
    label: string,
    assetId: "bubble" | "bubbleMouse",
    x: number,
    y: number,
    width: number,
    height: number,
    withText: boolean,
  ) {
    const texture = Assets.get(assetId) as Texture;
    const bubble = new Sprite(texture);

    bubble.label = label;
    bubble.anchor.set(0.5, 1);
    bubble.position.set(x, y);
    bubble.width = width;
    bubble.height = height;
    bubble.alpha = 0;
    bubble.visible = false;

    let text: Text | null = null;

    if (withText) {
      text = new Text({
        text: "",
        style: new TextStyle({
          fill: "#3a2415",
          fontFamily: "Pixelify Sans",
          fontSize: 21,
          fontWeight: "600",
          lineHeight: 24,
          wordWrap: true,
          wordWrapWidth: 258,
        }),
      });
      text.label = `${label}-text`;
      text.anchor.set(0.5, 0.5);
      text.position.set(x, y - 64);
      text.alpha = 0;
      text.visible = false;
    }

    return { sprite: bubble, text };
  }

  private syncBubbleToTarget(target: BubbleTarget) {
    const bubble = this.getBubbleRuntime(target);
    // The seated character of a built scene speaks too, though nothing else follows him.
    const targetSprite =
      bubble.followSprite ?? (target === "character" ? (this.laptop?.sprite ?? null) : null);

    if (!bubble.sprite) {
      return;
    }

    // The bubble sits over the speaker's head and moves with the scene, like any object.
    let targetX = targetSprite ? targetSprite.position.x + bubble.offsetX : bubble.baseX;
    const targetY = targetSprite
      ? targetSprite.position.y - Math.abs(targetSprite.height) + bubble.offsetY
      : bubble.baseY;

    // If it would open cut off, or out of sight, it is moved into view once, then left alone.
    const parent = bubble.sprite.parent;
    if (bubble.state !== "hidden" && bubble.nudge === undefined && parent && this.app) {
      const half = bubble.sprite.width / 2 + 6;
      const left = parent.toLocal({ x: 0, y: 0 }).x + half;
      const right = parent.toLocal({ x: this.app.screen.width, y: 0 }).x - half;
      const inView =
        left > right ? (left + right) / 2 : Math.max(left, Math.min(right, targetX));
      bubble.nudge = inView - targetX;
    }
    targetX += bubble.nudge ?? 0;

    bubble.baseX = targetX;
    bubble.baseY = targetY;

    if (bubble.state === "hidden") {
      bubble.sprite.position.set(targetX, targetY);

      if (bubble.text) {
        bubble.text.position.set(
          targetX,
          targetY - bubble.baseHeight * CHARACTER_BUBBLE_TEXT_Y_RATIO,
        );
      }

      return;
    }

    bubble.sprite.position.set(targetX, targetY);

    if (bubble.text) {
      bubble.text.position.set(
        targetX,
        targetY - bubble.sprite.height * CHARACTER_BUBBLE_TEXT_Y_RATIO,
      );
    }
  }

  private readonly showBubble = (target: BubbleTarget) => {
    const bubble = this.getBubbleRuntime(target);
    const bubbleSprite = bubble.sprite;

    if (!bubbleSprite) {
      return;
    }

    if (target === "character") {
      this.hideBubble("cat");
    } else {
      this.hideBubble("character");
    }

    bubble.nudge = undefined;
    bubbleSprite.visible = true;
    bubbleSprite.alpha = 0;
    bubble.state = "fadingIn";
    bubble.visibleElapsedMs = 0;
    bubble.typingElapsedMs = 0;
    bubble.displayedTextLength = 0;

    if (target === "character" && this.sceneWalkInCharacterRuntime) {
      const cr = this.sceneWalkInCharacterRuntime;
      if (!cr.isTalking && cr.inputDirection === 0) {
        cr.isTalking = true;
        cr.animator.setSize(cr.idleWidth, cr.height);
        cr.animator.play(cr.talkClip);
      }
    }

    if (bubble.text) {
      const fullText =
        target === "character"
          ? this.activeCharacterBubbleOverrideMessage ??
            characterBubbleMessages[this.activeCharacterBubbleMessageIndex] ??
            DEFAULT_CHARACTER_BUBBLE_MESSAGE
          : "";

      if (target === "character" && fullText) {
        this.configureCharacterBubbleLayout(fullText);
        // The time to type it out, then time to read it: longer lines stay longer.
        bubble.visibleDurationMs = fullText.length * (CHARACTER_TYPING_STEP_MS + 40) + 2500;
      } else {
        bubble.visibleDurationMs = BUBBLE_VISIBLE_MS;
      }

      bubble.text.text = "";
      bubble.text.alpha = 0;
      bubble.text.visible = true;
    }
  };

  private hideBubble(target: BubbleTarget) {
    const bubble = this.getBubbleRuntime(target);
    const bubbleSprite = bubble.sprite;

    if (!bubbleSprite) {
      return;
    }

    bubbleSprite.alpha = 0;
    bubbleSprite.visible = false;
    bubble.state = "hidden";
    bubble.visibleElapsedMs = 0;
    bubble.visibleDurationMs = BUBBLE_VISIBLE_MS;
    bubble.typingElapsedMs = 0;
    bubble.displayedTextLength = 0;

    if (target === "character" && this.sceneWalkInCharacterRuntime) {
      const cr = this.sceneWalkInCharacterRuntime;
      if (cr.isTalking) {
        cr.isTalking = false;
        cr.animator.setSize(cr.idleWidth, cr.height);
        cr.animator.play(cr.idleClip);
      }
    }

    if (bubble.text) {
      bubble.text.text = "";
      bubble.text.alpha = 0;
      bubble.text.visible = false;
    }

    bubbleSprite.position.set(bubble.baseX, bubble.baseY);
    bubbleSprite.width = bubble.baseWidth;
    bubbleSprite.height = bubble.baseHeight;

    if (bubble.text) {
      bubble.text.position.set(
        bubble.baseX,
        bubble.baseY - bubble.baseHeight * CHARACTER_BUBBLE_TEXT_Y_RATIO,
      );
    }
  }

  private updateBubble(target: BubbleTarget, deltaMs: number) {
    const bubble = this.getBubbleRuntime(target);
    const bubbleSprite = bubble.sprite;

    if (!bubbleSprite) {
      return;
    }

    if (bubble.state === "fadingIn") {
      bubbleSprite.alpha = Math.min(bubbleSprite.alpha + deltaMs / BUBBLE_FADE_IN_MS, 1);
      if (bubble.text) {
        bubble.text.alpha = bubbleSprite.alpha;
      }

      if (bubbleSprite.alpha >= 1) {
        bubble.state = "visible";
        bubble.visibleElapsedMs = 0;
      }
      return;
    }

    if (bubble.state === "visible") {
      bubble.visibleElapsedMs += deltaMs;
      this.updateCharacterBubbleTyping(target, deltaMs);

      if (bubble.visibleElapsedMs >= bubble.visibleDurationMs) {
        bubble.state = "fadingOut";
      }
      return;
    }

    if (bubble.state !== "fadingOut") {
      return;
    }

    bubbleSprite.alpha = Math.max(bubbleSprite.alpha - deltaMs / BUBBLE_FADE_OUT_MS, 0);
    if (bubble.text) {
      bubble.text.alpha = bubbleSprite.alpha;
    }

    if (bubbleSprite.alpha <= 0) {
      this.hideBubble(target);
    }
  }

  private getBubbleRuntime(target: BubbleTarget) {
    return target === "character" ? this.characterBubble : this.catBubble;
  }

  private updateCharacterBubbleTyping(target: BubbleTarget, deltaMs: number) {
    if (target !== "character") {
      return;
    }

    const bubble = this.characterBubble;
    const currentText =
      this.activeCharacterBubbleOverrideMessage ??
      characterBubbleMessages[this.activeCharacterBubbleMessageIndex] ??
      DEFAULT_CHARACTER_BUBBLE_MESSAGE;

    if (!bubble.text || bubble.displayedTextLength >= currentText.length) {
      return;
    }

    bubble.typingElapsedMs += deltaMs;
    const nextLength = Math.min(
      currentText.length,
      Math.floor(bubble.typingElapsedMs / CHARACTER_TYPING_STEP_MS),
    );

    if (nextLength === bubble.displayedTextLength) {
      return;
    }

    bubble.displayedTextLength = nextLength;
    bubble.text.text = currentText.slice(0, nextLength);
  }

  private configureCharacterBubbleLayout(fullText: string) {
    const bubble = this.characterBubble;

    if (!bubble.sprite || !bubble.text) {
      return;
    }

    const style = bubble.text.style;
    let wrapWidth = CHARACTER_BUBBLE_MIN_WIDTH - CHARACTER_BUBBLE_HORIZONTAL_PADDING;

    style.wordWrapWidth = wrapWidth;
    bubble.text.text = fullText;

    while (
      bubble.text.height > CHARACTER_BUBBLE_MIN_HEIGHT - CHARACTER_BUBBLE_VERTICAL_PADDING &&
      wrapWidth < CHARACTER_BUBBLE_MAX_WIDTH - CHARACTER_BUBBLE_HORIZONTAL_PADDING
    ) {
      wrapWidth = Math.min(
        wrapWidth + 20,
        CHARACTER_BUBBLE_MAX_WIDTH - CHARACTER_BUBBLE_HORIZONTAL_PADDING,
      );
      style.wordWrapWidth = wrapWidth;
      bubble.text.text = fullText;
    }

    const bubbleWidth = Math.max(
      CHARACTER_BUBBLE_MIN_WIDTH,
      Math.min(
        CHARACTER_BUBBLE_MAX_WIDTH,
        Math.ceil(bubble.text.width + CHARACTER_BUBBLE_HORIZONTAL_PADDING),
      ),
    );
    const bubbleHeight = Math.max(
      CHARACTER_BUBBLE_MIN_HEIGHT,
      Math.min(
        CHARACTER_BUBBLE_MAX_HEIGHT,
        Math.ceil(
          bubble.text.height +
            CHARACTER_BUBBLE_VERTICAL_PADDING +
            CHARACTER_BUBBLE_TAIL_ALLOWANCE,
        ),
      ),
    );

    bubble.sprite.position.set(bubble.baseX, bubble.baseY);
    bubble.sprite.width = bubbleWidth;
    bubble.sprite.height = bubbleHeight;
    bubble.text.position.set(
      bubble.baseX,
      bubble.baseY - bubbleHeight * CHARACTER_BUBBLE_TEXT_Y_RATIO,
    );
    bubble.text.text = "";
  }
}
