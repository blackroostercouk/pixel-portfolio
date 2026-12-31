"use client";

import { RAIN_SLIDER_DEFAULTS, toRainLayerPatch, type RainLayerSettings } from "@/lib/game/effects/rain-config";
import { useEffect, useRef, useState, type ChangeEvent, useCallback } from "react";
import { Directions, Expand, Grid3x3, Logout, Play, Smartphone, Volume, Volume3 } from "pixelarticons/react";
import Link from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import { useEditor } from "@tiptap/react";
import { PixelSceneController } from "@/lib/game/pixel-scene-controller";
import { playParticleDissolve } from "@/lib/game/effects/particle-dissolve";
import { useGameSession } from "@/lib/game/hooks/use-game-session";
import { useRainAudio } from "@/lib/game/hooks/use-rain-audio";
import { useAvatarDrawer } from "@/lib/game/hooks/use-avatar-drawer";
import { useCursorFollow } from "@/lib/game/hooks/use-cursor-follow";
import { useInventoryAnimations } from "@/lib/game/hooks/use-inventory-animations";
import { useInfoModal } from "@/lib/game/hooks/use-info-modal";
import { useSceneLayoutEditor } from "@/lib/game/hooks/use-scene-layout-editor";
import { DEFAULT_VIGNETTE_STRENGTH } from "@/lib/game/hooks/use-scene-layout-editor";
import { LayoutPanel } from "@/components/game-ui/layout-panel";
import { PortfolioEditor } from "@/components/game-ui/portfolio-editor";
import { TelescopeView } from "@/components/game-ui/telescope-view";
import { PhonePortfolio } from "@/components/game-ui/phone-portfolio";
import { LayoutInfoModal } from "@/components/game-ui/layout-info-modal";
import { InfoEditor } from "@/components/game-ui/info-editor";
import { DrawerEditor } from "@/components/game-ui/drawer-editor";
import { CollectEditor } from "@/components/game-ui/collect-editor";
import { CollectibleItemsModal } from "@/components/game-ui/collectible-items-modal";
import { GameModal } from "@/components/game-ui/game-modal";
import type { GameId } from "@/components/game-ui/game-modal";
import { SpotifyPlayer } from "@/components/game-ui/spotify-player";
import { YouTubePlayer } from "@/components/game-ui/youtube-player";
import { SceneLoadingScreen } from "@/components/game-ui/scene-loading-screen";
import { useAuth } from "@/lib/auth/use-auth";
import { ItemInfoModal } from "@/components/game-ui/item-info-modal";
import { SceneMapOverlay } from "@/components/game-ui/scene-map-overlay";
import { YesNoModal } from "@/components/game-ui/yes-no-modal";
import { DialogueBox } from "@/components/game-ui/dialogue-box";
import {
  type Dialogue,
  isPassed,
  loadDialogue,
  loadDialogueProgress,
  DIALOGUE_ITEMS_KEY,
  pickStep,
  saveDialogueProgress,
} from "@/lib/game/dialogue";
import { sceneRegistry } from "@/lib/game/scene-registry";
import {
  BUILDER_SCENE_SELECT_PREFIX,
  INTERACTION_TARGET_LABELS,
  PLAYFUL_ITEM_USE_MESSAGES,
} from "@/lib/game/builder-constants";
import { pickRotatingMessage } from "@/lib/game/layout-utils";
import type {
  SceneCompleteActionConfig,
  SceneDialogueStep,
  SceneInfoModalConfig,
  SceneDrawerConfig,
  SceneInfoModalStageId,
  InteractionSlot,
} from "@/lib/game/types";

const PUZZLE_SLOTS_KEY = "puzzle-slots";

function getPuzzleSlots(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(PUZZLE_SLOTS_KEY) ?? "{}") as Record<string, true>;
  } catch {
    return {};
  }
}

