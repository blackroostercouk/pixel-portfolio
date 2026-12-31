export type SceneLayerName =
  | "backgroundLayer"
  | "environmentLayer"
  | "actorLayer"
  | "effectsLayer";

export type SceneAssetId =
  | "background"
  | "backgroundScene2"
  | "backgroundScene3"
  | "backgroundScene4"
  | "scene3Smoke"
  | "lamp"
  | "bench"
  | "bag"
  | "raincot"
  | "knottyAds"
  | "knottyBasket1"
  | "knottyBasket2"
  | "knottyCenterSign"
  | "knottyChair"
  | "knottyEmptyBasket"
  | "knottyFlower"
  | "knottyFlower2"
  | "knottyFlower3"
  | "knottyFlower4"
  | "knottyGift"
  | "knottyGimmick"
  | "knottyKnitts"
  | "knottyLeadder"
  | "knottyLamp"
  | "knottyModel"
  | "knottyPaint"
  | "scene2Character"
  | "knottyShopSign"
  | "knottyStone"
  | "knottyTable"
  | "knottyWhole"
  | "shopifyHouse"
  | "shopifyBoxes"
  | "shopifyFlowerBasket"
  | "shopifyUmbrella"
  | "webflowMainPart"
  | "webflowCube1"
  | "webflowCube2"
  | "webflowDecor1"
  | "webflowDecor2"
  | "webflowDecor3"
  | "webflowDetailBar"
  | "webflowGrass"
  | "webflowHerb"
  | "webflowMaskot"
  | "webflowSandik"
  | "webflowSign"
  | "webflowStoneDecor1"
  | "webflowStoneDecor5"
  | "webflowStoneDecorMashroom"
  | "webflowStoneDecorMini"
  | "webflowStoneGate"
  | "webflowStoneLedder1"
  | "webflowStoneMini2"
  | "webflowTable"
  | "webflowFirstProp"
  | "webflowSignProp"
  | "webflowDirection"
  | "trash"
  | "coffee"
  | "sign"
  | "ufo"
  | "statue"
  | "workingDesk"
  | "vinylTurning"
  | "logo"
  | "bubble"
  | "bubbleMouse"
  | "infoIcon"
  | "collectIcon"
  | "character"
  | "cat"
  | "typingGently"
  | "webflowTyping"
  | "frog-jump-000"
  | "frog-idle-000"
  | "copper-idle-000"
  | "moss-idle-000"
  | "moss-walk-000"
  | "moss-pickup-000"
  | "moss-lantern-walk-000"
  | "mechanical-frog-tamer-000"
  | "mecha-frog-wave-000"
  | "mecha-frog-look-up-000"
  | "mecha-frog-crouch-000"
  | "raven-000"
  | "willow-tree-000"
  | "vesper-idle-000"
  | "creation-machine-000"
  | "varn-idle-000"
  | "patrik-idle-000"
  | "master-idle-000"
  | "tubes-000"
  | "vesper-update-000"
  | "float-2-000"
  | "float-1-000"
  | "master-cocoon-000"
  | "master-cocoon-update-000"
  | "characterV2";

export type SceneActionIconKind = "info" | "collect";

export type SceneInfoModalStageId = "normal" | "updated" | "final";

export type SceneInfoModalStageConfig = {
  title?: string;
  text?: string;
  imageSrc?: string;
  secondImageSrc?: string;
  windowMode?: boolean;
  bodyText?: string;
  portraitSrc?: string;
  inputEnabled?: boolean;
  inputPlaceholder?: string;
  correctAnswer?: string;
  collectibleSrc?: string;
  collectibleLabel?: string;
  collectibleFinishImageSrc?: string;
};

export type SceneInfoModalConfig = {
  direct?: boolean;         // a click opens the window straight away, without the icon menu
  solvedBy?: string;        // once this conversation is passed, `solved` replaces the normal view
  solved?: SceneInfoModalStageConfig;
  normal?: SceneInfoModalStageConfig;
  updated?: SceneInfoModalStageConfig;
  final?: SceneInfoModalStageConfig;
};

export type SceneDrawerConfig = {
  title?: string;
  bodyHtml?: string;
};

