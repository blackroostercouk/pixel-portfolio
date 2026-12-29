"use client";

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { getBaseSceneLayoutSprites, loadImageDimensions } from "@/lib/game/layout-utils";
import {
  type BuilderAnimatedPreset,
  type BuilderAssetType,
  BUILDER_ANIMATED_PRESET_OPTIONS as _unused,
} from "@/lib/game/builder-constants";
import type { PixelSceneController } from "@/lib/game/pixel-scene-controller";
import type { SceneThreeSmokeControls, LayoutSpriteSnapshot, SceneSpriteRainSplashSegmentConfig, CollectibleItemDefinition } from "@/lib/game/types";
import type { SceneId } from "@/lib/game/core/game-state";
import { createDefaultRainSplashConfig } from "@/lib/game/layout-utils";
import builderScenesSnapshot from "@/lib/game/builder-scenes.json";

export type BackgroundLayerDef = { src: string };

export type BuilderSceneDefinition = {
  id: string;
  label: string;
  backgroundSrc: string | null;
  backgroundLayers?: BackgroundLayerDef[];
  backgroundBrightness?: number;
  backgroundContrast?: number;
  backgroundPlaybackRate?: number;
  sprites: LayoutSpriteSnapshot[];
  rainEnabled?: boolean;
  starsEnabled?: boolean;
  rainLayers?: import("../effects/rain-config").RainLayerSettings[];
  /** 0–1. Unset means the default soft vignette. */
  vignetteStrength?: number;
  /** 0–1. Film grain over the scene; unset means none. */
  grainStrength?: number;
  rainGroundDepth?: number; // px above the ground line where drops may land
  rainGroundLine?: number; // world y of the nearest landing line
};

export const DEFAULT_VIGNETTE_STRENGTH = 0.35;

export type SceneOverrideDefinition = {
  backgroundSrc?: string | null;
  sprites?: LayoutSpriteSnapshot[];
};

export type LayoutSaveState = "idle" | "saving" | "saved" | "error";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _forTypeCheck = _unused;