function setPuzzleSlot(key: string) {
  try {
    const current = getPuzzleSlots();
    current[key] = true;
    localStorage.setItem(PUZZLE_SLOTS_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}
import type { SceneId } from "@/lib/game/core/game-state";


export function PixelScene() {
  const game = useGameSession();
  const shellRef = useRef<HTMLElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PixelSceneController | null>(null);
  const gameRef = useRef(game);
  const selectedInventoryItemIdRef = useRef<string | null>(null);
  const playfulInteractionRotationRef = useRef<Record<string, number>>({});
  const hasAppliedDefaultSceneRef = useRef(false);

  gameRef.current = game;

  const auth = useAuth();

  const [isReady, setIsReady] = useState(false);
  // Counts finished scene builds. A cached scene can rebuild so fast that `isReady`
  // goes false and back to true in one render, so effects would not see it change.
  const [sceneBuild, setSceneBuild] = useState(0);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isRainEnabled, setIsRainEnabled] = useState(true);
  const isRainEnabledRef = useRef(true);
  isRainEnabledRef.current = isRainEnabled;
  const [isStarsEnabled, setIsStarsEnabled] = useState(true);
  const isStarsEnabledRef = useRef(true);
  isStarsEnabledRef.current = isStarsEnabled;
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [isLightingEnabled, setIsLightingEnabled] = useState(true);
  const [isLayoutModeEnabled, setIsLayoutModeEnabled] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [telescopeSrc, setTelescopeSrc] = useState<string | null>(null);
  const [isPortfolioOpen, setIsPortfolioOpen] = useState(false);
  const [isPortfolioEditorOpen, setIsPortfolioEditorOpen] = useState(false);
  // Where the character sits with a laptop, it is shut before the phone comes up.
  const phoneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openPortfolio = () => {
    if (phoneTimerRef.current) return;
    const wait = controllerRef.current?.closeLaptop() ?? 0;
    phoneTimerRef.current = setTimeout(() => {
      phoneTimerRef.current = null;
      setIsPortfolioOpen(true);
    }, wait);
  };
  const closePortfolio = useCallback(() => {
    setIsPortfolioOpen(false);
    controllerRef.current?.openLaptop();
  }, []);
  useEffect(() => () => clearTimeout(phoneTimerRef.current ?? undefined), []);
  const [isInfoEditorOpen, setIsInfoEditorOpen] = useState(false);
  const [isDrawerEditorOpen, setIsDrawerEditorOpen] = useState(false);
  const [isCollectEditorOpen, setIsCollectEditorOpen] = useState(false);
  const [isItemsRegistryOpen, setIsItemsRegistryOpen] = useState(false);
  const [activeGame, setActiveGame] = useState<{ gameId: GameId; spriteId: string } | null>(null);
  const [activeSpotifyUrl, setActiveSpotifyUrl] = useState<string | null>(null);
  const setActiveSpotifyUrlRef = useRef(setActiveSpotifyUrl);
  setActiveSpotifyUrlRef.current = setActiveSpotifyUrl;
  const [activeYouTubeUrl, setActiveYouTubeUrl] = useState<string | null>(null);
  const setActiveYouTubeUrlRef = useRef(setActiveYouTubeUrl);
  setActiveYouTubeUrlRef.current = setActiveYouTubeUrl;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [acquiredItem, setAcquiredItem] = useState<{ label: string; iconSrc: string } | null>(null);
  const acquiredItemTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setAcquiredItemRef = useRef(setAcquiredItem);
  setAcquiredItemRef.current = setAcquiredItem;
  const setActiveGameRef = useRef(setActiveGame);
  setActiveGameRef.current = setActiveGame;
  const completedGameSpritesRef = useRef<Set<string>>(new Set());
  const [isPortrait, setIsPortrait] = useState(false);
  const [selectedInfoEditorStage, setSelectedInfoEditorStage] =
    useState<SceneInfoModalStageId>("normal");
  const [layoutInfoImageOptions, setLayoutInfoImageOptions] = useState<string[]>([]);
  const [isUploadingInfoImage, setIsUploadingInfoImage] = useState(false);
  const [isUploadingCollectibleImage, setIsUploadingCollectibleImage] = useState(false);
  const [isUploadingCollectIcon, setIsUploadingCollectIcon] = useState(false);
  const [activeDialogue, setActiveDialogue] = useState<Dialogue | null>(null);
  const [activeYesNoSpriteId, setActiveYesNoSpriteId] = useState<string | null>(null);

  const currentScene = sceneRegistry[game.state.currentSceneId];
  const activeItemInfo =
    game.content.inventoryItems.find((item) => item.id === game.state.activeItemInfoId) ?? null;
  const selectedInventoryItem =
    game.inventoryItems.find((item) => item.id === game.state.selectedInventoryItemId) ?? null;

  selectedInventoryItemIdRef.current = selectedInventoryItem?.id ?? null;

  useRainAudio(isRainEnabled, isSoundEnabled);
  const avatarDrawer = useAvatarDrawer();
  const cursorFollow = useCursorFollow(!!selectedInventoryItem);
  const { registerInventoryItemRef } = useInventoryAnimations(game.inventoryItems);
  const infoModal = useInfoModal({ onCollect: game.addDynamicInventoryItem });
  const layout = useSceneLayoutEditor(currentScene.id, controllerRef);

  // The scene change transition: the old scene breaks into particles, and once the new
  // scene is built it gathers out of particles on the black screen.
  const sceneKey =
    currentScene.id === "scene-builder" ? `${currentScene.id}:${layout.activeBuilderSceneId}` : currentScene.id;
  const sceneKeyRef = useRef(sceneKey);
  sceneKeyRef.current = sceneKey;
  const isLayoutModeRef = useRef(isLayoutModeEnabled);
  isLayoutModeRef.current = isLayoutModeEnabled;
  const transitionRef = useRef<ReturnType<typeof playParticleDissolve> | null>(null);
  const revealScene = () => {
    const transition = transitionRef.current;
    if (!transition) return;
    void transition.finished.then(() => {
      if (transitionRef.current !== transition) return;
      transition.reveal(controllerRef.current?.renderFrame() ?? null, () => {
        transitionRef.current = null;
        controllerRef.current?.startWalkIn();
      });
    });
  };
  useEffect(() => () => transitionRef.current?.close(), []);
  // The last scene that finished building, so a rebuild of it does not walk in again.
  const enteredSceneKeyRef = useRef<string | null>(null);

  // Runs a sprite's "On Complete" action. The controller's callbacks are created
  // once, so they reach the latest version through this ref.
  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runCompleteActionRef = useRef<
    (spriteId: string, trigger: SceneCompleteActionConfig["trigger"], itemId?: string) => boolean
  >(() => false);
  runCompleteActionRef.current = (spriteId, trigger, itemId) => {
    const snapshot =
      layout.latestLayoutSpritesRef.current.find((s) => s.id === spriteId) ??
      controllerRef.current?.getLayoutSpriteSnapshotById(spriteId);
    const config = snapshot?.interaction?.onComplete;
    if (!config || config.trigger !== trigger) return false;
    if (trigger === "item" && config.itemId !== itemId) return false;
    const targetId = config.action === "scene" ? config.sceneId : config.targetSpriteId;
    if (!targetId) return false;
    if (config.afterDialogueId && !loadDialogueProgress().passed.has(config.afterDialogueId)) {
      controllerRef.current?.showCharacterBubble(config.lockedMessage || "Not yet. I still have things to do here.");
      return true;
    }

    // One click can arrive twice; only the first schedules the action.
    if (completeTimerRef.current) return true;
    // Handing something over to move on: the character gets up to leave first.
    const leaves = config.action === "scene" && trigger === "item";
    if (leaves) void controllerRef.current?.preloadLeave();

    completeTimerRef.current = setTimeout(async () => {
      const finished = leaves ? await controllerRef.current?.playLeave() : true;
      completeTimerRef.current = null;
      if (finished === false) return;
      if (config.action === "reveal") {
        controllerRef.current?.showLayoutSprite(targetId, true);
      } else {
        layout.setActiveBuilderSceneId(targetId);
        layout.setSelectedLayoutSpriteId(null);
        game.setScene("scene-builder");
      }
    }, config.delayMs ?? 0);
    return true;
  };
  // Plays the scene sequence waiting for this event, whichever object it is set on.
  const runSequenceRef = useRef<
    (trigger: "click" | "item" | "dialogue", spriteId: string | null, key?: string) => boolean
  >(() => false);
  runSequenceRef.current = (trigger, spriteId, key) => {
    const controller = controllerRef.current;
    if (!controller) return false;
    const config = spriteId
      ? (
          layout.latestLayoutSpritesRef.current.find((s) => s.id === spriteId) ??
          controller.getLayoutSpriteSnapshotById(spriteId)
        )?.interaction?.sequence
      : controller.findDialogueSequence(key);
    if (!config || config.trigger !== trigger) return false;
    if (trigger === "item" && config.itemId !== key) return false;
    return controller.runSequence(config.steps);
  };
  // The object that started the open dialogue; none for a preview.
  const dialogueSpriteRef = useRef<string | null>(null);
  const dialogueStepRef = useRef<SceneDialogueStep | null>(null);
  const startDialogue = (
    dialogueId: string,
    spriteId: string | null = null,
    step: SceneDialogueStep | null = null,
  ) => {
    loadDialogue(dialogueId)
      .then((dialogue) => {
        dialogueSpriteRef.current = spriteId;
        dialogueStepRef.current = step;
        setActiveDialogue(dialogue);
      })
      .catch((error) => console.error(error));
  };
  // Returns true when this object's dialogue is set up for the trigger.
  const runDialogueRef = useRef<(spriteId: string, itemId?: string) => boolean>(() => false);
  runDialogueRef.current = (spriteId, itemId) => {
    // Clicks wait until the cutscene has finished.
    if (controllerRef.current?.isSequencePlaying()) return true;
    const snapshot =
      layout.latestLayoutSpritesRef.current.find((s) => s.id === spriteId) ??
      controllerRef.current?.getLayoutSpriteSnapshotById(spriteId);
    const config = snapshot?.interaction?.dialogue;
    if (!config || itemId) return false;
    const { step, locked } = pickStep(config, loadDialogueProgress());
    const neededItem = step.itemId ?? (config.trigger === "item" ? config.itemId : undefined);
    if (neededItem) {
      const held = gameRef.current.state.dynamicInventoryItems?.find(
        (d) => d.id === selectedInventoryItemIdRef.current,
      );
      const heldId =
        held?.registryItemId ?? layout.collectibleItemsRef.current.find((r) => r.label === held?.label)?.id;
      if (heldId !== neededItem) {
        // An object that only talks when given something keeps its normal click behaviour.
        if (config.trigger === "item") return false;
        setTimeout(() => controllerRef.current?.showCharacterBubble("I should find what they need first."), 0);
        return true;
      }
    }
    if (locked) {
      // After the click is done, or the handled click would clear the bubble.
      setTimeout(() => controllerRef.current?.showCharacterBubble("I should look around a bit more first."), 0);
    } else {
      startDialogue(step.dialogueId, spriteId, step);
    }
    return true;
  };
  useEffect(
    () => () => {
      if (completeTimerRef.current) clearTimeout(completeTimerRef.current);
    },
    [],
  );

  // ─── Derived selected sprite ──────────────────────────────────────────────

  const selectedLayoutSprite =
    layout.effectiveLayoutSprites.find((s) => s.id === layout.selectedLayoutSpriteId) ??
    layout.layoutSpritesWithSmoke.find((s) => s.id === layout.selectedLayoutSpriteId) ??
    null;
  const isSmokeSelected = layout.selectedLayoutSpriteId === "scene3-smoke";
  const isRuntimeSmokeSelected =
    selectedLayoutSprite && "runtimeType" in selectedLayoutSprite
      ? selectedLayoutSprite.runtimeType === "smoke"
      : false;
  const selectedLayoutSpriteLive =
    layout.selectedLayoutSpriteId && !isSmokeSelected
      ? (controllerRef.current?.getSelectedLayoutSpriteSnapshot() ?? selectedLayoutSprite)
      : selectedLayoutSprite;
  const selectedLayoutSpriteLiveInteraction =
    selectedLayoutSpriteLive && "interaction" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.interaction
      : undefined;
  const selectedLayoutSpriteInteraction =
    layout.selectedLayoutSpriteId && !isSmokeSelected
      ? (controllerRef.current?.getSelectedLayoutSpriteInteraction() ??
          selectedLayoutSpriteLiveInteraction ??
          null)
      : null;
  const selectedLayoutSpriteRainSplash =
    selectedLayoutSpriteLive && "rainSplash" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.rainSplash
      : undefined;
  const selectedLayoutSpriteRainSplashSegments =
    selectedLayoutSpriteLive && "rainSplashSegments" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.rainSplashSegments
      : undefined;
  const selectedLayoutSpriteVisuals =
    selectedLayoutSpriteLive && "visuals" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.visuals
      : undefined;
  const selectedLayoutSpriteLight =
    selectedLayoutSpriteLive && "light" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.light
      : undefined;
  const selectedLayoutSpriteParticles =
    selectedLayoutSpriteLive && "particles" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.particles
      : undefined;
  const selectedLayoutSpriteRuntimeType =
    selectedLayoutSpriteLive && "runtimeType" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.runtimeType
      : undefined;
  const selectedLayoutSpriteShadow =
    selectedLayoutSpriteLive && "shadow" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.shadow
      : undefined;
  const selectedLayoutSpriteAlpha =
    selectedLayoutSpriteLive && "alpha" in selectedLayoutSpriteLive
      ? selectedLayoutSpriteLive.alpha
      : undefined;
  const isLightSelected = selectedLayoutSpriteRuntimeType === "light";
  const selectedLayoutSpriteWidth = Math.max(1, Math.abs(selectedLayoutSpriteLive?.width ?? 0));
  const effectiveRainSplashSegments = selectedLayoutSpriteRainSplashSegments?.length
    ? selectedLayoutSpriteRainSplashSegments
    : selectedLayoutSpriteRainSplash
      ? [selectedLayoutSpriteRainSplash]
      : [];
  const activeRainSplashSegment =
    effectiveRainSplashSegments[layout.selectedRainSplashSegmentIndex] ??
    effectiveRainSplashSegments[0];
  const activeRainSplashWidthPercent = Math.round((activeRainSplashSegment?.widthRatio ?? 1) * 100);
  const activeRainSplashMinWidthPercent = Math.round(
    (activeRainSplashSegment?.minWidthRatio ??
      (activeRainSplashSegment?.minWidth ?? 10) / selectedLayoutSpriteWidth) *
      100,
  );
  const activeRainSplashMaxWidthPercent = Math.round(
    (activeRainSplashSegment?.maxWidthRatio ??
      (activeRainSplashSegment?.maxWidth ?? 22) / selectedLayoutSpriteWidth) *
      100,
  );

  const selectedLayoutInfoModal =
    (selectedLayoutSpriteLiveInteraction?.infoModal as SceneInfoModalConfig | undefined) ?? {};
  const selectedInfoEditorStageConfig = selectedLayoutInfoModal[selectedInfoEditorStage] ?? {};
  const selectedLayoutDrawer =
    (selectedLayoutSpriteLiveInteraction?.drawer as SceneDrawerConfig | undefined) ?? {};
  const activeLayoutDrawer =
    (infoModal.activeLayoutInfoModal?.interaction.drawer as SceneDrawerConfig | undefined) ??
    undefined;

  const selectedSceneOptionValue =
    currentScene.id === "scene-builder"
      ? `${BUILDER_SCENE_SELECT_PREFIX}${layout.activeBuilderSceneId}`
      : currentScene.id;
  const cursorLabel = selectedInventoryItem
    ? cursorFollow.isHoveringInteractiveObject
      ? "Use"
      : selectedInventoryItem.label
    : null;

  const updateSelectedDrawerConfig = (patch: Partial<SceneDrawerConfig>) => {
    const currentDrawer =
      (controllerRef.current?.getSelectedLayoutSpriteSnapshot()?.interaction?.drawer as
        | SceneDrawerConfig
        | undefined) ?? selectedLayoutDrawer;
    const nextDrawer = { ...currentDrawer, ...patch };
    controllerRef.current?.updateSelectedLayoutSpriteInteraction({
      drawer: Object.values(nextDrawer).some((v) => v !== undefined && v !== "")
        ? nextDrawer
        : undefined,
    });
  };

  // ─── Tiptap drawer editor ─────────────────────────────────────────────────

  const drawerEditor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      Link.configure({ openOnClick: false, autolink: true, defaultProtocol: "https" }),
    ],
    content: selectedLayoutDrawer.bodyHtml ?? "",
    editable: isDrawerEditorOpen,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      updateSelectedDrawerConfig({
        bodyHtml:
          html === "<p></p>" || html.replace(/<[^>]*>/g, "").trim() === "" ? undefined : html,
      });
    },
  });

  // Rain Depth sliders are saved in the scene, so they survive reloads and rebuilds.
  const rainLayers = layout.activeBuilderScene?.rainLayers ?? [];
  const handleRainLayerChange = (layerIndex: number, patch: RainLayerSettings) => {
    layout.updateActiveBuilderScene({
      rainLayers: RAIN_SLIDER_DEFAULTS.map((_, i) =>
        i === layerIndex ? { ...rainLayers[i], ...patch } : { ...rainLayers[i] },
      ),
    });
  };
  const rainLayersKey = JSON.stringify(rainLayers);
  useEffect(() => {
    if (!isReady) return;
    (JSON.parse(rainLayersKey) as RainLayerSettings[]).forEach((settings, i) =>
      controllerRef.current?.updateRainLayerConfig(i, toRainLayerPatch(settings)),
    );
  }, [isReady, sceneBuild, rainLayersKey]);
  const rainGroundDepth = layout.activeBuilderScene?.rainGroundDepth ?? 0;
  const rainGroundLine = layout.activeBuilderScene?.rainGroundLine;
  useEffect(() => {
    if (!isReady) return;
    controllerRef.current?.setRainGround(rainGroundDepth, rainGroundLine);
  }, [isReady, sceneBuild, rainGroundDepth, rainGroundLine]);

  // ─── Effects ──────────────────────────────────────────────────────────────

  useEffect(() => {
    setIsReady(false);
    setLoadProgress(0);

    const host = hostRef.current;
    if (!host) return;

    let isMounted = true;
    let isBuilt = false;
    const builtSceneKey = sceneKey;
    const activeBuilderScene = layout.activeBuilderScene;
    // Scenes named "... In" or "... Interior" are indoors. The character walks into the others.
    const walksIn =
      currentScene.id === "scene-builder" &&
      !!activeBuilderScene &&
      !/\b(in|interior)$/i.test(activeBuilderScene.label.trim()) &&
      enteredSceneKeyRef.current !== sceneKey &&
      !isLayoutModeEnabled;
    const controller = new PixelSceneController({
      sceneId: currentScene.id,
      walkInFromLeft: walksIn,
      onLoadProgress: (p) => setLoadProgress(p),
      runtimeSceneBackgroundSrc: currentScene.id === "scene-builder"
        ? (activeBuilderScene?.backgroundLayers?.length ? null : (activeBuilderScene?.backgroundSrc ?? null))
        : undefined,
      runtimeSceneBackgroundLayers: activeBuilderScene?.backgroundLayers?.length ? activeBuilderScene.backgroundLayers : undefined,
      runtimeSceneBackgroundBrightness: activeBuilderScene?.backgroundBrightness,
      runtimeSceneBackgroundContrast: activeBuilderScene?.backgroundContrast,
      runtimeSceneBackgroundPlaybackRate: activeBuilderScene?.backgroundPlaybackRate,
      runtimeSceneSprites: activeBuilderScene?.sprites.map((s) => ({ ...s, layer: s.layer ?? "environmentLayer" })) ?? [],
      onActionMenuAction: (objectId, actionId) => {
        if (actionId.endsWith("-generic-collect")) {
          const snapshot =
            layout.latestLayoutSpritesRef.current.find((s) => s.id === objectId) ??
            controllerRef.current?.getLayoutSpriteSnapshotById(objectId);
          // New simple path: givesCollectibleItemId → registry item
          const givesItemId = snapshot?.interaction?.givesCollectibleItemId;
          const registryGiveItem = givesItemId
            ? layout.collectibleItemsRef.current.find((r) => r.id === givesItemId)
            : null;
          const label = registryGiveItem?.label ?? snapshot?.interaction?.collectLabel ?? snapshot?.interaction?.infoTitle ?? objectId;
          const iconSrc = registryGiveItem?.iconSrc ?? snapshot?.interaction?.collectIconSrc ?? snapshot?.src ?? "";
          game.addDynamicInventoryItem({
            id: objectId,
            label,
            iconSrc,
            registryItemId: registryGiveItem?.id,
            consumeOnUse: registryGiveItem?.consumeOnUse,
          });
          controllerRef.current?.consumeLayoutSprite(objectId);
          return;
        }

        if (actionId.endsWith("-generic-info")) {
          const snapshot =
            layout.latestLayoutSpritesRef.current.find((s) => s.id === objectId) ??
            controllerRef.current?.getLayoutSpriteSnapshotById(objectId);
          let interaction = snapshot?.interaction;
          const info = interaction?.infoModal;
          if (interaction && info?.solvedBy && info.solved && loadDialogueProgress().passed.has(info.solvedBy)) {
            interaction = { ...interaction, infoModal: { ...info, normal: info.solved } };
          }

          if (interaction) {
            if (interaction.hasDrawer && !interaction.hasInfo) {
              avatarDrawer.setIsAvatarDrawerOpen(true);
              infoModal.setActiveLayoutInfoModal({ spriteId: objectId, interaction });
              return;
            }
            const preferredStage =
              infoModal.resolvedLayoutInfoModalStagesRef.current[objectId] ?? "normal";
            infoModal.setActiveLayoutInfoModal({ spriteId: objectId, interaction });
            infoModal.setActiveLayoutInfoModalStage(preferredStage);
            infoModal.setActiveLayoutInfoModalFlipped(false);
            infoModal.setActiveLayoutInfoInputValue("");
            return;
          }
        }
        gameRef.current.runInteractableAction(objectId, actionId);
      },
      onInteractiveHoverChange: (isHovering) => {
        cursorFollow.setIsHoveringInteractiveObject(isHovering);
      },
      onLayoutStateChange: layout.onLayoutStateChange,
      onMoveActionFinished: (sourceId) => {
        runCompleteActionRef.current(sourceId, "move");
      },
      getInteractionOverrideMessage: (objectId) => {
        // hasGame: open game modal regardless of inventory state
        {
          const snap =
            layout.latestLayoutSpritesRef.current.find((s) => s.id === objectId) ??
            controllerRef.current?.getLayoutSpriteSnapshotById(objectId);
          if (snap?.interaction?.hasGame && !completedGameSpritesRef.current.has(objectId)) {
            const gameId = (snap.interaction.gameId ?? "sliding-puzzle") as GameId;
            setActiveGameRef.current({ gameId, spriteId: objectId });
            return "";
          }
          if (snap?.interaction?.spotifyUrl && !selectedInventoryItemIdRef.current) {
            setActiveSpotifyUrlRef.current(snap.interaction.spotifyUrl);
            return "";
          }
          if (snap?.interaction?.youtubeUrl && !selectedInventoryItemIdRef.current) {
            setActiveYouTubeUrlRef.current(snap.interaction.youtubeUrl);
            return "";
          }
          if (snap?.interaction?.hasYesNo && !selectedInventoryItemIdRef.current) {
            setActiveYesNoSpriteId(objectId);
            return "";
          }
        }

        if (runDialogueRef.current(objectId)) return "";
        if (runSequenceRef.current("click", objectId)) return "";
        if (runCompleteActionRef.current(objectId, "click")) return "";

        const telescopeImage = (
          layout.latestLayoutSpritesRef.current.find((s) => s.id === objectId) ??
          controllerRef.current?.getLayoutSpriteSnapshotById(objectId)
        )?.interaction?.telescopeImageSrc;
        if (telescopeImage) {
          setTelescopeSrc(telescopeImage);
          return "";
        }

        const selectedItemId = selectedInventoryItemIdRef.current;
        if (!selectedItemId) return null;

        // Check dynamic inventory items (collected layout sprites)
        const dynamicItem = gameRef.current.state.dynamicInventoryItems?.find((d) => d.id === selectedItemId);
        if (dynamicItem) {
          const targetSnap =
            layout.latestLayoutSpritesRef.current.find((s) => s.id === objectId) ??
            controllerRef.current?.getLayoutSpriteSnapshotById(objectId);

          // ── SLOT PUZZLE PATH ──────────────────────────────────────────────
          const slots = targetSnap?.interaction?.slots;
          const effectiveRegistryId =
            dynamicItem.registryItemId ??
            layout.collectibleItemsRef.current.find((r) => r.label === dynamicItem.label)?.id;

          // ── ANIM TRIGGER ITEM PATH ───────────────────────────────────────
          const animTriggerItemId = targetSnap?.interaction?.animTriggerItemId;
          let animTriggeredByItem = false;
          if (animTriggerItemId && effectiveRegistryId && animTriggerItemId === effectiveRegistryId) {
            controllerRef.current?.triggerSpriteClickAnimation(objectId);
            animTriggeredByItem = true;
            // Don't return — fall through so acceptedCollectibleItemId / give-item paths still run
          }
          // ── END ANIM TRIGGER ITEM PATH ────────────────────────────────────

          // ── MOVE ACTION ITEM PATH ────────────────────────────────────────
          const moveAction = targetSnap?.interaction?.moveAction;
          let movedByItem = false;
          if (moveAction?.trigger === "item" && moveAction.itemId && moveAction.itemId === effectiveRegistryId) {
            // One click reaches this twice, so a match counts as handled even if already moving.
            controllerRef.current?.runMoveAction(objectId);
            movedByItem = true;
          }
          // ── END MOVE ACTION ITEM PATH ────────────────────────────────────

          const talked =
            !!effectiveRegistryId &&
            runSequenceRef.current("item", objectId, effectiveRegistryId);
          const completed =
            !!effectiveRegistryId && runCompleteActionRef.current(objectId, "item", effectiveRegistryId);

          if (slots && slots.length > 0 && effectiveRegistryId) {
            const filledSlots = getPuzzleSlots();
            const matchingSlot = slots.find((slot: InteractionSlot) => {
              if (slot.acceptsItemId !== effectiveRegistryId) return false;
              return !filledSlots[`${objectId}:${slot.id}`];
            });

            if (matchingSlot) {
              setPuzzleSlot(`${objectId}:${matchingSlot.id}`);
              gameRef.current.removeDynamicInventoryItem(selectedItemId);

              const targetId = matchingSlot.targetSpriteId ?? matchingSlot.revealsSpriteId;
              const mode = matchingSlot.onFill ?? "reveal";
              if (targetId) {
                if (mode === "reveal") {
                  controllerRef.current?.showLayoutSprite(targetId, true);
                } else if (mode === "change" && matchingSlot.changesToSrc) {
                  void controllerRef.current?.changeLayoutSpriteTexture(targetId, matchingSlot.changesToSrc);
                }
              }

              const freshFilled = getPuzzleSlots();
              const allFilled = slots.every((slot: InteractionSlot) => freshFilled[`${objectId}:${slot.id}`]);
              if (allFilled) {
                runCompleteActionRef.current(objectId, "slots");
                const rewardItemId = targetSnap?.interaction?.slotsRewardItemId;
                if (rewardItemId) {
                  const rewardItem = layout.collectibleItemsRef.current.find((r) => r.id === rewardItemId);
                  if (rewardItem) {
                    gameRef.current.addDynamicInventoryItem({
                      id: `slot-reward-${objectId}`,
                      label: rewardItem.label,
                      iconSrc: rewardItem.iconSrc,
                      registryItemId: rewardItem.id,
                      consumeOnUse: rewardItem.consumeOnUse,
                    });
                    if (acquiredItemTimerRef.current) clearTimeout(acquiredItemTimerRef.current);
                    setAcquiredItemRef.current({ label: rewardItem.label, iconSrc: rewardItem.iconSrc });
                    acquiredItemTimerRef.current = setTimeout(() => {
                      setAcquiredItemRef.current(null);
                      acquiredItemTimerRef.current = null;
                    }, 3000);
                  }
                }
              }
              return "";
            }
          }
          // ── END SLOT PUZZLE PATH ─────────────────────────────────────────

          const accepted = targetSnap?.interaction?.acceptedCollectibleItemId;
          if (accepted && accepted === effectiveRegistryId) {
            const onAcceptAction = targetSnap!.interaction!.onAcceptAction ?? "openModal";
            const registryItem = layout.collectibleItemsRef.current.find((r) => r.id === accepted);
            const consumeOnUse = registryItem?.consumeOnUse;
            if (onAcceptAction === "giveCollectible") {
              const giveItemId = targetSnap!.interaction!.onAcceptGivesItemId;
              const giveItem = giveItemId
                ? layout.collectibleItemsRef.current.find((r) => r.id === giveItemId)
                : null;
              if (giveItem) {
                gameRef.current.addDynamicInventoryItem({
                  id: `reward-${selectedItemId}-on-${objectId}`,
                  label: giveItem.label,
                  iconSrc: giveItem.iconSrc,
                  registryItemId: giveItem.id,
                  consumeOnUse: giveItem.consumeOnUse,
                });
                if (acquiredItemTimerRef.current) clearTimeout(acquiredItemTimerRef.current);
                setAcquiredItemRef.current({ label: giveItem.label, iconSrc: giveItem.iconSrc });
                acquiredItemTimerRef.current = setTimeout(() => {
                  setAcquiredItemRef.current(null);
                  acquiredItemTimerRef.current = null;
                }, 3000);
              }
              if (consumeOnUse) gameRef.current.removeDynamicInventoryItem(selectedItemId);
              return "";
            }
            // openModal — let the normal click flow open the target's modal
            if (consumeOnUse) gameRef.current.removeDynamicInventoryItem(selectedItemId);
            return null;
          }
          // ── end new simple path ──

          // Reward items carry their own target info; sprite-based items resolve via source sprite
          const resolveTargetObjectId = (): string | undefined => {
            // 1. Direct target on the dynamic item
            if (dynamicItem.targetObjectId) return dynamicItem.targetObjectId;
            // 2. Registry lookup by registryItemId
            if (dynamicItem.registryItemId) {
              const reg = layout.collectibleItemsRef.current.find((r) => r.id === dynamicItem.registryItemId);
              if (reg?.targetObjectId) return reg.targetObjectId;
            }
            // 3. Source sprite's collectTargetObjectId (legacy path)
            const sourceSpriteId = selectedItemId.startsWith("modal-collect-")
              ? selectedItemId.slice("modal-collect-".length)
              : selectedItemId;
            const snap =
              layout.latestLayoutSpritesRef.current.find((s) => s.id === sourceSpriteId) ??
              controllerRef.current?.getLayoutSpriteSnapshotById(sourceSpriteId);
            return snap?.interaction?.collectTargetObjectId;
          };

          const getSourceInteraction = () => {
            const sourceSpriteId = selectedItemId.startsWith("modal-collect-")
              ? selectedItemId.slice("modal-collect-".length)
              : selectedItemId;
            const snap =
              layout.latestLayoutSpritesRef.current.find((s) => s.id === sourceSpriteId) ??
              controllerRef.current?.getLayoutSpriteSnapshotById(sourceSpriteId);
            return snap?.interaction;
          };

          const targetObjectId = resolveTargetObjectId();
          if (targetObjectId && targetObjectId === objectId) {
            // Resolve action from: dynamic item → registry → source sprite
            const registryItem = dynamicItem.registryItemId
              ? layout.collectibleItemsRef.current.find((r) => r.id === dynamicItem.registryItemId)
              : null;
            const action =
              dynamicItem.targetAction ??
              registryItem?.targetAction ??
              getSourceInteraction()?.collectTargetAction ??
              "openModal";
            if (action === "giveCollectible") {
              // Reward item can come from registry chain or direct fields
              const rewardRegistryId =
                registryItem?.targetCollectibleItemId ??
                getSourceInteraction()?.rewardCollectibleItemId;
              const rewardRegistryItem = rewardRegistryId
                ? layout.collectibleItemsRef.current.find((r) => r.id === rewardRegistryId)
                : null;

              const src =
                rewardRegistryItem?.iconSrc
                  ?? registryItem?.targetCollectibleSrc
                  ?? dynamicItem.targetCollectibleSrc
                  ?? getSourceInteraction()?.collectTargetCollectibleSrc;
              const label =
                rewardRegistryItem?.label
                  ?? registryItem?.targetCollectibleLabel
                  ?? dynamicItem.targetCollectibleLabel
                  ?? getSourceInteraction()?.collectTargetCollectibleLabel
                  ?? "Item";
              if (src) {
                const rewardInteraction = getSourceInteraction();
                gameRef.current.addDynamicInventoryItem({
                  id: `reward-${selectedItemId}-on-${objectId}`,
                  label,
                  iconSrc: src,
                  registryItemId: rewardRegistryId,
                  targetObjectId: rewardRegistryItem?.targetObjectId ?? rewardInteraction?.rewardTargetObjectId,
                  targetAction: rewardRegistryItem?.targetAction ?? rewardInteraction?.rewardTargetAction,
                  targetCollectibleSrc: rewardRegistryItem?.targetCollectibleSrc ?? rewardInteraction?.rewardTargetCollectibleSrc,
                  targetCollectibleLabel: rewardRegistryItem?.targetCollectibleLabel ?? rewardInteraction?.rewardTargetCollectibleLabel,
                  consumeOnUse: rewardRegistryItem?.consumeOnUse ?? rewardInteraction?.rewardConsumeOnUse,
                });
                if (acquiredItemTimerRef.current) clearTimeout(acquiredItemTimerRef.current);
                setAcquiredItemRef.current({ label, iconSrc: src });
                acquiredItemTimerRef.current = setTimeout(() => {
                  setAcquiredItemRef.current(null);
                  acquiredItemTimerRef.current = null;
                }, 3000);
              }
              const consumeOnUse =
                dynamicItem.consumeOnUse ??
                getSourceInteraction()?.collectConsumeOnUse;
              if (consumeOnUse) {
                gameRef.current.removeDynamicInventoryItem(selectedItemId);
              }
              return ""; // handled silently — no bubble, no normal click flow
            }
            // openModal: return null so normal click fires and opens the modal
            return null;
          }
          if (movedByItem || completed || talked) {
            const used = layout.collectibleItemsRef.current.find((r) => r.id === effectiveRegistryId);
            if (used?.consumeOnUse) gameRef.current.removeDynamicInventoryItem(selectedItemId);
            return "";
          }
          // A click-triggered move already ran; the selected item is not an error here.
          if (moveAction?.trigger === "click") return "";
          if (animTriggeredByItem) return "";
          const targetSnapshot =
            layout.latestLayoutSpritesRef.current.find((s) => s.id === objectId);
          const targetLabel = targetSnapshot?.interaction?.infoTitle ?? objectId;
          return `${dynamicItem.label} doesn't work on ${targetLabel}.`;
        }

        const interactable = gameRef.current.getInteractable(objectId);
        const targetLabel =
          interactable?.label ?? INTERACTION_TARGET_LABELS[objectId] ?? objectId;

        if (interactable?.acceptedItemIds?.includes(selectedItemId)) return null;

        const selectedItem = gameRef.current.content.inventoryItems.find(
          (i) => i.id === selectedItemId,
        );
        const playfulMessages = PLAYFUL_ITEM_USE_MESSAGES[selectedItemId];
        if (!selectedItem || !playfulMessages) return null;

        const targetMessages = playfulMessages.targets?.[objectId];
        const fallbackMessages = playfulMessages.default.map(
          (msg) =>
            `${msg} ${selectedItem.label} and ${targetLabel} are not the right combo just yet.`,
        );

        return pickRotatingMessage(
          targetMessages?.length ? targetMessages : fallbackMessages,
          `${selectedItemId}:${objectId}`,
          playfulInteractionRotationRef,
        );
      },
      getDefaultObjectActionId: (objectId) => {
        const actions = gameRef.current.getAvailableInteractableActions(objectId);
        return actions.find((a) => !a.iconKind)?.id ?? null;
      },
    });

    controllerRef.current = controller;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) controller.resize(entry.contentRect.width, entry.contentRect.height);
    });

    const mountScene = async () => {
      await controller.mount(host);
      controller.syncSceneState(gameRef.current.state);
      controller.setRainEnabled(isRainEnabledRef.current);
      controller.setShootingStarsEnabled(isStarsEnabledRef.current);
      controller.setLightingEnabled(isLightingEnabled);
      controller.setLayoutMode(isLayoutModeEnabled);
      host.focus();
      if (isMounted) {
        isBuilt = true;
        setIsReady(true);
        setSceneBuild((n) => n + 1);
        enteredSceneKeyRef.current = sceneKey;
        // Behind a transition the walk starts once the screen has lifted.
        if (transitionRef.current) revealScene();
        else controller.startWalkIn();
      }
    };

    void mountScene();
    resizeObserver.observe(host);

    return () => {
      isMounted = false;
      resizeObserver.disconnect();
      // This effect also rebuilds the same scene after an edit, and the editor switches
      // scenes often, so only a real scene change outside layout mode gets the transition.
      if (isBuilt && sceneKeyRef.current !== builtSceneKey && !isLayoutModeRef.current && !transitionRef.current) {
        const frame = controller.renderFrame();
        if (frame) transitionRef.current = playParticleDissolve(frame);
      }
      controller.destroy();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentScene.id,
    layout.activeBuilderScene?.backgroundSrc,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    JSON.stringify(layout.activeBuilderScene?.backgroundLayers),
    layout.activeBuilderScene?.backgroundBrightness,
    layout.activeBuilderScene?.backgroundContrast,
    layout.activeBuilderScene?.backgroundPlaybackRate,
    layout.activeBuilderSceneId,
    layout.builderSceneRenderVersion,
    layout.sceneOverrideRenderVersion,
  ]);

  useEffect(() => {
    controllerRef.current?.syncSceneState(game.state);
  }, [game.state]);

  useEffect(() => {
    controllerRef.current?.setRainEnabled(isRainEnabled);
  }, [isRainEnabled]);

  useEffect(() => {
    controllerRef.current?.setShootingStarsEnabled(isStarsEnabled);
  }, [isStarsEnabled]);

  useEffect(() => {
    if (currentScene.id === "scene-builder" && layout.activeBuilderScene) {
      setIsRainEnabled(layout.activeBuilderScene.rainEnabled ?? true);
      setIsStarsEnabled(layout.activeBuilderScene.starsEnabled ?? true);
    } else if (currentScene.id !== "scene-builder") {
      setIsRainEnabled(true);
      setIsStarsEnabled(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.activeBuilderSceneId, currentScene.id]);

  // Restore what puzzle slots and dialogues have revealed, on scene mount
  useEffect(() => {
    if (!isReady) return;

    const applySlotVisibility = () => {
      const controller = controllerRef.current;
      if (!controller) return;
      // Don't hide in layout edit mode — user needs to see and select them
      if (controller.isInLayoutMode) return;
      const allSprites = controller.getLayoutSnapshot();
      const filledSlots = getPuzzleSlots();
      const { passed } = loadDialogueProgress();
      for (const snap of allSprites) {
        const dialogue = snap.interaction?.dialogue;
        for (const step of dialogue ? [dialogue, ...(dialogue.then ?? [])] : []) {
          if (step.showSpriteId && passed.has(step.dialogueId)) controller.showLayoutSprite(step.showSpriteId);
        }
        const slots = snap.interaction?.slots;
        if (!slots || slots.length === 0) continue;
        for (const slot of slots) {
          const targetId = slot.targetSpriteId ?? slot.revealsSpriteId;
          if (!targetId) continue;
          const mode = slot.onFill ?? "reveal";
          if (mode !== "reveal") continue;
          const isFilled = !!filledSlots[`${snap.id}:${slot.id}`];
          if (isFilled) {
            controller.showLayoutSprite(targetId);
          } else {
            controller.hideLayoutSprite(targetId);
          }
        }
      }
    };

    // Run immediately and again after Pixi's first render tick
    applySlotVisibility();
    const raf = requestAnimationFrame(applySlotVisibility);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, sceneBuild, isLayoutModeEnabled]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("sound-enabled");
      if (stored === "false") setIsSoundEnabled(false);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("sound-enabled", String(isSoundEnabled)); } catch { /* ignore */ }
  }, [isSoundEnabled]);

  useEffect(() => {
    controllerRef.current?.setLightingEnabled(isLightingEnabled);
  }, [isLightingEnabled]);

  useEffect(() => {
    controllerRef.current?.setLayoutMode(isLayoutModeEnabled);
  }, [isLayoutModeEnabled]);

  useEffect(() => {
    controllerRef.current?.setSelectedLayoutSprite(layout.selectedLayoutSpriteId);
  }, [layout.selectedLayoutSpriteId]);

  // Arrow keys move the selected sprite (Shift = 10px). Listens on window so it
  // still works after clicking a panel button, e.g. "Add Item To Scene".
  useEffect(() => {
    if (!isLayoutModeEnabled || !layout.selectedLayoutSpriteId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const step = e.shiftKey ? 10 : 1;
      let dx = 0, dy = 0;
      if (e.key === "ArrowLeft") dx = -step;
      else if (e.key === "ArrowRight") dx = step;
      else if (e.key === "ArrowUp") dy = -step;
      else if (e.key === "ArrowDown") dy = step;
      else return;
      // Form fields and editors need the arrow keys themselves.
      const target = e.target as HTMLElement;
      if (target.isContentEditable || target.closest("input:not([type=checkbox]), textarea, select, [role=dialog]")) return;
      e.preventDefault();
      e.stopPropagation(); // keep the walking character still while nudging
      controllerRef.current?.nudgeSelectedLayoutSprite(dx, dy);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isLayoutModeEnabled, layout.selectedLayoutSpriteId]);

  // Restore items given by conversations, then keep them saved.
  const dialogueItemsLoadedRef = useRef(false);
  useEffect(() => {
    if (!dialogueItemsLoadedRef.current) {
      dialogueItemsLoadedRef.current = true;
      try {
        const stored = JSON.parse(localStorage.getItem(DIALOGUE_ITEMS_KEY) ?? "[]");
        if (stored.length) {
          stored.forEach(gameRef.current.addDynamicInventoryItem);
          gameRef.current.setSelectedInventoryItem(null);
          return;
        }
      } catch { /* start empty */ }
    }
    try {
      localStorage.setItem(
        DIALOGUE_ITEMS_KEY,
        JSON.stringify((game.state.dynamicInventoryItems ?? []).filter((d) => d.id.startsWith("dialogue-"))),
      );
    } catch { /* private mode */ }
  }, [game.state.dynamicInventoryItems]);

  // Preview a conversation with ?dialogue=<file in public/assets/dialogue>.
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get("dialogue");
    if (!isReady || !name || !/^[\w-]+$/.test(name)) return;
    startDialogue(name);
  }, [isReady]);

  useEffect(() => {
    if (activeDialogue) controllerRef.current?.setWalkInputDirection(0);
  }, [activeDialogue]);

  const finishDialogue = (completed: boolean, giveItems: string[], succeeded: boolean) => {
    const dialogueId = activeDialogue?.id;
    setActiveDialogue(null);
    const step = dialogueStepRef.current;
    if (completed && activeDialogue && step) {
      const progress = loadDialogueProgress();
      progress.finished.add(step.dialogueId);
      if (isPassed(activeDialogue, succeeded)) {
        const owner = layout.latestLayoutSpritesRef.current.find((s) => s.id === dialogueSpriteRef.current)
          ?? controllerRef.current?.getLayoutSpriteSnapshotById(dialogueSpriteRef.current ?? "");
        const usedId = step.itemId ?? (owner?.interaction?.dialogue?.trigger === "item" ? owner.interaction.dialogue.itemId : undefined);
        const used = layout.collectibleItemsRef.current.find((r) => r.id === usedId);
        if (used?.consumeOnUse) {
          for (const d of gameRef.current.state.dynamicInventoryItems ?? []) {
            if (d.registryItemId === used.id) gameRef.current.removeDynamicInventoryItem(d.id);
          }
        }
        progress.passed.add(step.dialogueId);
        if (step.showSpriteId) controllerRef.current?.showLayoutSprite(step.showSpriteId, true);
        runSequenceRef.current("dialogue", null, step.dialogueId);
      }
      saveDialogueProgress(progress);
    }
    if (succeeded && dialogueSpriteRef.current) {
      runCompleteActionRef.current(dialogueSpriteRef.current, "dialogue");
    }
    if (!completed || !dialogueId || !giveItems.length) return;
    const rewards = loadDialogueProgress();
    // A preview (no object) never counts as having been rewarded for good.
    if (rewards.finished.has(`rewarded:${dialogueId}`)) return;
    if (step) {
      rewards.finished.add(`rewarded:${dialogueId}`);
      saveDialogueProgress(rewards);
    }

    for (const wanted of giveItems) {
      const item = layout.collectibleItemsRef.current.find(
        (r) => r.id === wanted || r.label.toLowerCase() === wanted.toLowerCase(),
      );
      if (!item) {
        console.warn(`Dialogue item "${wanted}" is not in the Items Registry.`);
        continue;
      }
      gameRef.current.addDynamicInventoryItem({
        id: `dialogue-${dialogueId}-${item.id}`,
        label: item.label,
        iconSrc: item.iconSrc,
        registryItemId: item.id,
        consumeOnUse: item.consumeOnUse,
      });
      if (acquiredItemTimerRef.current) clearTimeout(acquiredItemTimerRef.current);
      setAcquiredItemRef.current({ label: item.label, iconSrc: item.iconSrc });
      acquiredItemTimerRef.current = setTimeout(() => {
        setAcquiredItemRef.current(null);
        acquiredItemTimerRef.current = null;
      }, 3000);
    }
  };

  useEffect(() => {
    const pressed = new Set<string>();
    const syncDirection = () => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      const left = pressed.has("ArrowLeft");
      const right = pressed.has("ArrowRight");
      ctrl.setWalkInputDirection(left === right ? 0 : left ? -1 : 1);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      pressed.add(e.key);
      syncDirection();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      pressed.delete(e.key);
      syncDirection();
    };
    const onBlur = () => {
      pressed.clear();
      syncDirection();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(
      document.fullscreenElement === shellRef.current ||
      (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement === shellRef.current
    );
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);

    const onOrientationChange = () =>
      setIsPortrait(window.matchMedia("(orientation: portrait)").matches);
    onOrientationChange();
    window.addEventListener("orientationchange", onOrientationChange);
    window.matchMedia("(orientation: portrait)").addEventListener("change", onOrientationChange);

    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
      window.removeEventListener("orientationchange", onOrientationChange);
    };
  }, []);

  useEffect(() => {
    if (hasAppliedDefaultSceneRef.current) return;
    if (!layout.defaultSceneOptionValue) return;
    hasAppliedDefaultSceneRef.current = true;
    handleSceneSelectChange(layout.defaultSceneOptionValue);
  }, [layout.defaultSceneOptionValue]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/layout-info-image");
        if (!res.ok) return;
        const data = (await res.json()) as { images?: string[] };
        if (!cancelled) setLayoutInfoImageOptions(data.images ?? []);
      } catch { /* ignore */ }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!drawerEditor) return;
    drawerEditor.setEditable(isDrawerEditorOpen);
    const currentHtml = drawerEditor.getHTML();
    const nextHtml = selectedLayoutDrawer.bodyHtml ?? "";
    if (currentHtml !== nextHtml) {
      drawerEditor.commands.setContent(nextHtml || "<p></p>");
    }
  }, [drawerEditor, isDrawerEditorOpen, selectedLayoutDrawer.bodyHtml, layout.selectedLayoutSpriteId]);

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const toggleFullscreen = async () => {
    const shell = shellRef.current;
    if (!shell) return;

    const doc = document as Document & {
      webkitFullscreenElement?: Element;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const el = shell as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };

    const isNativeFullscreen =
      doc.fullscreenElement === shell || doc.webkitFullscreenElement === shell;

    const tryLockLandscape = () => {
      try {
        const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        const p = orientation?.lock?.("landscape");
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch { /* not supported */ }
    };
    const tryUnlockOrientation = () => {
      try { (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.(); } catch { /* ignore */ }
    };

    if (isNativeFullscreen) {
      // Exit native fullscreen — fullscreenchange event will set isFullscreen(false)
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      else setIsFullscreen(false);
      tryUnlockOrientation();
    } else if (isFullscreen) {
      // Exit faux fullscreen
      setIsFullscreen(false);
      tryUnlockOrientation();
    } else {
      // Enter fullscreen: try native, fall back to faux
      try {
        if (el.requestFullscreen) { await el.requestFullscreen(); tryLockLandscape(); }
        else if (el.webkitRequestFullscreen) { await el.webkitRequestFullscreen(); tryLockLandscape(); }
        else { setIsFullscreen(true); tryLockLandscape(); }
      } catch {
        setIsFullscreen(true);
        tryLockLandscape();
      }
    }
  };

  const handleSceneSelectChange = (value: string) => {
    if (value.startsWith(BUILDER_SCENE_SELECT_PREFIX)) {
      const id = value.slice(BUILDER_SCENE_SELECT_PREFIX.length);
      layout.setActiveBuilderSceneId(id);
      layout.setSelectedLayoutSpriteId(null);
      game.setScene("scene-builder");
      return;
    }
    game.setScene(value as SceneId);
  };

  const updateSelectedInfoModalStage = (
    stageId: SceneInfoModalStageId,
    patch: Partial<SceneInfoModalConfig[SceneInfoModalStageId]>,
  ) => {
    const currentInfoModal =
      (controllerRef.current?.getSelectedLayoutSpriteSnapshot()?.interaction?.infoModal as
        | SceneInfoModalConfig
        | undefined) ??
      (selectedLayoutInfoModal as SceneInfoModalConfig | undefined) ??
      {};
    const currentStage =
      (currentInfoModal as Record<string, Partial<SceneInfoModalConfig[SceneInfoModalStageId]>>)[stageId] ?? {};
    const nextStage = { ...currentStage, ...patch };
    const nextInfoModal: SceneInfoModalConfig = {
      ...currentInfoModal,
      [stageId]: Object.values(nextStage).some((v) => v !== undefined && v !== "")
        ? nextStage
        : undefined,
    };
    controllerRef.current?.updateSelectedLayoutSpriteInteraction({ infoModal: nextInfoModal });
  };

  const handleInfoImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploadingInfoImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/layout-info-image", { method: "POST", body: formData });
      if (!res.ok) return;
      const data = (await res.json()) as { src?: string };
      if (!data.src) return;
      setLayoutInfoImageOptions((curr) =>
        curr.includes(data.src!) ? curr : [...curr, data.src!].sort(),
      );
      updateSelectedInfoModalStage(selectedInfoEditorStage, { imageSrc: data.src });
    } catch { /* ignore */ } finally {
      setIsUploadingInfoImage(false);
      event.target.value = "";
    }
  };

  const handleCollectibleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploadingCollectibleImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/layout-info-image", { method: "POST", body: formData });
      if (!res.ok) return;
      const data = (await res.json()) as { src?: string };
      if (!data.src) return;
      setLayoutInfoImageOptions((curr) =>
        curr.includes(data.src!) ? curr : [...curr, data.src!].sort(),
      );
      updateSelectedInfoModalStage("final", { collectibleSrc: data.src });
    } catch { /* ignore */ } finally {
      setIsUploadingCollectibleImage(false);
      event.target.value = "";
    }
  };

  const handleCollectIconUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploadingCollectIcon(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/layout-info-image", { method: "POST", body: formData });
      if (!res.ok) return;
      const data = (await res.json()) as { src?: string };
      if (!data.src) return;
      setLayoutInfoImageOptions((curr) =>
        curr.includes(data.src!) ? curr : [...curr, data.src!].sort(),
      );
      controllerRef.current?.updateSelectedLayoutSpriteInteraction({ collectIconSrc: data.src });
    } catch { /* ignore */ } finally {
      setIsUploadingCollectIcon(false);
      event.target.value = "";
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <section ref={shellRef} className={`scene-shell${isFullscreen ? " is-faux-fullscreen" : ""}`} aria-label="Interactive pixel art intro">
      <div className={`scene-workspace${isLayoutModeEnabled ? " is-layout-open" : ""}`}>
        {isLayoutModeEnabled ? (
          <LayoutPanel
            controllerRef={controllerRef}
            isLightingEnabled={isLightingEnabled}
            isRainEnabled={isRainEnabled}
            isStarsEnabled={isStarsEnabled}
            onLightingChange={setIsLightingEnabled}
            onRainChange={(value) => {
              setIsRainEnabled(value);
              if (layout.activeBuilderScene) {
                layout.updateActiveBuilderScene({ rainEnabled: value });
              }
            }}
            rainLayers={rainLayers}
            onRainLayerChange={handleRainLayerChange}
            onStarsChange={(value) => {
              setIsStarsEnabled(value);
              if (layout.activeBuilderScene) {
                layout.updateActiveBuilderScene({ starsEnabled: value });
              }
            }}
            currentSceneId={currentScene.id}
            layoutSaveState={layout.layoutSaveState}
            onCopyJson={() => void layout.handleCopyLayoutJson()}
            onSave={() => void layout.saveCurrentSceneLayout()}
            onReset={() => void layout.resetCurrentSceneLayout()}
            defaultSceneOptionValue={layout.defaultSceneOptionValue}
            onSetDefaultScene={(v) => void layout.saveDefaultScene(v)}
            selectedSceneOptionValue={selectedSceneOptionValue}
            onSceneSelectChange={handleSceneSelectChange}
            selectedLayoutSpriteId={layout.selectedLayoutSpriteId}

            setSelectedLayoutSpriteId={layout.setSelectedLayoutSpriteId}
            visibleLayoutSprites={layout.visibleLayoutSprites}
            selectedLayoutSpriteLive={selectedLayoutSpriteLive}
            selectedLayoutSpriteInteraction={selectedLayoutSpriteInteraction}
            selectedLayoutSpriteLiveInteraction={selectedLayoutSpriteLiveInteraction}
            selectedLayoutSpriteVisuals={selectedLayoutSpriteVisuals}
            selectedLayoutSpriteLight={selectedLayoutSpriteLight}
            selectedLayoutSpriteAlpha={selectedLayoutSpriteAlpha}
            selectedLayoutSpriteParticles={selectedLayoutSpriteParticles}
            selectedLayoutSpriteShadow={selectedLayoutSpriteShadow}
            selectedLayoutSpriteRuntimeType={selectedLayoutSpriteRuntimeType}
            isSmokeSelected={isSmokeSelected}
            isLightSelected={isLightSelected}
            sceneThreeSmokeControls={layout.sceneThreeSmokeControls}
            onSmokeUpdate={layout.updateSmokeControl}
            effectiveRainSplashSegments={effectiveRainSplashSegments}
            selectedRainSplashSegmentIndex={layout.selectedRainSplashSegmentIndex}
            setSelectedRainSplashSegmentIndex={layout.setSelectedRainSplashSegmentIndex}
            activeRainSplashSegment={activeRainSplashSegment}
            activeRainSplashWidthPercent={activeRainSplashWidthPercent}
            activeRainSplashMinWidthPercent={activeRainSplashMinWidthPercent}
            activeRainSplashMaxWidthPercent={activeRainSplashMaxWidthPercent}
            onUpdateRainSplashSegments={layout.updateRainSplashSegments}
            builderScenes={layout.builderScenes}
            activeBuilderScene={layout.activeBuilderScene}
            newBuilderSceneName={layout.newBuilderSceneName}
            setNewBuilderSceneName={layout.setNewBuilderSceneName}
            onSaveBuilderScene={() => void layout.saveActiveBuilderScene()}
            onCreateEmptyBuilderScene={() =>
              layout.createEmptyBuilderScene((sceneId) => game.setScene(sceneId as SceneId))
            }
            onUpdateActiveBuilderScene={layout.updateActiveBuilderScene}
            builderAssetOptions={layout.builderAssetOptions}
            isUploadingBuilderAsset={layout.isUploadingBuilderAsset}
            selectedBuilderItemSrc={layout.selectedBuilderItemSrc}
            setSelectedBuilderItemSrc={layout.setSelectedBuilderItemSrc}
            filteredBuilderItemOptions={layout.filteredBuilderItemOptions}
            builderItemSearchQuery={layout.builderItemSearchQuery}
            setBuilderItemSearchQuery={layout.setBuilderItemSearchQuery}
            selectedBuilderAssetType={layout.selectedBuilderAssetType}
            setSelectedBuilderAssetType={layout.setSelectedBuilderAssetType}
            selectedBuilderAnimatedPreset={layout.selectedBuilderAnimatedPreset}
            setSelectedBuilderAnimatedPreset={layout.setSelectedBuilderAnimatedPreset}
            onBuilderAssetUpload={layout.handleBuilderAssetUpload}
            onAddItemToScene={() => void layout.addBuilderItemToScene()}
            onAddLight={() => void layout.addRuntimeLightToScene()}
            onAddSmoke={() => void layout.addRuntimeSmokeToScene()}
            onAddHotspot={() => void layout.addHotspotToScene()}
            collectibleItems={layout.collectibleItems}
            onOpenInfoEditor={() => setIsInfoEditorOpen(true)}
            onOpenDrawerEditor={() => setIsDrawerEditorOpen(true)}
            onOpenCollectEditor={() => setIsCollectEditorOpen(true)}
            onOpenItemsRegistry={() => setIsItemsRegistryOpen(true)}
            onOpenPortfolioEditor={() => setIsPortfolioEditorOpen(true)}
            onPreviewDialogue={(dialogueId) => startDialogue(dialogueId)}
          />
        ) : null}

        <div
          ref={hostRef}
          className={`scene-canvas-host${isReady ? " is-ready" : ""}`}
          tabIndex={0}
        />

        {currentScene.id === "scene-builder" ? (
          <div
            className="scene-vignette"
            aria-hidden="true"
            style={{ opacity: layout.activeBuilderScene?.vignetteStrength ?? DEFAULT_VIGNETTE_STRENGTH }}
          />
        ) : null}

        {currentScene.id === "scene-builder" && layout.activeBuilderScene?.grainStrength ? (
          <div
            className="scene-grain"
            aria-hidden="true"
            style={{ opacity: layout.activeBuilderScene.grainStrength }}
          />
        ) : null}

        <SceneLoadingScreen isVisible={!isReady} progress={loadProgress} />

        {isFullscreen && isPortrait ? (
          <div className="scene-rotate-overlay font-pixel" aria-live="polite">
            <span className="scene-rotate-overlay__icon">⟳</span>
            <p>Rotate your device</p>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        className="scene-icon-trigger scene-portfolio-trigger"
        onClick={openPortfolio}
        aria-label="Show my work"
        title="My work"
      >
        <Smartphone aria-hidden="true" />
      </button>

      {telescopeSrc ? <TelescopeView src={telescopeSrc} onClose={() => setTelescopeSrc(null)} /> : null}
      {isPortfolioOpen ? <PhonePortfolio
          // Under a roof the phone stays dry, even if rain shows through the windows.
          isRaining={isRainEnabled && !/\b(in|interior)$/i.test(layout.activeBuilderScene?.label.trim() ?? "")}
          onClose={closePortfolio}
        /> : null}
      {isPortfolioEditorOpen ? <PortfolioEditor onClose={() => setIsPortfolioEditorOpen(false)} /> : null}

      <div className="scene-controls">
        <div className="scene-controls__top-row">
          <div className="scene-controls__actions">
            <button
              type="button"
              className="scene-icon-trigger"
              onClick={() => setIsMapOpen(true)}
              aria-label="Open map"
              title="Map"
            >
              <Directions aria-hidden="true" />
            </button>
            <button
              type="button"
              className="scene-icon-trigger"
              onClick={() => setIsSoundEnabled((c) => !c)}
              aria-label={isSoundEnabled ? "Mute sound" : "Unmute sound"}
              title={isSoundEnabled ? "Sound On" : "Sound Off"}
              suppressHydrationWarning
            >
              {isSoundEnabled ? <Volume3 aria-hidden="true" /> : <Volume aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="scene-icon-trigger"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              <Expand aria-hidden="true" />
            </button>
            {auth.user ? (
              <>
                {!isLayoutModeEnabled &&
                layout.activeBuilderScene?.sprites.some((s) => s.runtimeType === "character-idle") ? (
                  <button
                    type="button"
                    className="scene-icon-trigger"
                    onClick={() => controllerRef.current?.toggleLeave()}
                    title="Play / reset the leaving animation"
                    aria-label="Play or reset the leaving animation"
                  >
                    <Play aria-hidden="true" />
                  </button>
                ) : null}
                <button
                  type="button"
                  className={`scene-icon-trigger${isLayoutModeEnabled ? " is-active" : ""}`}
                  onClick={() => setIsLayoutModeEnabled((c) => !c)}
                  aria-label={isLayoutModeEnabled ? "Disable layout mode" : "Enable layout mode"}
                  title={isLayoutModeEnabled ? "Layout On" : "Layout Off"}
                >
                  <Grid3x3 aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="scene-icon-trigger scene-icon-trigger--logout"
                  onClick={() => {
                    setIsLayoutModeEnabled(false);
                    void auth.signOut();
                  }}
                  title="Logout"
                  aria-label="Logout"
                >
                  <Logout aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
        </div>

      </div>

      {/* Avatar drawer */}
      <div
        ref={avatarDrawer.avatarDrawerBackdropRef}
        className={`avatar-drawer-backdrop${avatarDrawer.isAvatarDrawerOpen ? " is-open" : ""}`}
        onClick={() => {
          avatarDrawer.setIsAvatarDrawerOpen(false);
          infoModal.setActiveLayoutInfoModal((curr) => (curr?.interaction.hasDrawer ? null : curr));
        }}
      >
        <div
          ref={avatarDrawer.avatarDrawerPanelRef}
          className={`avatar-drawer${avatarDrawer.isAvatarDrawerOpen ? " is-open" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="Avatar panel"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="avatar-drawer__close"
            aria-label="Close drawer"
            onClick={() => {
              avatarDrawer.setIsAvatarDrawerOpen(false);
              infoModal.setActiveLayoutInfoModal((curr) =>
                curr?.interaction.hasDrawer ? null : curr,
              );
            }}
          >
            Close
          </button>

          {activeLayoutDrawer?.title ? (
            <h2 className="avatar-drawer__title font-pixel">{activeLayoutDrawer.title}</h2>
          ) : null}

          <div className="avatar-drawer__scroll">
            {activeLayoutDrawer?.bodyHtml ? (
              <div
                className="avatar-drawer__body"
                dangerouslySetInnerHTML={{ __html: activeLayoutDrawer.bodyHtml }}
              />
            ) : null}
          </div>
        </div>
      </div>

      <button
        type="button"
        className={`scene-avatar-ui${avatarDrawer.isAvatarDrawerOpen ? " is-active" : ""}${infoModal.activeLayoutInfoModal?.interaction.hasDrawer ? " is-visible" : ""}`}
        onClick={() => avatarDrawer.setIsAvatarDrawerOpen((c) => !c)}
        aria-label={avatarDrawer.isAvatarDrawerOpen ? "Close avatar panel" : "Open avatar panel"}
        title={avatarDrawer.isAvatarDrawerOpen ? "Close panel" : "Open panel"}
      >
        <img className="scene-avatar-ui__image" src="/assets/ui/avatar.png" alt="" />
      </button>

      {game.inventoryItems.length > 0 ? (
        <aside className="inventory-dock" aria-label="Collected items">
          {game.inventoryItems.map((item, index) => {
            const isSelected = game.state.selectedInventoryItemId === item.id;
            return (
              <button
                key={item.id}
                ref={(element) => registerInventoryItemRef(item.id, element)}
                type="button"
                className={`inventory-dock__item${isSelected ? " is-selected" : ""}`}
                aria-label={item.label}
                onClick={() => game.setSelectedInventoryItem(isSelected ? null : item.id)}
                style={{ ["--inventory-order" as string]: index }}
              >
                <img
                  className="inventory-dock__frame"
                  src="/assets/ui/item_container.webp"
                  alt=""
                  aria-hidden="true"
                />
                <img
                  className="inventory-dock__icon"
                  src={item.iconSrc}
                  alt=""
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </aside>
      ) : null}

      <ItemInfoModal isOpen={activeItemInfo !== null} item={activeItemInfo} onClose={game.closeItemInfo} />

      <LayoutInfoModal
        activeLayoutInfoModal={infoModal.activeLayoutInfoModal}
        activeLayoutInfoStage={infoModal.activeLayoutInfoStage}
        activeLayoutInfoStageId={infoModal.activeLayoutInfoStageId}
        activeLayoutInfoUsesWindow={infoModal.activeLayoutInfoUsesWindow}
        activeLayoutInfoPortraitSrc={infoModal.activeLayoutInfoPortraitSrc}
        activeLayoutInfoHasAlternateImage={infoModal.activeLayoutInfoHasAlternateImage}
        activeLayoutInfoHasFinalStage={infoModal.activeLayoutInfoHasFinalStage}
        activeLayoutInfoHasCollectible={infoModal.activeLayoutInfoHasCollectible}
        activeLayoutInfoIsCollected={infoModal.activeLayoutInfoIsCollected}
        activeLayoutInfoModalFlipped={infoModal.activeLayoutInfoModalFlipped}
        activeLayoutInfoInputValue={infoModal.activeLayoutInfoInputValue}
        onClose={infoModal.closeActiveLayoutInfoModal}
        onPreviewClick={() => {
          const open = infoModal.activeLayoutInfoModal;
          if (open && infoModal.activeLayoutInfoHasAlternateImage) {
            const progress = loadDialogueProgress();
            progress.finished.add(`seen:${open.spriteId}`);
            saveDialogueProgress(progress);
          }
          infoModal.handleActiveLayoutInfoPreviewClick();
        }}
        onInputChange={infoModal.setActiveLayoutInfoInputValue}
        onInputSubmit={infoModal.submitActiveLayoutInfoInput}
      />

      <InfoEditor
        isOpen={isInfoEditorOpen}
        interaction={selectedLayoutSpriteInteraction}
        selectedSpriteId={layout.selectedLayoutSpriteId}
        allLayoutSprites={layout.effectiveLayoutSprites}
        getSpriteThumbnail={(id) => controllerRef.current?.getLayoutSpriteThumbnail(id)}
        selectedInfoEditorStage={selectedInfoEditorStage}
        selectedInfoEditorStageConfig={selectedInfoEditorStageConfig}
        layoutInfoImageOptions={layoutInfoImageOptions}
        isUploadingInfoImage={isUploadingInfoImage}
        isUploadingCollectibleImage={isUploadingCollectibleImage}
        onClose={() => setIsInfoEditorOpen(false)}
        onStageChange={setSelectedInfoEditorStage}
        onStageUpdate={updateSelectedInfoModalStage}
        onInteractionUpdate={(patch) => controllerRef.current?.updateSelectedLayoutSpriteInteraction(patch)}
        onImageUpload={handleInfoImageUpload}
        onCollectibleImageUpload={handleCollectibleImageUpload}
      />

      <DrawerEditor
        isOpen={isDrawerEditorOpen}
        interaction={selectedLayoutSpriteInteraction}
        drawerTitle={selectedLayoutDrawer.title ?? ""}
        editor={drawerEditor}
        onClose={() => setIsDrawerEditorOpen(false)}
        onTitleChange={(title) => updateSelectedDrawerConfig({ title: title || undefined })}
      />

      <CollectEditor
        isOpen={isCollectEditorOpen}
        interaction={selectedLayoutSpriteInteraction}
        selectedSpriteId={layout.selectedLayoutSpriteId}
        allLayoutSprites={layout.visibleLayoutSprites}
        layoutInfoImageOptions={layoutInfoImageOptions}
        isUploadingCollectIcon={isUploadingCollectIcon}
        collectibleItems={layout.collectibleItems}
        controllerRef={controllerRef}
        onClose={() => setIsCollectEditorOpen(false)}
        onCollectIconUpload={handleCollectIconUpload}
      />

      <CollectibleItemsModal
        isOpen={isItemsRegistryOpen}
        items={layout.collectibleItems}
        builderScenes={layout.builderScenes}
        layoutInfoImageOptions={layoutInfoImageOptions}
        onSave={layout.saveCollectibleItems}
        onClose={() => setIsItemsRegistryOpen(false)}
      />

      {activeGame ? (
        <GameModal
          isOpen={true}
          gameId={activeGame.gameId}
          onClose={() => setActiveGame(null)}
          onWin={() => {
            completedGameSpritesRef.current.add(activeGame.spriteId);
            runCompleteActionRef.current(activeGame.spriteId, "game");
            const snap =
              layout.latestLayoutSpritesRef.current.find((s) => s.id === activeGame.spriteId) ??
              controllerRef.current?.getLayoutSpriteSnapshotById(activeGame.spriteId);
            const interaction = snap?.interaction;
            const winAction = interaction?.onGameWinAction ?? "giveItem";
            if (winAction === "giveItem") {
              const itemId = interaction?.onGameWinItemId;
              const registryItem = itemId
                ? layout.collectibleItemsRef.current.find((r) => r.id === itemId)
                : null;
              if (registryItem) {
                gameRef.current.addDynamicInventoryItem({
                  id: `game-reward-${activeGame.spriteId}-${Date.now()}`,
                  label: registryItem.label,
                  iconSrc: registryItem.iconSrc,
                  registryItemId: registryItem.id,
                  consumeOnUse: registryItem.consumeOnUse,
                });
                if (acquiredItemTimerRef.current) clearTimeout(acquiredItemTimerRef.current);
                setAcquiredItemRef.current({ label: registryItem.label, iconSrc: registryItem.iconSrc });
                acquiredItemTimerRef.current = setTimeout(() => {
                  setAcquiredItemRef.current(null);
                  acquiredItemTimerRef.current = null;
                }, 3000);
              }
            } else if (winAction === "openModal" && interaction) {
              const preferredStage =
                infoModal.resolvedLayoutInfoModalStagesRef.current[activeGame.spriteId] ?? "normal";
              infoModal.setActiveLayoutInfoModal({ spriteId: activeGame.spriteId, interaction });
              infoModal.setActiveLayoutInfoModalStage(preferredStage);
              infoModal.setActiveLayoutInfoModalFlipped(false);
              infoModal.setActiveLayoutInfoInputValue("");
            }
            setActiveGame(null);
          }}
        />
      ) : null}

      {activeSpotifyUrl ? (
        <SpotifyPlayer url={activeSpotifyUrl} onClose={() => setActiveSpotifyUrl(null)} />
      ) : null}

      {activeYouTubeUrl ? (
        <YouTubePlayer url={activeYouTubeUrl} onClose={() => setActiveYouTubeUrl(null)} />
      ) : null}

      {layout.isSaveOutdated ? (
        <div className="save-outdated font-pixel" role="alert">
          <span>Not saved: the scenes changed in another tab. Reload, then redo your last edit.</span>
          <button type="button" className="layout-panel__action" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      ) : null}

      {activeDialogue ? (
        <DialogueBox key={activeDialogue.id} dialogue={activeDialogue} onClose={finishDialogue} />
      ) : null}

      {activeYesNoSpriteId ? (() => {
        const snap =
          layout.latestLayoutSpritesRef.current.find((s) => s.id === activeYesNoSpriteId) ??
          controllerRef.current?.getLayoutSpriteSnapshotById(activeYesNoSpriteId);
        const ix = snap?.interaction;
        if (!ix?.hasYesNo) return null;
        const yesScene = ix.yesNoYesScene
          ? layout.builderScenes.find((s) => s.id === ix.yesNoYesScene)
          : undefined;
        return (
          <YesNoModal
            question={ix.yesNoQuestion ?? "Want to proceed?"}
            yesAction={ix.yesNoYesAction ?? "contact-form"}
            yesSceneLabel={yesScene?.label}
            noMessage={ix.yesNoNoMessage}
            onYesGoToScene={() => {
              if (ix.yesNoYesScene) {
                layout.setActiveBuilderSceneId(ix.yesNoYesScene);
                layout.setSelectedLayoutSpriteId(null);
                game.setScene("scene-builder");
              }
            }}
            onNo={(message) => {
              controllerRef.current?.showCharacterBubble(message);
            }}
            onClose={() => setActiveYesNoSpriteId(null)}
          />
        );
      })() : null}

      {layout.layoutSaveLabel ? (
        <div
          className={`layout-toast layout-toast--${layout.layoutSaveState} font-pixel`}
          role="status"
          aria-live="polite"
        >
          {layout.layoutSaveLabel}
        </div>
      ) : null}

      <SceneMapOverlay
        isOpen={isMapOpen}
        onClose={() => setIsMapOpen(false)}
        onSelectIsland={(islandId) => {
          if (islandId === "home" && layout.defaultSceneOptionValue) {
            handleSceneSelectChange(layout.defaultSceneOptionValue);
          } else {
            const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
            const normalizedIsland = normalize(islandId);
            const match =
              layout.builderScenes.find((scene) => normalize(scene.label) === normalizedIsland) ??
              layout.builderScenes.find((scene) => normalize(scene.label).includes(normalizedIsland));
            if (match) {
              layout.setActiveBuilderSceneId(match.id);
              layout.setSelectedLayoutSpriteId(null);
              game.setScene("scene-builder");
            }
          }
          setIsMapOpen(false);
        }}
      />

      {cursorLabel ? (
        <div
          className="inventory-cursor-label"
          aria-hidden="true"
          style={{
            left: `${cursorFollow.cursorDisplayPosition.x}px`,
            top: `${cursorFollow.cursorDisplayPosition.y}px`,
          }}
        >
          {cursorLabel}
        </div>
      ) : null}

      {acquiredItem ? (
        <div className="item-acquired-toast font-pixel" key={acquiredItem.label}>
          <img
            className="item-acquired-toast__icon"
            src={acquiredItem.iconSrc}
            alt={acquiredItem.label}
          />
          <div className="item-acquired-toast__text">
            <span className="item-acquired-toast__label">Item acquired</span>
            <span className="item-acquired-toast__name">{acquiredItem.label}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