export type SceneSpriteRainSplashSegmentConfig = {
  enabled?: boolean;
  zoneLeft?: number;
  zoneRight?: number;
  zoneTop?: number;
  zoneBottom?: number;
  splashLeft?: number;
  splashRight?: number;
  splashXOffset?: number;
  splashY?: number;
  splashLayer?: "scene" | "overlay";
  randomSpread?: number;
  widthRatio?: number;
  minWidth?: number;
  maxWidth?: number;
  minWidthRatio?: number;
  maxWidthRatio?: number;
  minDurationMs?: number;
  maxDurationMs?: number;
};

export type SceneSpriteRainSplashConfig = SceneSpriteRainSplashSegmentConfig;

export type SceneSpriteVisualConfig = {
  brightness?: number;
  contrast?: number;
  waterRipple?: boolean;
  waterRippleStrength?: number;
  blur?: number;
};

export type SceneSpriteLightConfig = {
  color?: string;
  intensity?: number;
  blendMode?: "normal" | "screen" | "add" | "lighten";
};

export type SceneSpriteProjectionShadowConfig = {
  enabled?: boolean;
  angle?: number;
  length?: number;
  alpha?: number;
  flipY?: boolean;
  offsetX?: number;
  offsetY?: number;
};

export type SceneSpriteParticleConfig = {
  enabled?: boolean;
  count?: number;
  color?: string;
  size?: number;
  opacity?: number;
  speed?: number;
  drift?: number;
  areaWidth?: number;
  areaHeight?: number;
  blendMode?: "normal" | "screen" | "add" | "lighten";
};

export type CollectibleItemDefinition = {
  id: string;
  label: string;
  iconSrc: string;
  targetObjectId?: string;
  targetAction?: "openModal" | "giveCollectible";
  targetCollectibleItemId?: string;
  targetCollectibleSrc?: string;
  targetCollectibleLabel?: string;
  consumeOnUse?: boolean;
};

export type InteractionSlot = {
  id: string;
  acceptsItemId: string;
  onFill?: "reveal" | "change"; // reveal: alpha 0→1 | change: swap texture
  targetSpriteId?: string;      // sprite to affect (both modes)
  changesToSrc?: string;        // change mode: new texture src
  /** @deprecated use targetSpriteId */
  revealsSpriteId?: string;
};

// "When this happens, move that sprite while it plays another animation."
export type SceneMoveActionConfig = {
  trigger: "click" | "item";
  itemId?: string;          // registry item, when trigger is "item"
  targetSpriteId?: string;  // defaults to the sprite that was clicked
  animation?: string;       // animated preset played while moving
  dx: number;
  dy: number;
  durationMs: number;
  endBehavior: "stay" | "return" | "hide";
  flip?: boolean;
  freeze?: boolean;         // hold the last frame of the animation instead of playing it
  jumpHeight?: number;      // arc height in px; 0 slides along the ground
  hops?: number;            // number of jumps the distance is split into
};

// A cutscene: several objects move one after another, one step at a time.
export type SceneSequenceStep = {
  spriteId: string;
  animation?: string;       // animated preset played during the step
  dx: number;               // moves from wherever the previous step left the object
  dy: number;
  durationMs: number;
  faceLeft?: boolean;
  freeze?: boolean;         // hold the last frame of the animation, e.g. after picking something up
  after: "stay" | "hide";
};

export type SceneSequenceConfig = {
  trigger: "click" | "item" | "dialogue";
  itemId?: string;          // registry item, when trigger is "item"
  dialogueId?: string;      // conversation that must be passed, when trigger is "dialogue"
  steps: SceneSequenceStep[];
};

// "When this happens, go to another scene or reveal an object."
export type SceneDialogueConfig = {
  trigger: "click" | "item";
  itemId?: string;          // registry item, when trigger is "item"
} & SceneDialogueStep & {
  then?: SceneDialogueStep[]; // conversations that follow, one per visit
  // Once the story is over (that conversation is passed), only these last words are said.
  final?: { dialogueId: string; after: string };
};

export type SceneDialogueStep = {
  dialogueId: string;
  requires?: string[];      // dialogue ids (or "seen:<sprite id>") needed first
  itemId?: string;          // this conversation only starts when that item is used
  showSpriteId?: string;    // hidden object to show once this one is passed
};