export function useSceneLayoutEditor(
  currentSceneId: SceneId | "scene-builder",
  controllerRef: React.RefObject<PixelSceneController | null>,
) {
  // ─── Scene overrides ─────────────────────────────────────────────────
  const [sceneOverrides, setSceneOverrides] = useState<
    Partial<Record<SceneId, SceneOverrideDefinition>>
  >({});
  const sceneOverridesRef = useRef<Partial<Record<SceneId, SceneOverrideDefinition>>>({});
  sceneOverridesRef.current = sceneOverrides;
  const hasLoadedSceneOverridesRef = useRef(false);
  const lastPersistedSceneOverridesJsonRef = useRef("{}");
  const autoPersistSceneOverridesTimeoutRef = useRef<number | null>(null);
  const hasLoadedBuilderScenesRef = useRef(false);
  // Version of the saved scenes this tab is editing; the server refuses saves on an older one.
  const builderScenesVersionRef = useRef<string | undefined>(undefined);
  const builderScenesSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [isSaveOutdated, setIsSaveOutdated] = useState(false);
  const lastPersistedBuilderScenesJsonRef = useRef("[]");
  const autoPersistBuilderScenesTimeoutRef = useRef<number | null>(null);

  // ─── Layout sprites ───────────────────────────────────────────────────
  const [layoutSprites, setLayoutSprites] = useState<LayoutSpriteSnapshot[]>([]);
  const [selectedLayoutSpriteId, setSelectedLayoutSpriteId] = useState<string | null>(null);
  const [sceneThreeSmokeControls, setSceneThreeSmokeControls] =
    useState<SceneThreeSmokeControls | null>(null);
  const latestLayoutSpritesRef = useRef<LayoutSpriteSnapshot[]>([]);
  const [selectedRainSplashSegmentIndex, setSelectedRainSplashSegmentIndex] = useState(0);

  // ─── Save state ───────────────────────────────────────────────────────
  const [layoutSaveState, setLayoutSaveState] = useState<LayoutSaveState>("idle");
  const [layoutSaveLabel, setLayoutSaveLabel] = useState("");
  const [sceneOverrideRenderVersion, setSceneOverrideRenderVersion] = useState(0);

  // ─── Default scene ────────────────────────────────────────────────────
  const [defaultSceneOptionValue, setDefaultSceneOptionValueState] = useState<string | null>(null);

  // ─── Builder scenes ───────────────────────────────────────────────────
  const [builderScenes, setBuilderScenes] = useState<BuilderSceneDefinition[]>([]);
  const [activeBuilderSceneId, setActiveBuilderSceneId] = useState("builder-scene-1");
  const [builderSceneRenderVersion, setBuilderSceneRenderVersion] = useState(0);
  const [newBuilderSceneName, setNewBuilderSceneName] = useState("");

  // ─── Collectible Items Registry ───────────────────────────────────────
  const [collectibleItems, setCollectibleItems] = useState<CollectibleItemDefinition[]>([]);
  const collectibleItemsRef = useRef<CollectibleItemDefinition[]>([]);

  // ─── Builder assets ───────────────────────────────────────────────────
  const [builderAssetOptions, setBuilderAssetOptions] = useState<{
    backgrounds: string[];
    items: string[];
  }>({ backgrounds: [], items: [] });
  const [isUploadingBuilderAsset, setIsUploadingBuilderAsset] = useState(false);
  const [selectedBuilderItemSrc, setSelectedBuilderItemSrc] = useState("");
  const [builderItemSearchQuery, setBuilderItemSearchQuery] = useState("");
  const [selectedBuilderAssetType, setSelectedBuilderAssetType] =
    useState<BuilderAssetType>("prop");
  const [selectedBuilderAnimatedPreset, setSelectedBuilderAnimatedPreset] =
    useState<BuilderAnimatedPreset>("main-character");

  // ─── Derived values ───────────────────────────────────────────────────
  const activeSceneOverride = sceneOverrides[currentSceneId as SceneId];
  const activeBuilderScene =
    builderScenes.find((s) => s.id === activeBuilderSceneId) ?? builderScenes[0];

  const smokeLayoutSprite = sceneThreeSmokeControls
    ? {
        id: "scene3-smoke",
        assetId: "scene3Smoke" as const,
        x: Math.round(sceneThreeSmokeControls.x),
        y: Math.round(sceneThreeSmokeControls.y),
        width: Math.round(96 * sceneThreeSmokeControls.scale),
        height: Math.round(96 * sceneThreeSmokeControls.scale),
        anchorX: 0.5,
        anchorY: 1,
        layer: "effectsLayer" as const,
        zIndex: sceneThreeSmokeControls.zIndex,
      }
    : null;

  const layoutSpritesWithSmoke = smokeLayoutSprite
    ? [...layoutSprites.filter((s) => s.id !== "scene3-smoke"), smokeLayoutSprite]
    : layoutSprites;

  latestLayoutSpritesRef.current = layoutSpritesWithSmoke;

  const effectiveLayoutSprites =
    currentSceneId === "scene-builder"
      ? activeBuilderScene?.sprites ?? []
      : activeSceneOverride?.sprites ?? layoutSprites;

  const visibleLayoutSprites =
    currentSceneId === "scene-builder" ? effectiveLayoutSprites : layoutSpritesWithSmoke;

  const filteredBuilderItemOptions = builderAssetOptions.items.filter((src) => {
    const query = builderItemSearchQuery.trim().toLowerCase();
    return !query || src.toLowerCase().includes(query);
  });

  // ─── Load scene overrides ─────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/scene-overrides", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          overrides?: Partial<Record<SceneId, SceneOverrideDefinition>>;
          defaultSceneOptionValue?: string | null;
        };
        if (data.overrides) {
          lastPersistedSceneOverridesJsonRef.current = JSON.stringify(data.overrides);
          setSceneOverrides(data.overrides);
          setSceneOverrideRenderVersion((v) => v + 1);
        }
        if (data.defaultSceneOptionValue) {
          setDefaultSceneOptionValueState(data.defaultSceneOptionValue);
        }
      } catch {
        // ignore
      } finally {
        hasLoadedSceneOverridesRef.current = true;
      }
    };
    void load();
  }, []);

  // ─── Auto-persist scene overrides ────────────────────────────────────
  useEffect(() => {
    if (!hasLoadedSceneOverridesRef.current) return;

    if (autoPersistSceneOverridesTimeoutRef.current !== null) {
      window.clearTimeout(autoPersistSceneOverridesTimeoutRef.current);
    }

    const nextJson = JSON.stringify(sceneOverrides);
    if (nextJson === lastPersistedSceneOverridesJsonRef.current) return;

    autoPersistSceneOverridesTimeoutRef.current = window.setTimeout(() => {
      setLayoutSaveState("saving");
      setLayoutSaveLabel("Auto-saving...");
      void persistSceneOverrides(sceneOverridesRef.current)
        .then(() => {
          lastPersistedSceneOverridesJsonRef.current = JSON.stringify(sceneOverridesRef.current);
          markLayoutSaveSuccess();
        })
        .catch(() => markLayoutSaveError())
        .finally(() => {
          autoPersistSceneOverridesTimeoutRef.current = null;
        });
    }, 220);

    return () => {
      if (autoPersistSceneOverridesTimeoutRef.current !== null) {
        window.clearTimeout(autoPersistSceneOverridesTimeoutRef.current);
        autoPersistSceneOverridesTimeoutRef.current = null;
      }
    };
  }, [sceneOverrides]);

  // ─── Auto-persist builder scenes ─────────────────────────────────────
  useEffect(() => {
    if (!hasLoadedBuilderScenesRef.current) return;

    if (autoPersistBuilderScenesTimeoutRef.current !== null) {
      window.clearTimeout(autoPersistBuilderScenesTimeoutRef.current);
    }

    const nextJson = JSON.stringify(builderScenes);
    if (nextJson === lastPersistedBuilderScenesJsonRef.current) return;

    // Always backup to localStorage so changes survive a network failure
    try {
      localStorage.setItem("builderScenes_backup", nextJson);
      localStorage.setItem("builderScenes_backup_version", builderScenesVersionRef.current ?? "");
    } catch { /* ignore */ }

    autoPersistBuilderScenesTimeoutRef.current = window.setTimeout(() => {
      setLayoutSaveState("saving");
      void persistBuilderScenes(builderScenes)
        .then(() => {
          lastPersistedBuilderScenesJsonRef.current = JSON.stringify(builderScenes);
          markLayoutSaveSuccess();
        })
        .catch(() => markLayoutSaveError())
        .finally(() => {
          autoPersistBuilderScenesTimeoutRef.current = null;
        });
    }, 220);

    return () => {
      if (autoPersistBuilderScenesTimeoutRef.current !== null) {
        window.clearTimeout(autoPersistBuilderScenesTimeoutRef.current);
        autoPersistBuilderScenesTimeoutRef.current = null;
      }
    };
  }, [builderScenes]);

  // ─── Sync layout sprites when scene changes ───────────────────────────
  useEffect(() => {
    if (currentSceneId === "scene-builder") {
      setLayoutSprites([]);
      return;
    }
    const nextSprites = activeSceneOverride?.sprites ?? getBaseSceneLayoutSprites(currentSceneId as SceneId);
    setLayoutSprites(nextSprites);
    setSelectedLayoutSpriteId((current) =>
      current && nextSprites.some((s) => s.id === current) ? current : null,
    );
  }, [activeSceneOverride, currentSceneId]);

  // ─── Reset rain splash segment when sprite changes ────────────────────
  useEffect(() => {
    setSelectedRainSplashSegmentIndex(0);
  }, [selectedLayoutSpriteId]);

  // ─── Load builder scenes ──────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/builder-scenes");
        if (!res.ok) return;
        const data = (await res.json()) as { scenes?: BuilderSceneDefinition[]; version?: string };
        let scenes = data.scenes ?? [];
        builderScenesVersionRef.current = data.version;

        // Recover sprites: prefer whichever source has more sprites per scene.
        // Priority: localStorage (most recent edits) > JSON snapshot (hardcoded) > Supabase
        const snapshotScenes = builderScenesSnapshot as BuilderSceneDefinition[];

        let localBackup: BuilderSceneDefinition[] = [];
        try {
          const backupJson = localStorage.getItem("builderScenes_backup");
          if (backupJson) {
            // A backup made against older saved scenes is kept aside, never merged back.
            if (localStorage.getItem("builderScenes_backup_version") === data.version) {
              localBackup = JSON.parse(backupJson) as BuilderSceneDefinition[];
            } else {
              localStorage.setItem("builderScenes_outdated", backupJson);
            }
          }
        } catch { /* ignore */ }

        scenes = scenes.map((scene) => {
          const local    = localBackup.find((b) => b.id === scene.id);
          const snapshot = snapshotScenes.find((b) => b.id === scene.id);
          const best = [scene, local, snapshot]
            .filter(Boolean)
            .reduce((a, b) => ((b!.sprites.length > a!.sprites.length) ? b : a));
          return best && best !== scene ? { ...scene, sprites: best.sprites } : scene;
        });

        if (!cancelled && scenes.length > 0) {
          setBuilderScenes(scenes);
          lastPersistedBuilderScenesJsonRef.current = JSON.stringify(scenes);
          setActiveBuilderSceneId((current) =>
            scenes.some((s) => s.id === current) ? current : scenes[0]!.id,
          );
          setBuilderSceneRenderVersion((v) => v + 1);
        }
      } catch { /* ignore */ } finally {
        if (!cancelled) hasLoadedBuilderScenesRef.current = true;
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  // ─── Load collectible items registry ─────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/collectible-items");
        if (!res.ok) return;
        const data = (await res.json()) as { items?: CollectibleItemDefinition[] };
        if (!cancelled) {
          const items = data.items ?? [];
          setCollectibleItems(items);
          collectibleItemsRef.current = items;
        }
      } catch { /* ignore */ }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  // ─── Load builder asset options ───────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/scene-builder-assets");
        if (!res.ok) return;
        const data = (await res.json()) as { backgrounds?: string[]; items?: string[] };
        if (!cancelled) {
          setBuilderAssetOptions({
            backgrounds: data.backgrounds ?? [],
            items: data.items ?? [],
          });
        }
      } catch { /* ignore */ }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  // ─── Helpers ──────────────────────────────────────────────────────────
  const markLayoutSaveSuccess = () => {
    const savedAt = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date());
    setLayoutSaveState("saved");
    setLayoutSaveLabel(`Saved ${savedAt}`);
    window.setTimeout(() => {
      setLayoutSaveLabel("");
      setLayoutSaveState("idle");
    }, 2600);
  };

  const markLayoutSaveError = () => {
    setLayoutSaveState("error");
    setLayoutSaveLabel("Save failed");
  };

  const persistSceneOverrides = async (
    overrides: Partial<Record<SceneId, SceneOverrideDefinition>>,
    newDefaultSceneOptionValue?: string | null,
  ) => {
    const body: { overrides: Partial<Record<SceneId, SceneOverrideDefinition>>; defaultSceneOptionValue?: string | null } = { overrides };
    if (newDefaultSceneOptionValue !== undefined) body.defaultSceneOptionValue = newDefaultSceneOptionValue;
    const res = await fetch("/api/scene-overrides", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Failed to persist scene overrides.");
  };

  const saveDefaultScene = async (optionValue: string) => {
    const prev = defaultSceneOptionValue;
    setDefaultSceneOptionValueState(optionValue);
    setLayoutSaveState("saving");
    setLayoutSaveLabel("Saving default...");
    try {
      await persistSceneOverrides(sceneOverridesRef.current, optionValue);
      markLayoutSaveSuccess();
    } catch {
      setDefaultSceneOptionValueState(prev);
      markLayoutSaveError();
    }
  };

  const persistBuilderScenes = (scenes: BuilderSceneDefinition[]) => {
    // One save at a time, so each one builds on the version the previous one returned.
    const save = builderScenesSaveQueueRef.current.then(async () => {
      const res = await fetch("/api/builder-scenes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenes, baseVersion: builderScenesVersionRef.current }),
      });
      if (res.status === 409) setIsSaveOutdated(true);
      if (!res.ok) throw new Error("Failed to persist builder scenes.");
      const { version } = (await res.json()) as { version?: string };
      builderScenesVersionRef.current = version;
      try { localStorage.setItem("builderScenes_backup_version", version ?? ""); } catch { /* ignore */ }
    });
    builderScenesSaveQueueRef.current = save.catch(() => {});
    return save;
  };

  const saveCollectibleItems = async (items: CollectibleItemDefinition[]) => {
    setCollectibleItems(items);
    collectibleItemsRef.current = items;
    try {
      const res = await fetch("/api/collectible-items", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) throw new Error("Failed to save collectible items.");
    } catch { /* silent */ }
  };

  // ─── Scene override actions ───────────────────────────────────────────
  const saveCurrentSceneLayout = async () => {
    if (currentSceneId === "scene-builder") {
      await saveActiveBuilderScene();
      return;
    }

    setLayoutSaveState("saving");
    setLayoutSaveLabel("Saving...");

    const controllerSnapshot =
      controllerRef.current?.getLayoutSnapshot() ?? latestLayoutSpritesRef.current ?? layoutSprites;
    const selectedLive = controllerRef.current?.getSelectedLayoutSpriteSnapshot();
    const liveSprites = selectedLive
      ? controllerSnapshot.map((s) => (s.id === selectedLive.id ? selectedLive : s))
      : controllerSnapshot;

    const nextOverrides = {
      ...sceneOverridesRef.current,
      [currentSceneId]: {
        ...sceneOverridesRef.current[currentSceneId as SceneId],
        sprites: liveSprites,
      },
    };

    setSceneOverrides(nextOverrides);
    try {
      await persistSceneOverrides(nextOverrides);
      lastPersistedSceneOverridesJsonRef.current = JSON.stringify(nextOverrides);
      markLayoutSaveSuccess();
    } catch {
      markLayoutSaveError();
    }
  };

  const resetCurrentSceneLayout = async () => {
    if (currentSceneId === "scene-builder") return;

    const nextOverrides = { ...sceneOverrides };
    delete nextOverrides[currentSceneId as SceneId];

    setSceneOverrides(nextOverrides);
    setLayoutSprites(getBaseSceneLayoutSprites(currentSceneId as SceneId));
    setSelectedLayoutSpriteId(null);
    setSceneOverrideRenderVersion((v) => v + 1);
    await persistSceneOverrides(nextOverrides);
    lastPersistedSceneOverridesJsonRef.current = JSON.stringify(nextOverrides);
  };

  const handleCopyLayoutJson = async () => {
    const snapshot = controllerRef.current?.getLayoutSnapshot() ?? effectiveLayoutSprites;
    const snapshotWithSmoke = sceneThreeSmokeControls
      ? [
          ...snapshot.filter((s) => s.id !== "scene3-smoke"),
          {
            id: "scene3-smoke",
            assetId: "scene3Smoke" as const,
            x: Math.round(sceneThreeSmokeControls.x),
            y: Math.round(sceneThreeSmokeControls.y),
            width: Math.round(96 * sceneThreeSmokeControls.scale),
            height: Math.round(96 * sceneThreeSmokeControls.scale),
            anchorX: 0.5,
            anchorY: 1,
            layer: "effectsLayer" as const,
            zIndex: sceneThreeSmokeControls.zIndex,
            smokeControls: sceneThreeSmokeControls,
          },
        ]
      : snapshot;

    await navigator.clipboard.writeText(JSON.stringify(snapshotWithSmoke, null, 2));
  };

  // ─── Smoke controls ───────────────────────────────────────────────────
  const updateSmokeControl = <K extends keyof SceneThreeSmokeControls>(
    key: K,
    value: SceneThreeSmokeControls[K],
  ) => {
    controllerRef.current?.updateSceneThreeSmokeControls({
      [key]: value,
    } as Partial<SceneThreeSmokeControls>);
    setSceneThreeSmokeControls((current) =>
      current ? { ...current, [key]: value } : current,
    );
  };

  // ─── Rain splash segments ─────────────────────────────────────────────
  const updateRainSplashSegments = (
    updater: (segments: SceneSpriteRainSplashSegmentConfig[]) => SceneSpriteRainSplashSegmentConfig[],
    currentSegments: SceneSpriteRainSplashSegmentConfig[],
  ) => {
    const base = currentSegments.length > 0 ? currentSegments : [createDefaultRainSplashConfig()];
    const next = updater([...base]);
    controllerRef.current?.setSelectedLayoutSpriteRainSplashSegments(next);
  };

  // ─── Builder scene actions ────────────────────────────────────────────
  const updateActiveBuilderScene = (patch: Partial<BuilderSceneDefinition>) => {
    setBuilderScenes((current) =>
      current.map((s) =>
        s.id === activeBuilderSceneId ? { ...s, ...patch } : s,
      ),
    );
  };

  const createEmptyBuilderScene = (onSetScene: (sceneId: string) => void) => {
    const nextLabel = newBuilderSceneName.trim() || `Builder Scene ${builderScenes.length + 1}`;
    const nextId = `builder-scene-${Date.now()}`;
    const nextScenes = [
      ...builderScenes,
      { id: nextId, label: nextLabel, backgroundSrc: null, sprites: [] },
    ];
    setBuilderScenes(nextScenes);
    setActiveBuilderSceneId(nextId);
    setNewBuilderSceneName("");
    setBuilderSceneRenderVersion((v) => v + 1);
    void persistBuilderScenes(nextScenes);
    onSetScene("scene-builder");
  };

  const saveActiveBuilderScene = async () => {
    if (!activeBuilderScene) return;

    setLayoutSaveState("saving");
    setLayoutSaveLabel("Saving...");

    const liveSprites =
      controllerRef.current?.getLayoutSnapshot() ?? activeBuilderScene.sprites;
    const nextLabel = newBuilderSceneName.trim();
    const nextScenes = builderScenes.map((s) =>
      s.id === activeBuilderScene.id
        ? { ...s, label: nextLabel || s.label, backgroundSrc: activeBuilderScene.backgroundSrc, sprites: liveSprites }
        : s,
    );
    setBuilderScenes(nextScenes);

    try {
      await persistBuilderScenes(nextScenes);
      markLayoutSaveSuccess();
    } catch {
      markLayoutSaveError();
      return;
    }

    if (nextLabel) setNewBuilderSceneName("");
  };

  // ─── Add items to scene ───────────────────────────────────────────────
  const addBuilderItemToScene = async () => {
    if (!activeBuilderScene) return;

    if (selectedBuilderAssetType === "animated") {
      const nextId = `scene-builder-${selectedBuilderAnimatedPreset}-${Date.now()}`;
      const animatedSprite = buildAnimatedPresetSprite(nextId, selectedBuilderAnimatedPreset);

      if (currentSceneId === "scene-builder") {
        setBuilderScenes((current) =>
          current.map((s) =>
            s.id === activeBuilderScene.id
              ? { ...s, sprites: [...s.sprites, animatedSprite] }
              : s,
          ),
        );
        setBuilderSceneRenderVersion((v) => v + 1);
      } else {
        await addSpriteToCurrentScene(animatedSprite);
      }

      setSelectedLayoutSpriteId(nextId);
      return;
    }

    if (!selectedBuilderItemSrc) return;

    const fileName = selectedBuilderItemSrc.split("/").pop() ?? "item";
    const baseName = fileName.replace(/\.[^.]+$/, "");
    const nextId = `${baseName}-${Date.now()}`;
    const { width: sw, height: sh } = await loadImageDimensions(selectedBuilderItemSrc);
    const maxDim = 240;
    const scale = maxDim / Math.max(sw, sh, 1);
    const nextSprite: LayoutSpriteSnapshot = {
      id: nextId,
      assetId: nextId,
      src: selectedBuilderItemSrc,
      x: 960,
      y: 920,
      width: Math.max(24, Math.round(sw * scale)),
      height: Math.max(24, Math.round(sh * scale)),
      anchorX: 0.5,
      anchorY: 1,
      layer: "environmentLayer",
      zIndex: 0,
    };

    if (currentSceneId === "scene-builder") {
      setBuilderScenes((current) =>
        current.map((s) =>
          s.id === activeBuilderScene.id
            ? { ...s, sprites: [...s.sprites, nextSprite] }
            : s,
        ),
      );
      setBuilderSceneRenderVersion((v) => v + 1);
    } else {
      await addSpriteToCurrentScene(nextSprite);
    }

    setSelectedLayoutSpriteId(nextId);
  };

  const addRuntimeLightToScene = async () => {
    const nextId = `light-${Date.now()}`;
    const nextLight: LayoutSpriteSnapshot = {
      id: nextId,
      assetId: nextId,
      runtimeType: "light",
      x: 960,
      y: 640,
      width: 280,
      height: 280,
      anchorX: 0.5,
      anchorY: 0.5,
      layer: "effectsLayer",
      zIndex: 6,
      alpha: 0.22,
      light: { color: "#e47c3e", intensity: 1, blendMode: "screen" },
    };

    if (currentSceneId === "scene-builder" && activeBuilderScene) {
      setBuilderScenes((current) =>
        current.map((s) =>
          s.id === activeBuilderScene.id
            ? { ...s, sprites: [...s.sprites, nextLight] }
            : s,
        ),
      );
      setBuilderSceneRenderVersion((v) => v + 1);
    } else {
      await addSpriteToCurrentScene(nextLight);
    }

    setSelectedLayoutSpriteId(nextId);
  };

  const addRuntimeSmokeToScene = async () => {
    const nextId = `smoke-${Date.now()}`;
    const nextSmoke: LayoutSpriteSnapshot = {
      id: nextId,
      assetId: nextId,
      runtimeType: "smoke",
      x: 960,
      y: 640,
      width: 40,
      height: 40,
      anchorX: 0.5,
      anchorY: 0.5,
      layer: "effectsLayer",
      zIndex: 12,
      smokeControls: { density: 1.42, drift: 0.74, rise: 1, speed: 1, scale: 1 },
    };

    if (currentSceneId === "scene-builder" && activeBuilderScene) {
      setBuilderScenes((current) =>
        current.map((s) =>
          s.id === activeBuilderScene.id
            ? { ...s, sprites: [...s.sprites, nextSmoke] }
            : s,
        ),
      );
      setBuilderSceneRenderVersion((v) => v + 1);
    } else {
      await addSpriteToCurrentScene(nextSmoke);
    }

    setSelectedLayoutSpriteId(nextId);
  };

  const addHotspotToScene = async () => {
    const nextId = `hotspot-${Date.now()}`;
    const hotspot: LayoutSpriteSnapshot = {
      id: nextId,
      assetId: nextId,
      runtimeType: "hotspot",
      x: 960,
      y: 800,
      width: 150,
      height: 300,
      anchorX: 0.5,
      anchorY: 1,
      layer: "environmentLayer",
      zIndex: 20,
    };

    if (currentSceneId === "scene-builder" && activeBuilderScene) {
      setBuilderScenes((current) =>
        current.map((s) =>
          s.id === activeBuilderScene.id ? { ...s, sprites: [...s.sprites, hotspot] } : s,
        ),
      );
      setBuilderSceneRenderVersion((v) => v + 1);
    } else {
      await addSpriteToCurrentScene(hotspot);
    }

    setSelectedLayoutSpriteId(nextId);
  };

  const addSpriteToCurrentScene = async (sprite: LayoutSpriteSnapshot) => {
    const existingSprites =
      sceneOverridesRef.current[currentSceneId as SceneId]?.sprites ?? effectiveLayoutSprites;
    const nextOverrides = {
      ...sceneOverridesRef.current,
      [currentSceneId]: {
        ...sceneOverridesRef.current[currentSceneId as SceneId],
        sprites: [...existingSprites, sprite],
      },
    };
    setLayoutSaveState("saving");
    setLayoutSaveLabel("Saving...");
    setSceneOverrides(nextOverrides);
    setSceneOverrideRenderVersion((v) => v + 1);
    try {
      await persistSceneOverrides(nextOverrides);
      lastPersistedSceneOverridesJsonRef.current = JSON.stringify(nextOverrides);
      markLayoutSaveSuccess();
    } catch {
      markLayoutSaveError();
    }
  };

  // ─── Builder asset upload ─────────────────────────────────────────────
  const handleBuilderAssetUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    kind: "background" | "item",
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploadingBuilderAsset(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);

      const res = await fetch("/api/scene-builder-assets", { method: "POST", body: formData });
      if (!res.ok) return;

      const data = (await res.json()) as { src?: string; kind?: "background" | "item" };
      if (!data.src || !data.kind) return;

      if (data.kind === "background") {
        setBuilderAssetOptions((current) => ({
          ...current,
          backgrounds: current.backgrounds.includes(data.src!)
            ? current.backgrounds
            : [...current.backgrounds, data.src!].sort(),
        }));
        updateActiveBuilderScene({ backgroundSrc: data.src });
      } else {
        setBuilderAssetOptions((current) => ({
          ...current,
          items: current.items.includes(data.src!)
            ? current.items
            : [...current.items, data.src!].sort(),
        }));
        setSelectedBuilderItemSrc(data.src);
      }
    } catch { /* ignore */ } finally {
      setIsUploadingBuilderAsset(false);
      event.target.value = "";
    }
  };

  // ─── Layout state change callback (called by controller) ─────────────
  const onLayoutStateChange = (
    layoutState: { sprites: LayoutSpriteSnapshot[]; selectedSpriteId: string | null },
  ) => {
    if (currentSceneId === "scene-builder") {
      setBuilderScenes((current) =>
        current.map((s) =>
          s.id === activeBuilderSceneId
            ? { ...s, sprites: layoutState.sprites }
            : s,
        ),
      );
    } else {
      setSceneOverrides((current) => ({
        ...current,
        [currentSceneId]: {
          ...current[currentSceneId as SceneId],
          sprites: layoutState.sprites,
        },
      }));
      setLayoutSprites(layoutState.sprites);
    }

    setSelectedLayoutSpriteId((current) =>
      current === "scene3-smoke" ? current : layoutState.selectedSpriteId,
    );
    setSceneThreeSmokeControls(controllerRef.current?.getSceneThreeSmokeControls() ?? null);
  };

  return {
    // State
    sceneOverrides,
    setSceneOverrides,
    sceneOverridesRef,
    sceneOverrideRenderVersion,
    layoutSprites,
    setLayoutSprites,
    selectedLayoutSpriteId,
    setSelectedLayoutSpriteId,
    latestLayoutSpritesRef,
    sceneThreeSmokeControls,
    setSceneThreeSmokeControls,
    selectedRainSplashSegmentIndex,
    setSelectedRainSplashSegmentIndex,
    layoutSaveState,
    layoutSaveLabel,
    builderScenes,
    isSaveOutdated,
    setBuilderScenes,
    activeBuilderSceneId,
    setActiveBuilderSceneId,
    builderSceneRenderVersion,
    newBuilderSceneName,
    setNewBuilderSceneName,
    builderAssetOptions,
    isUploadingBuilderAsset,
    selectedBuilderItemSrc,
    setSelectedBuilderItemSrc,
    builderItemSearchQuery,
    setBuilderItemSearchQuery,
    selectedBuilderAssetType,
    setSelectedBuilderAssetType,
    selectedBuilderAnimatedPreset,
    setSelectedBuilderAnimatedPreset,

    // Derived
    activeBuilderScene,
    effectiveLayoutSprites,
    visibleLayoutSprites,
    layoutSpritesWithSmoke,
    filteredBuilderItemOptions,

    // Callbacks
    onLayoutStateChange,

    // Default scene
    defaultSceneOptionValue,
    saveDefaultScene,

    // Actions
    saveCurrentSceneLayout,
    resetCurrentSceneLayout,
    handleCopyLayoutJson,
    updateSmokeControl,
    updateRainSplashSegments,
    updateActiveBuilderScene,
    createEmptyBuilderScene,
    saveActiveBuilderScene,
    addBuilderItemToScene,
    addRuntimeLightToScene,
    addRuntimeSmokeToScene,
    addHotspotToScene,
    handleBuilderAssetUpload,
    markLayoutSaveSuccess,
    markLayoutSaveError,

    // Collectible Items Registry
    collectibleItems,
    collectibleItemsRef,
    saveCollectibleItems,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildAnimatedPresetSprite(
  nextId: string,
  preset: BuilderAnimatedPreset,
): LayoutSpriteSnapshot {
  if (preset === "cat") {
    return {
      id: nextId, assetId: "cat", runtimeType: "cat",
      x: 960, y: 1005, width: 99, height: 68,
      anchorX: 0.5, anchorY: 1,
      layer: "actorLayer", zIndex: 2,
    };
  }
  if (preset === "character-idle") {
    return {
      id: nextId, assetId: "character", runtimeType: "character-idle",
      x: 960, y: 1071, width: 215, height: 354,
      anchorX: 0.5, anchorY: 1,
      layer: "actorLayer", zIndex: 2,
    };
  }
  if (preset === "wind-turbine") {
    return {
      id: nextId, assetId: "windTurbine", runtimeType: "wind-turbine",
      x: 960, y: 980, width: 306, height: 249,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "statue") {
    return {
      id: nextId, assetId: "statue", runtimeType: "statue",
      x: 960, y: 1000, width: 260, height: 299,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "working-desk") {
    return {
      id: nextId, assetId: "workingDesk", runtimeType: "working-desk",
      x: 960, y: 1000, width: 300, height: 300,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "vinyl-turning") {
    return {
      id: nextId, assetId: "vinylTurning", runtimeType: "vinyl-turning",
      x: 960, y: 1000, width: 200, height: 141,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "two-character-fight") {
    return {
      id: nextId, assetId: "twoCharacterFight", runtimeType: "two-character-fight",
      x: 960, y: 1071, width: 200, height: 309,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "small-breath-and-bre") {
    return {
      id: nextId, assetId: "smallBreathAndBre", runtimeType: "small-breath-and-bre",
      x: 960, y: 1071, width: 261, height: 204,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "character-slightly-t") {
    return {
      id: nextId, assetId: "characterSlightlyT", runtimeType: "character-slightly-t",
      x: 960, y: 1071, width: 404, height: 174,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "animate-only-subtle") {
    return {
      id: nextId, assetId: "animateOnlySubtle", runtimeType: "animate-only-subtle",
      x: 960, y: 1071, width: 404, height: 174,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "the-hands-emerge-fro") {
    return {
      id: nextId, assetId: "theHandsEmergeFro", runtimeType: "the-hands-emerge-fro",
      x: 960, y: 1071, width: 218, height: 192,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "typing-gently") {
    return {
      id: nextId, assetId: "typingGently", runtimeType: "typing-gently",
      x: 960, y: 1071, width: 506, height: 326,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "main-character-v2") {
    return {
      id: nextId, assetId: "characterV2", runtimeType: "character",
      x: 960, y: 1071, width: 136, height: 354,
      anchorX: 0.5, anchorY: 1,
      layer: "actorLayer", zIndex: 2,
    };
  }
  if (preset === "copper-idle") {
    return {
      id: nextId, assetId: "copper-idle-000", runtimeType: "copper-idle",
      // Sized for the shopkeeper spot behind the counter in the Copper interior.
      x: 960, y: 1000, width: 360, height: 554,
      anchorX: 0.5, anchorY: 0.97,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "moss-idle") {
    return {
      id: nextId, assetId: "moss-idle-000", runtimeType: "moss-idle",
      x: 960, y: 1000, width: 223, height: 347,
      anchorX: 0.5, anchorY: 0.97,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "moss-walk") {
    return {
      id: nextId, assetId: "moss-walk-000", runtimeType: "moss-walk",
      x: 960, y: 1000, width: 265, height: 349,
      anchorX: 0.5, anchorY: 0.95,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "moss-pickup") {
    return {
      id: nextId, assetId: "moss-pickup-000", runtimeType: "moss-pickup",
      x: 960, y: 1000, width: 340, height: 351,
      anchorX: 0.41, anchorY: 0.95,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "moss-lantern-walk") {
    return {
      id: nextId, assetId: "moss-lantern-walk-000", runtimeType: "moss-lantern-walk",
      x: 960, y: 1000, width: 276, height: 349,
      anchorX: 0.49, anchorY: 0.95,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "mechanical-frog-tamer") {
    return {
      id: nextId, assetId: "mechanical-frog-tamer-000", runtimeType: "mechanical-frog-tamer",
      x: 960, y: 1000, width: 181, height: 298,
      anchorX: 0.5, anchorY: 0.945,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "mecha-frog-wave") {
    return {
      id: nextId, assetId: "mecha-frog-wave-000", runtimeType: "mecha-frog-wave",
      x: 960, y: 1000, width: 195, height: 137,
      anchorX: 0.5, anchorY: 0.99,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "mecha-frog-look-up") {
    return {
      id: nextId, assetId: "mecha-frog-look-up-000", runtimeType: "mecha-frog-look-up",
      x: 960, y: 1000, width: 136, height: 183,
      anchorX: 0.5, anchorY: 0.99,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "vesper-idle") {
    return {
      id: nextId, assetId: "vesper-idle-000", runtimeType: "vesper-idle",
      x: 960, y: 1000, width: 224, height: 390,
      anchorX: 0.38, anchorY: 0.975,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "master-cocoon-update") {
    return {
      id: nextId, assetId: "master-cocoon-update-000", runtimeType: "master-cocoon-update",
      x: 960, y: 800, width: 981, height: 731,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 0,
    };
  }
  if (preset === "master-cocoon") {
    return {
      id: nextId, assetId: "master-cocoon-000", runtimeType: "master-cocoon",
      x: 960, y: 800, width: 981, height: 720,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 0,
    };
  }
  if (preset === "master-idle") {
    return {
      id: nextId, assetId: "master-idle-000", runtimeType: "master-idle",
      x: 960, y: 1000, width: 900, height: 640,
      anchorX: 0.5, anchorY: 0.984,
      layer: "environmentLayer", zIndex: 3,
    };
  }
  if (preset === "float-1") {
    return {
      id: nextId, assetId: "float-1-000", runtimeType: "float-1",
      x: 960, y: 800, width: 82, height: 308,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 1,
    };
  }
  if (preset === "float-2") {
    return {
      id: nextId, assetId: "float-2-000", runtimeType: "float-2",
      x: 960, y: 800, width: 106, height: 308,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 1,
    };
  }
  if (preset === "tubes") {
    return {
      id: nextId, assetId: "tubes-000", runtimeType: "tubes",
      x: 960, y: 900, width: 401, height: 800,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 1,
    };
  }
  if (preset === "vesper-update") {
    return {
      id: nextId, assetId: "vesper-update-000", runtimeType: "vesper-update",
      x: 960, y: 1000, width: 233, height: 390,
      anchorX: 0.42, anchorY: 0.988,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "patrik-idle") {
    return {
      id: nextId, assetId: "patrik-idle-000", runtimeType: "patrik-idle",
      x: 960, y: 1000, width: 283, height: 310,
      anchorX: 0.5, anchorY: 0.975,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "varn-idle") {
    return {
      id: nextId, assetId: "varn-idle-000", runtimeType: "varn-idle",
      x: 960, y: 1000, width: 236, height: 380,
      anchorX: 0.5, anchorY: 0.99,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "creation-machine") {
    return {
      id: nextId, assetId: "creation-machine-000", runtimeType: "creation-machine",
      x: 960, y: 1000, width: 316, height: 630,
      anchorX: 0.5, anchorY: 0.997,
      layer: "environmentLayer", zIndex: 3,
    };
  }
  if (preset === "willow-tree") {
    return {
      id: nextId, assetId: "willow-tree-000", runtimeType: "willow-tree",
      x: 960, y: 1000, width: 400, height: 369,
      anchorX: 0.48, anchorY: 0.99,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "raven") {
    return {
      id: nextId, assetId: "raven-000", runtimeType: "raven",
      // Wide enough for the spread wings; the resting bird takes the middle.
      x: 960, y: 1000, width: 222, height: 94,
      anchorX: 0.5, anchorY: 0.913,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "mecha-frog-crouch") {
    return {
      id: nextId, assetId: "mecha-frog-crouch-000", runtimeType: "mecha-frog-crouch",
      x: 960, y: 1000, width: 199, height: 137,
      anchorX: 0.5, anchorY: 0.98,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "frog-idle") {
    return {
      id: nextId, assetId: "frog-idle-000", runtimeType: "frog-idle",
      // Sized so the frog matches the one in the frog-jump preset.
      x: 960, y: 1000, width: 96, height: 75,
      anchorX: 0.5, anchorY: 0.97,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "frog-jump") {
    return {
      id: nextId, assetId: "frog-jump-000", runtimeType: "frog-jump",
      x: 960, y: 1000, width: 160, height: 150,
      // The frames have empty space below the frog; this anchor sits on its feet.
      anchorX: 0.49, anchorY: 0.73,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "webflow-typing") {
    return {
      id: nextId, assetId: "webflowTyping", runtimeType: "webflow-typing",
      x: 960, y: 1071, width: 516, height: 327,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  if (preset === "dont-change-the-ima") {
    return {
      id: nextId, assetId: "dontChangeTheIma", runtimeType: "dont-change-the-ima",
      x: 960, y: 1071, width: 206, height: 295,
      anchorX: 0.5, anchorY: 1,
      layer: "environmentLayer", zIndex: 2,
    };
  }
  return {
    id: nextId, assetId: "scene2Character", runtimeType: "character",
    x: 960, y: 1071, width: 136, height: 354,
    anchorX: 0.5, anchorY: 1,
    layer: "actorLayer", zIndex: 2,
  };
}