export type SceneCompleteActionConfig = {
  trigger: "click" | "item" | "slots" | "game" | "move" | "dialogue";
  itemId?: string;          // registry item, when trigger is "item"
  action: "scene" | "reveal";
  sceneId?: string;         // builder scene to open
  targetSpriteId?: string;  // hidden sprite to show
  delayMs?: number;
  afterDialogueId?: string; // only works once this conversation has been finished
  lockedMessage?: string;   // what the character says before that
};

export type SceneSpriteInteractionConfig = {
  clickable?: boolean;
  hasInfo?: boolean;
  hasDrawer?: boolean;
  collectible?: boolean;
  collectibleItemId?: string;
  collectLabel?: string;
  collectIconSrc?: string;
  collectTargetObjectId?: string;
  collectTargetAction?: "openModal" | "giveCollectible";
  collectTargetCollectibleSrc?: string;
  collectTargetCollectibleLabel?: string;
  collectConsumeOnUse?: boolean;
  rewardCollectibleItemId?: string;
  rewardTargetObjectId?: string;
  rewardTargetAction?: "openModal" | "giveCollectible";
  rewardTargetCollectibleSrc?: string;
  rewardTargetCollectibleLabel?: string;
  rewardConsumeOnUse?: boolean;
  // Simplified item system:
  givesCollectibleItemId?: string;       // collectible sprite → which registry item it gives
  acceptedCollectibleItemId?: string;    // target sprite → which registry item unlocks it
  onAcceptAction?: "openModal" | "giveCollectible";
  onAcceptGivesItemId?: string;          // if giveCollectible, which registry item to give
  // Multi-slot puzzle system:
  slots?: InteractionSlot[];
  slotsRewardItemId?: string;             // registry item to give when ALL slots are filled
  // Mini-game interaction:
  hasGame?: boolean;
  gameId?: string;                       // which game to open ("sliding-puzzle")
  onGameWinAction?: "giveItem" | "openModal";
  onGameWinItemId?: string;              // registry item to give on win
  clickAnimateFrames?: string[];
  clickAnimateFrameMs?: number;
  animTriggerItemId?: string; // registry item id that also triggers the click animation
  moveAction?: SceneMoveActionConfig;
  onComplete?: SceneCompleteActionConfig;
  /** Shown over the object while the pointer is on it. */
  hoverText?: string;
  /** Clicking looks through a telescope at this picture. */
  telescopeImageSrc?: string;
  dialogue?: SceneDialogueConfig;
  sequence?: SceneSequenceConfig;
  hasYesNo?: boolean;
  yesNoQuestion?: string;
  yesNoYesAction?: "contact-form" | "go-to-scene";
  yesNoYesScene?: string;
  yesNoNoMessage?: string;
  bubbleMessage?: string;
  infoTitle?: string;
  infoDescription?: string;
  infoImageSrc?: string;
  infoModal?: SceneInfoModalConfig;
  drawer?: SceneDrawerConfig;
  spotifyUrl?: string;
  youtubeUrl?: string;
};

export type SceneActionIconConfig = {
  id: string;
  kind: SceneActionIconKind;
  targetX: number;
  targetY: number;
  width: number;
  height: number;
  message: string;
  inventoryItemId?: string;
  consumeObjectOnUse?: boolean;
};

export type SceneObjectActionMenuConfig = {
  objectId: string;
  originX: number;
  originY: number;
  onInteractMessage?: string;
  actions: SceneActionIconConfig[];
};

export type InventoryItemDefinition = {
  id: string;
  label: string;
  iconSrc: string;
};

export type FutureCharacterState =
  | "idle"
  | "closeLaptop"
  | "standUp"
  | "walk"
  | "exit";

export type FutureCatState = "idle" | "wake" | "stand" | "follow";

export type SceneRuntimeSpriteType =
  | "character"
  | "character-idle"
  | "cat"
  | "light"
  | "smoke"
  | "hotspot" // invisible clickable area (doors, painted-on objects)
  | "wind-turbine"
  | "statue"
  | "working-desk"
  | "vinyl-turning"
  | "two-character-fight"
  | "small-breath-and-bre"
  | "character-slightly-t"
  | "animate-only-subtle"
  | "dont-change-the-ima"
  | "the-hands-emerge-fro"
  | "typing-gently"
  | "webflow-typing"
  | "frog-jump"
  | "frog-idle"
  | "copper-idle"
  | "moss-idle"
  | "moss-walk"
  | "moss-pickup"
  | "moss-lantern-walk"
  | "mechanical-frog-tamer"
  | "mecha-frog-wave"
  | "mecha-frog-look-up"
  | "mecha-frog-crouch"
  | "raven"
  | "willow-tree"
  | "vesper-idle"
  | "creation-machine"
  | "varn-idle"
  | "patrik-idle"
  | "master-idle"
  | "tubes"
  | "vesper-update"
  | "float-2"
  | "float-1"
  | "master-cocoon"
  | "master-cocoon-update";

export type SceneSpriteConfig = {
  id: string;
  assetId: string;
  src?: string;
  runtimeType?: SceneRuntimeSpriteType;
  x: number;
  y: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  alpha?: number;
  blendMode?: "normal" | "screen" | "add" | "lighten" | "multiply";
  ignoreSceneScale?: boolean;
  layer?: SceneLayerName;
  zIndex?: number;
  interaction?: SceneSpriteInteractionConfig;
  rainSplash?: SceneSpriteRainSplashConfig;
  rainSplashSegments?: SceneSpriteRainSplashSegmentConfig[];
  visuals?: SceneSpriteVisualConfig;
  light?: SceneSpriteLightConfig;
  particles?: SceneSpriteParticleConfig;
  shadow?: SceneSpriteProjectionShadowConfig;
  smokeControls?: SceneSpriteRuntimeSmokeConfig;
  initiallyHidden?: boolean;
  flipX?: boolean; // drawn mirrored
  animSpeed?: number;
  animStopFrame?: number;
  animClickFrame?: number;
  animControlEnabled?: boolean;
};

export type SceneSmokeAppearance = {
  color?: string; // #rrggbb at birth
  colorEnd?: string; // #rrggbb at end of life
  blendMode?: string; // one of SMOKE_BLEND_MODES
  puffCount?: number;
  size?: number;
  growth?: number;
  width?: number;
  softness?: number;
  spread?: number;
  wind?: number;
  sway?: number;
  spin?: number;
  fadeIn?: number;
  fadeOut?: number;
};

export type SceneSpriteRuntimeSmokeConfig = SceneSmokeAppearance & {
  density?: number;
  drift?: number;
  rise?: number;
  speed?: number;
  scale?: number;
};

export type LayoutSpriteSnapshot = {
  id: string;
  assetId: string;
  src?: string;
  runtimeType?: SceneRuntimeSpriteType;
  x: number;
  y: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  alpha?: number;
  blendMode?: "normal" | "screen" | "add" | "lighten" | "multiply";
  ignoreSceneScale?: boolean;
  layer?: SceneLayerName;
  zIndex?: number;
  interaction?: SceneSpriteInteractionConfig;
  rainSplash?: SceneSpriteRainSplashConfig;
  rainSplashSegments?: SceneSpriteRainSplashSegmentConfig[];
  visuals?: SceneSpriteVisualConfig;
  light?: SceneSpriteLightConfig;
  particles?: SceneSpriteParticleConfig;
  shadow?: SceneSpriteProjectionShadowConfig;
  smokeControls?: SceneSpriteRuntimeSmokeConfig;
  initiallyHidden?: boolean;
  flipX?: boolean; // drawn mirrored
  animSpeed?: number;
  animStopFrame?: number;
  animClickFrame?: number;
  animControlEnabled?: boolean;
};

export type SceneThreeSmokeControls = SceneSmokeAppearance & {
  x: number;
  y: number;
  scale: number;
  density: number;
  drift: number;
  rise: number;
  speed: number;
  zIndex: number;
};

export type GroundActorConfig<TState extends string> = SceneSpriteConfig & {
  kind: "groundActor";
  initialState: TState;
  futureStates: readonly TState[];
};
