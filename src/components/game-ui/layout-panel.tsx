"use client";

import {
  RUNTIME_SMOKE_DEFAULTS,
  SMOKE_BLEND_MODES,
  SMOKE_SLIDERS,
} from "@/lib/game/effects/smoke-config";
import { Fragment } from "react";
import { RAIN_SLIDER_DEFAULTS, type RainLayerSettings } from "@/lib/game/effects/rain-config";
import { ItemPicker } from "@/components/game-ui/image-picker";
import { DialogueEditor } from "@/components/game-ui/dialogue-editor";
import { CompleteActionEditor } from "@/components/game-ui/complete-action-editor";
import { MoveActionEditor } from "@/components/game-ui/move-action-editor";
import { SequenceEditor } from "@/components/game-ui/sequence-editor";
import { type ReactNode, type ChangeEvent, useState } from "react";

function ClickAnimateFramesEditor({
  frames,
  frameMs,
  onFramesChange,
  onFrameMsChange,
}: {
  frames: string[];
  frameMs: number;
  onFramesChange: (frames: string[]) => void;
  onFrameMsChange: (ms: number) => void;
}) {
  const [manualUrl, setManualUrl] = useState("");
  const [pattern, setPattern] = useState("");
  const [patternCount, setPatternCount] = useState(36);
  const [patternStart, setPatternStart] = useState(0);

  const addManual = () => {
    const url = manualUrl.trim();
    if (!url) return;
    onFramesChange([...frames, url]);
    setManualUrl("");
  };

  const addPattern = () => {
    if (!pattern.trim()) return;
    const generated = Array.from({ length: patternCount }, (_, i) => {
      const n = patternStart + i;
      return pattern.replace("{n}", n.toString().padStart(3, "0"));
    });
    onFramesChange([...frames, ...generated]);
    setPattern("");
  };

  return (
    <div style={{ marginTop: 8 }}>
      <span className="layout-panel__label">Click Animation Frames</span>
      <p className="layout-panel__hint">Tıklanınca sırayla oynatılacak resimler.</p>

      {frames.map((src, i) => (
        <div key={i} className="layout-panel__field" style={{ gap: 4, alignItems: "center" }}>
          <span className="layout-panel__hint" style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {i + 1}. {src.split("/").pop()}
          </span>
          <button
            type="button"
            className="layout-panel__action"
            style={{ padding: "2px 8px", flexShrink: 0 }}
            onClick={() => onFramesChange(frames.filter((_, idx) => idx !== i))}
          >✕</button>
        </div>
      ))}

      <p className="layout-panel__hint" style={{ marginTop: 6 }}>Tek URL ekle:</p>
      <div className="layout-panel__field" style={{ gap: 4 }}>
        <input
          className="layout-panel__input"
          type="text"
          value={manualUrl}
          placeholder="/assets/scene/statue/frame_000.webp"
          onChange={(e) => setManualUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addManual()}
        />
        <button type="button" className="layout-panel__action" style={{ flexShrink: 0 }} onClick={addManual}>+</button>
      </div>

      <p className="layout-panel__hint" style={{ marginTop: 6 }}>Pattern ile toplu ekle:</p>
      <p className="layout-panel__hint">{"{n}"} → 000, 001, 002...</p>
      <input
        className="layout-panel__input"
        type="text"
        value={pattern}
        placeholder="/assets/scene/statue/frame_{n}.webp"
        onChange={(e) => setPattern(e.target.value)}
        style={{ marginBottom: 4 }}
      />
      <div className="layout-panel__field" style={{ gap: 4 }}>
        <label className="layout-panel__field" style={{ flex: 1 }}>
          <span className="layout-panel__label">Start</span>
          <input className="layout-panel__input" type="number" min={0} value={patternStart}
            onChange={(e) => setPatternStart(Number(e.target.value))} />
        </label>
        <label className="layout-panel__field" style={{ flex: 1 }}>
          <span className="layout-panel__label">Count</span>
          <input className="layout-panel__input" type="number" min={1} value={patternCount}
            onChange={(e) => setPatternCount(Number(e.target.value))} />
        </label>
        <button type="button" className="layout-panel__action" style={{ alignSelf: "flex-end", flexShrink: 0 }} onClick={addPattern}>Add</button>
      </div>

      {frames.length > 0 && (
        <>
          <label className="layout-panel__field" style={{ marginTop: 4 }}>
            <span className="layout-panel__label">Frame Duration (ms)</span>
            <input
              className="layout-panel__input"
              type="number"
              min={16}
              max={2000}
              step={10}
              value={frameMs}
              onChange={(e) => onFrameMsChange(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            className="layout-panel__action"
            style={{ marginTop: 4, width: "100%" }}
            onClick={() => onFramesChange([])}
          >Clear All Frames</button>
        </>
      )}
    </div>
  );
}
import { Copy, Save, Reload, Home, ZoomIn, ZoomOut, FlipHorizontal2, ArrowUpWideNarrow, ArrowDownWideNarrow, ArrowUp, ArrowDown, Trash } from "pixelarticons/react";
import { BUILDER_ANIMATED_PRESET_OPTIONS, LIGHT_PARTICLE_PRESETS, BUILDER_SCENE_SELECT_PREFIX } from "@/lib/game/builder-constants";
import { createDefaultRainSplashConfig } from "@/lib/game/layout-utils";
import type { PixelSceneController } from "@/lib/game/pixel-scene-controller";
import type {
  LayoutSpriteSnapshot,
  SceneSpriteInteractionConfig,
  SceneSpriteParticleConfig,
  SceneSpriteLightConfig,
  SceneSpriteProjectionShadowConfig,
  SceneSpriteVisualConfig,
  SceneSpriteRainSplashSegmentConfig,
  SceneThreeSmokeControls,
  SceneSpriteRuntimeSmokeConfig,
} from "@/lib/game/types";
import { DEFAULT_VIGNETTE_STRENGTH } from "@/lib/game/hooks/use-scene-layout-editor";
import type { BuilderSceneDefinition, LayoutSaveState, BackgroundLayerDef } from "@/lib/game/hooks/use-scene-layout-editor";
import type { CollectibleItemDefinition, InteractionSlot } from "@/lib/game/types";
import type { BuilderAssetType, BuilderAnimatedPreset } from "@/lib/game/builder-constants";

// ─── Section accordion ────────────────────────────────────────────────────────

// Keeps what is being typed, so "300" is not forced up to the minimum at "3".
function SizeInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="layout-panel__input"
      type="number"
      min={8}
      max={2000}
      step={4}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const next = Number(e.target.value);
        if (next >= 8) onChange(next);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function LayoutPanelSection({
  title,
  defaultOpen = false,
  aside,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <details className="layout-panel__section" open={defaultOpen}>
      <summary className="layout-panel__section-summary">
        <span className="layout-panel__section-title">{title}</span>
        {aside ? <span className="layout-panel__section-aside">{aside}</span> : null}
      </summary>
      <div className="layout-panel__section-body">{children}</div>
    </details>
  );
}

// ─── Background preview ───────────────────────────────────────────────────────

function BackgroundThumb({ src }: { src: string }) {
  return /\.(mp4|webm)(\?|$)/i.test(src) ? (
    // #t=0.1 makes the browser paint a frame instead of an empty box
    <video className="layout-asset-picker__thumb" src={`${src}#t=0.1`} muted playsInline preload="metadata" />
  ) : (
    <img className="layout-asset-picker__thumb" src={src} alt="" loading="lazy" />
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

const RAIN_SLIDERS = [
  { key: "blur", title: "Blur", min: 0, max: 8, step: 0.5 },
  { key: "alpha", title: "Alpha", min: 0, max: 1, step: 0.02 },
  { key: "speed", title: "Speed", min: 200, max: 2000, step: 20 },
  { key: "length", title: "Length", min: 4, max: 120, step: 2 },
] as const;

type LayoutPanelProps = {
  rainLayers: RainLayerSettings[];
  onRainLayerChange: (layerIndex: number, patch: RainLayerSettings) => void;
  controllerRef: React.RefObject<PixelSceneController | null>;

  // Scene controls
  isLightingEnabled: boolean;
  isRainEnabled: boolean;
  isStarsEnabled: boolean;
  onLightingChange: (v: boolean) => void;
  onRainChange: (v: boolean) => void;
  onStarsChange: (v: boolean) => void;
  currentSceneId: string;

  // Save state
  layoutSaveState: LayoutSaveState;
  onCopyJson: () => void;
  onSave: () => void;
  onReset: () => void;

  // Default scene
  defaultSceneOptionValue: string | null;
  onSetDefaultScene: (optionValue: string) => void;

  // Scene select
  selectedSceneOptionValue: string;
  onSceneSelectChange: (value: string) => void;

  // Selected sprite
  selectedLayoutSpriteId: string | null;
  setSelectedLayoutSpriteId: (id: string | null) => void;
  visibleLayoutSprites: LayoutSpriteSnapshot[];
  selectedLayoutSpriteLive: LayoutSpriteSnapshot | null;
  selectedLayoutSpriteInteraction: SceneSpriteInteractionConfig | null;
  selectedLayoutSpriteLiveInteraction: SceneSpriteInteractionConfig | undefined;
  selectedLayoutSpriteVisuals: SceneSpriteVisualConfig | undefined;
  selectedLayoutSpriteLight: SceneSpriteLightConfig | undefined;
  selectedLayoutSpriteAlpha: number | undefined;
  selectedLayoutSpriteParticles: SceneSpriteParticleConfig | undefined;
  selectedLayoutSpriteShadow: SceneSpriteProjectionShadowConfig | undefined;
  selectedLayoutSpriteRuntimeType: string | undefined;
  isSmokeSelected: boolean;
  isLightSelected: boolean;

  // Smoke
  sceneThreeSmokeControls: SceneThreeSmokeControls | null;
  onSmokeUpdate: <K extends keyof SceneThreeSmokeControls>(key: K, value: SceneThreeSmokeControls[K]) => void;

  // Rain splash
  effectiveRainSplashSegments: SceneSpriteRainSplashSegmentConfig[];
  selectedRainSplashSegmentIndex: number;
  setSelectedRainSplashSegmentIndex: (i: number) => void;
  activeRainSplashSegment: SceneSpriteRainSplashSegmentConfig | undefined;
  activeRainSplashWidthPercent: number;
  activeRainSplashMinWidthPercent: number;
  activeRainSplashMaxWidthPercent: number;
  onUpdateRainSplashSegments: (
    updater: (segs: SceneSpriteRainSplashSegmentConfig[]) => SceneSpriteRainSplashSegmentConfig[],
    current: SceneSpriteRainSplashSegmentConfig[],
  ) => void;

  // Builder scenes
  builderScenes: BuilderSceneDefinition[];
  activeBuilderScene: BuilderSceneDefinition | undefined;
  newBuilderSceneName: string;
  setNewBuilderSceneName: (v: string) => void;
  onSaveBuilderScene: () => void;
  onCreateEmptyBuilderScene: () => void;
  onUpdateActiveBuilderScene: (patch: Partial<BuilderSceneDefinition>) => void;

  // Builder assets
  builderAssetOptions: { backgrounds: string[]; items: string[] };
  isUploadingBuilderAsset: boolean;
  selectedBuilderItemSrc: string;
  setSelectedBuilderItemSrc: (v: string) => void;
  filteredBuilderItemOptions: string[];
  builderItemSearchQuery: string;
  setBuilderItemSearchQuery: (v: string) => void;
  selectedBuilderAssetType: BuilderAssetType;
  setSelectedBuilderAssetType: (v: BuilderAssetType) => void;
  selectedBuilderAnimatedPreset: BuilderAnimatedPreset;
  setSelectedBuilderAnimatedPreset: (v: BuilderAnimatedPreset) => void;
  onBuilderAssetUpload: (event: ChangeEvent<HTMLInputElement>, kind: "background" | "item") => void;
  onAddItemToScene: () => void;
  onAddLight: () => void;
  onAddSmoke: () => void;
  onAddHotspot: () => void;

  collectibleItems: CollectibleItemDefinition[];

  // Editors
  onOpenInfoEditor: () => void;
  onOpenDrawerEditor: () => void;
  onOpenCollectEditor: () => void;
  onOpenItemsRegistry: () => void;
  onOpenPortfolioEditor: () => void;
  onPreviewDialogue: (dialogueId: string) => void;
};

// ─── Component ────────────────────────────────────────────────────────────────

export function LayoutPanel({
  controllerRef,
  isLightingEnabled,
  isRainEnabled,
  isStarsEnabled,
  onLightingChange,
  onRainChange,
  onStarsChange,
  currentSceneId,
  layoutSaveState,
  onCopyJson,
  defaultSceneOptionValue,
  onSetDefaultScene,
  selectedSceneOptionValue,
  onSceneSelectChange,
  onSave,
  onReset,
  selectedLayoutSpriteId,
  setSelectedLayoutSpriteId,
  visibleLayoutSprites,
  selectedLayoutSpriteLive,
  selectedLayoutSpriteInteraction,
  selectedLayoutSpriteLiveInteraction,
  selectedLayoutSpriteVisuals,
  selectedLayoutSpriteLight,
  selectedLayoutSpriteAlpha,
  selectedLayoutSpriteParticles,
  selectedLayoutSpriteShadow,
  isSmokeSelected,
  isLightSelected,
  sceneThreeSmokeControls,
  onSmokeUpdate,
  effectiveRainSplashSegments,
  selectedRainSplashSegmentIndex,
  setSelectedRainSplashSegmentIndex,
  activeRainSplashSegment,
  activeRainSplashWidthPercent,
  activeRainSplashMinWidthPercent,
  activeRainSplashMaxWidthPercent,
  onUpdateRainSplashSegments,
  builderScenes,
  activeBuilderScene,
  newBuilderSceneName,
  setNewBuilderSceneName,
  onSaveBuilderScene,
  onCreateEmptyBuilderScene,
  onUpdateActiveBuilderScene,
  builderAssetOptions,
  isUploadingBuilderAsset,
  selectedBuilderItemSrc,
  setSelectedBuilderItemSrc,
  filteredBuilderItemOptions,
  builderItemSearchQuery,
  setBuilderItemSearchQuery,
  selectedBuilderAssetType,
  setSelectedBuilderAssetType,
  selectedBuilderAnimatedPreset,
  setSelectedBuilderAnimatedPreset,
  onBuilderAssetUpload,
  onAddItemToScene,
  onAddLight,
  onAddSmoke,
  onAddHotspot,
  collectibleItems,
  onOpenInfoEditor,
  onOpenDrawerEditor,
  onOpenCollectEditor,
  onOpenItemsRegistry,
  onOpenPortfolioEditor,
  onPreviewDialogue,
  rainLayers,
  onRainLayerChange,
}: LayoutPanelProps) {
  const isBuilderScene = currentSceneId === "scene-builder";

  // Smoke and click areas draw no image of their own, so image-only controls do nothing on them.
  const isHotspot = selectedLayoutSpriteLive?.runtimeType === "hotspot";
  const isInvisibleSprite = isHotspot || selectedLayoutSpriteLive?.runtimeType === "smoke";
  const [tab, setTab] = useState<"scene" | "add" | "object">("scene");
  // Picking an object (in the scene or the list) brings its settings forward.
  const [seenSpriteId, setSeenSpriteId] = useState(selectedLayoutSpriteId);
  if (seenSpriteId !== selectedLayoutSpriteId) {
    setSeenSpriteId(selectedLayoutSpriteId);
    if (selectedLayoutSpriteId) setTab("object");
  }

  // Ids carry a prefix and a timestamp; the list shows just the readable part.
  const nameCounts = new Map<string, number>();
  const spriteOptions = visibleLayoutSprites.map(({ id }) => {
    const base = id.replace(/^scene-builder-/, "").replace(/-\d{10,}.*$/, "").replace(/[-_]+/g, " ");
    const count = (nameCounts.get(base) ?? 0) + 1;
    nameCounts.set(base, count);
    return { id, name: count > 1 ? `${base} ${count}` : base };
  });

  return (
    <aside className="layout-panel font-pixel" aria-label="Scene layout tools">
      <div className="layout-panel__top">
      <div className="layout-panel__header">
        <p className="layout-panel__eyebrow">Layout Mode</p>
        <div className="layout-panel__actions">
          <button type="button" className="layout-panel__icon-btn" onClick={onCopyJson} title="Copy JSON" aria-label="Copy JSON">
            <Copy aria-hidden="true" />
          </button>
          <button type="button" className="layout-panel__icon-btn" onClick={onSave} title="Save" aria-label="Save">
            <Save aria-hidden="true" />
          </button>
          {!isBuilderScene ? (
            <button type="button" className="layout-panel__icon-btn" onClick={onReset} title="Reset" aria-label="Reset">
              <Reload aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            className={`layout-panel__icon-btn${defaultSceneOptionValue === selectedSceneOptionValue ? " layout-panel__icon-btn--active" : ""}`}
            onClick={() => onSetDefaultScene(selectedSceneOptionValue)}
            title={defaultSceneOptionValue === selectedSceneOptionValue ? "Default scene" : "Set as default scene"}
            aria-label={defaultSceneOptionValue === selectedSceneOptionValue ? "Default scene" : "Set as default scene"}
          >
            <Home aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="layout-panel__scene-select">
        <label className="layout-panel__label" htmlFor="lp-scene-select">Scene</label>
        <select
          id="lp-scene-select"
          className="layout-panel__select"
          value={selectedSceneOptionValue}
          onChange={(e) => onSceneSelectChange(e.target.value)}
        >
          {builderScenes.map((scene) => (
            <option key={scene.id} value={`${BUILDER_SCENE_SELECT_PREFIX}${scene.id}`}>
              {scene.label}
            </option>
          ))}
        </select>
      </div>

        <div className="layout-panel__segmented layout-panel__tabs" role="group" aria-label="Panel section">
          {([["scene", "Scene"], ["add", "Add"], ["object", "Object"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs stay mounted so open sections and half-filled fields survive switching. */}
      <div hidden={tab !== "scene"}>
      {/* Play cutscenes on the spot, without going through the game to reach them. */}
      {visibleLayoutSprites.some((s) => s.interaction?.sequence) ? (
        <LayoutPanelSection title="Test Sequences" defaultOpen>
          {visibleLayoutSprites.map((s) => {
            const sequence = s.interaction?.sequence;
            return sequence ? (
              <button
                key={s.id}
                type="button"
                className="layout-panel__action"
                onClick={() => controllerRef.current?.runSequence(sequence.steps, true)}
              >
                ▶ {s.interaction?.infoTitle ?? s.runtimeType ?? s.id}
              </button>
            ) : null;
          })}
        </LayoutPanelSection>
      ) : null}

      {/* Global toggles */}
      <LayoutPanelSection title="Global" defaultOpen>
        <div className="layout-panel__toggle-row">
          <label className="layout-panel__toggle">
            <input
              type="checkbox"
              checked={isLightingEnabled}
              onChange={(e) => onLightingChange(e.target.checked)}
            />
            <span>Light</span>
          </label>
          <label className="layout-panel__toggle">
            <input
              type="checkbox"
              checked={isRainEnabled}
              onChange={(e) => onRainChange(e.target.checked)}
            />
            <span>Rain</span>
          </label>
          <label className="layout-panel__toggle">
            <input
              type="checkbox"
              checked={isStarsEnabled}
              onChange={(e) => onStarsChange(e.target.checked)}
            />
            <span>Stars</span>
          </label>
        </div>
        {isBuilderScene && activeBuilderScene ? (
          <label className="layout-panel__field">
            <span className="layout-panel__label">
              Vignette {Math.round((activeBuilderScene.vignetteStrength ?? DEFAULT_VIGNETTE_STRENGTH) * 100)}%
            </span>
            <input
              className="layout-panel__input"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round((activeBuilderScene.vignetteStrength ?? DEFAULT_VIGNETTE_STRENGTH) * 100)}
              onChange={(e) => onUpdateActiveBuilderScene({ vignetteStrength: Number(e.target.value) / 100 })}
            />
          </label>
        ) : null}
        {isBuilderScene && activeBuilderScene ? (
          <label className="layout-panel__field">
            <span className="layout-panel__label">
              Grain {activeBuilderScene.grainStrength ? `${Math.round(activeBuilderScene.grainStrength * 100)}%` : "Off"}
            </span>
            <input
              className="layout-panel__input"
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round((activeBuilderScene.grainStrength ?? 0) * 100)}
              onChange={(e) => onUpdateActiveBuilderScene({ grainStrength: Number(e.target.value) / 100 || undefined })}
            />
          </label>
        ) : null}
      </LayoutPanelSection>

      {isRainEnabled ? (
        <LayoutPanelSection title="Rain Depth">
          {(activeBuilderScene?.backgroundLayers?.length ?? 0) > 1 && rainLayers.some((l) => l?.front) ? (
            <p className="layout-panel__hint">A front layer also rains over the walls around windows.</p>
          ) : null}
          {activeBuilderScene ? (
            <label className="layout-panel__field">
              <span className="layout-panel__label">Ground Line {activeBuilderScene.rainGroundLine ?? 955}</span>
              <input
                className="layout-panel__input"
                type="range"
                min={400}
                max={1080}
                step={5}
                value={activeBuilderScene.rainGroundLine ?? 955}
                onChange={(e) => onUpdateActiveBuilderScene({ rainGroundLine: Number(e.target.value) })}
              />
            </label>
          ) : null}
          {activeBuilderScene ? (
            <label className="layout-panel__field">
              <span className="layout-panel__label">Ground Depth {activeBuilderScene.rainGroundDepth ?? 0}px</span>
              <input
                className="layout-panel__input"
                type="range"
                min={0}
                max={400}
                step={10}
                value={activeBuilderScene.rainGroundDepth ?? 0}
                onChange={(e) => onUpdateActiveBuilderScene({ rainGroundDepth: Number(e.target.value) })}
              />
            </label>
          ) : null}
          {(["Far", "Mid", "Near"] as const).map((label, layerIndex) => {
            const values = { ...RAIN_SLIDER_DEFAULTS[layerIndex]!, ...rainLayers[layerIndex] };
            return (
              <div key={label} className="layout-panel__field">
                <span className="layout-panel__label">{label} Layer</span>
                <label className="layout-panel__toggle">
                  <input
                    type="checkbox"
                    checked={rainLayers[layerIndex]?.front ?? false}
                    onChange={(e) => onRainLayerChange(layerIndex, { front: e.target.checked })}
                  />
                  <span>In front of everything</span>
                </label>
                <div className="layout-panel__row">
                  {RAIN_SLIDERS.map(({ key, title, min, max, step }) => (
                    <Fragment key={key}>
                      <label className="layout-panel__inline-label">{title}</label>
                      <input
                        type="range"
                        className="layout-panel__range"
                        min={min}
                        max={max}
                        step={step}
                        value={values[key]}
                        onChange={(e) => onRainLayerChange(layerIndex, { [key]: Number(e.target.value) })}
                      />
                    </Fragment>
                  ))}
                </div>
              </div>
            );
          })}
        </LayoutPanelSection>
      ) : null}

      {/* Builder scene management */}
      {isBuilderScene ? (
        <LayoutPanelSection title="Manage Scene" defaultOpen>
          <label className="layout-panel__field">
            <span className="layout-panel__label">New Scene Name</span>
            <input
              className="layout-panel__input layout-panel__input--text"
              type="text"
              value={newBuilderSceneName}
              onChange={(e) => setNewBuilderSceneName(e.target.value)}
              placeholder="Scene label"
            />
          </label>

          <div className="layout-panel__actions">
            <button type="button" className="layout-panel__action" onClick={onSaveBuilderScene}>
              {layoutSaveState === "saving" ? "Saving..." : "Save Scene"}
            </button>
            <button type="button" className="layout-panel__action" onClick={onCreateEmptyBuilderScene}>
              New Empty
            </button>
            <button type="button" className="layout-panel__action" onClick={onOpenItemsRegistry}>
              Items
            </button>
            <button type="button" className="layout-panel__action" onClick={onOpenPortfolioEditor}>
              My Work
            </button>
          </div>
        </LayoutPanelSection>
      ) : null}

      {/* Background layer picker (builder only) */}
      {isBuilderScene ? (
        <LayoutPanelSection title="Background">
          {/* ── Single backgroundSrc ── */}
          {activeBuilderScene?.backgroundSrc && (
            <div className="layout-panel__field" style={{ gap: 4, alignItems: "center" }}>
              <div style={{ width: 96 }}>
                <BackgroundThumb src={activeBuilderScene.backgroundSrc} />
              </div>
              <span className="layout-panel__label" style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                BG: {activeBuilderScene.backgroundSrc.split("/").pop()}
              </span>
              <button
                type="button"
                className="layout-panel__icon-btn layout-panel__icon-btn--danger"
                onClick={() => onUpdateActiveBuilderScene({ backgroundSrc: null })}
                title="Remove background"
              >✕</button>
            </div>
          )}

          {/* ── Background layers ── */}
          {(activeBuilderScene?.backgroundLayers ?? []).map((layer, i) => {
            const layers = activeBuilderScene?.backgroundLayers ?? [];
            const updateLayer = (patch: Partial<BackgroundLayerDef>) => {
              const next = layers.map((l, idx) => idx === i ? { ...l, ...patch } : l);
              onUpdateActiveBuilderScene({ backgroundLayers: next });
            };
            const removeLayer = () => {
              const next = layers.filter((_, idx) => idx !== i);
              onUpdateActiveBuilderScene({ backgroundLayers: next });
            };
            const moveUp = () => {
              if (i === 0) return;
              const next = [...layers];
              [next[i - 1], next[i]] = [next[i], next[i - 1]];
              onUpdateActiveBuilderScene({ backgroundLayers: next });
            };
            const moveDown = () => {
              if (i === layers.length - 1) return;
              const next = [...layers];
              [next[i], next[i + 1]] = [next[i + 1], next[i]];
              onUpdateActiveBuilderScene({ backgroundLayers: next });
            };
            return (
              <div key={i} className="layout-panel__field" style={{ gap: 4, flexDirection: "column" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <span className="layout-panel__label" style={{ flex: 1 }}>Layer {i + 1}</span>
                  <button type="button" className="layout-panel__icon-btn" onClick={moveUp} disabled={i === 0} title="Move up">↑</button>
                  <button type="button" className="layout-panel__icon-btn" onClick={moveDown} disabled={i === layers.length - 1} title="Move down">↓</button>
                  <button type="button" className="layout-panel__icon-btn layout-panel__icon-btn--danger" onClick={removeLayer} title="Remove layer">✕</button>
                </div>
                <div className="layout-asset-picker__grid">
                  {builderAssetOptions.backgrounds.map((src) => {
                    const label = src.split("/").pop() ?? src;
                    return (
                      <button
                        key={src}
                        type="button"
                        className={`layout-asset-picker__item${layer.src === src ? " is-selected" : ""}`}
                        onClick={() => updateLayer({ src })}
                        title={label}
                        aria-pressed={layer.src === src}
                      >
                        <BackgroundThumb src={src} />
                        <span className="layout-asset-picker__name">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {(activeBuilderScene?.backgroundLayers?.length ?? 0) < 3 && (
            <button
              type="button"
              className="layout-panel__action"
              onClick={() => {
                const current = activeBuilderScene?.backgroundLayers ?? [];
                onUpdateActiveBuilderScene({ backgroundLayers: [...current, { src: "" }] });
              }}
            >
              + Add Layer
            </button>
          )}

          {(() => {
            const bgSrc = activeBuilderScene?.backgroundSrc ?? "";
            const isVideoBg = /\.(mp4|webm)(\?|$)/i.test(bgSrc) ||
              (activeBuilderScene?.backgroundLayers ?? []).some(l => /\.(mp4|webm)(\?|$)/i.test(l.src));
            return isVideoBg ? (
              <label className="layout-panel__field">
                <span className="layout-panel__label">
                  Speed {((activeBuilderScene?.backgroundPlaybackRate ?? 1) * 100).toFixed(0)}%
                </span>
                <input
                  className="layout-panel__input"
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={Math.round((activeBuilderScene?.backgroundPlaybackRate ?? 1) * 100)}
                  onChange={(e) => onUpdateActiveBuilderScene({ backgroundPlaybackRate: Number(e.target.value) / 100 })}
                />
              </label>
            ) : null;
          })()}

          {(activeBuilderScene?.backgroundSrc || (activeBuilderScene?.backgroundLayers?.length ?? 0) > 0) && (
            <>
              <label className="layout-panel__field">
                <span className="layout-panel__label">
                  Brightness {((activeBuilderScene?.backgroundBrightness ?? 0) * 100).toFixed(0)}%
                </span>
                <input
                  className="layout-panel__input"
                  type="range"
                  min={-100}
                  max={100}
                  step={1}
                  value={Math.round((activeBuilderScene?.backgroundBrightness ?? 0) * 100)}
                  onChange={(e) => onUpdateActiveBuilderScene({ backgroundBrightness: Number(e.target.value) / 100 })}
                />
              </label>
              <label className="layout-panel__field">
                <span className="layout-panel__label">
                  Contrast {((activeBuilderScene?.backgroundContrast ?? 0) * 100).toFixed(0)}%
                </span>
                <input
                  className="layout-panel__input"
                  type="range"
                  min={-100}
                  max={100}
                  step={1}
                  value={Math.round((activeBuilderScene?.backgroundContrast ?? 0) * 100)}
                  onChange={(e) => onUpdateActiveBuilderScene({ backgroundContrast: Number(e.target.value) / 100 })}
                />
              </label>
            </>
          )}

          <label className="layout-panel__field">
            <span className="layout-panel__label">Upload Background</span>
            <input
              className="layout-panel__input"
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.mp4,.webm"
              onChange={(e) => onBuilderAssetUpload(e, "background")}
            />
          </label>
        </LayoutPanelSection>
      ) : null}
      </div>

      <div hidden={tab !== "add"}>
        <div className="layout-panel__segmented layout-panel__field" role="group" aria-label="Asset type">
          {([["prop", "Prop"], ["animated", "Animated"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={selectedBuilderAssetType === value}
              onClick={() => setSelectedBuilderAssetType(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="layout-panel__field">
          <span className="layout-panel__label">Choose Item</span>
          {selectedBuilderAssetType === "animated" ? (
            <select
              className="layout-panel__select"
              value={selectedBuilderAnimatedPreset}
              onChange={(e) =>
                setSelectedBuilderAnimatedPreset(e.target.value as BuilderAnimatedPreset)
              }
            >
              {BUILDER_ANIMATED_PRESET_OPTIONS.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.label}</option>
              ))}
            </select>
          ) : (
            <div className="layout-asset-picker">
              <input
                className="layout-panel__input layout-panel__input--text"
                type="search"
                value={builderItemSearchQuery}
                onChange={(e) => setBuilderItemSearchQuery(e.target.value)}
                placeholder="Search assets..."
              />
              <div className="layout-asset-picker__grid">
                {filteredBuilderItemOptions.length > 0 ? (
                  filteredBuilderItemOptions.map((src) => {
                    const label = src.split("/").pop() ?? src;
                    return (
                      <button
                        key={src}
                        type="button"
                        className={`layout-asset-picker__item${selectedBuilderItemSrc === src ? " is-selected" : ""}`}
                        onClick={() => setSelectedBuilderItemSrc(src)}
                        title={label}
                      >
                        <img className="layout-asset-picker__thumb" src={src} alt={label} />
                        <span className="layout-asset-picker__name">{label}</span>
                      </button>
                    );
                  })
                ) : (
                  <div className="layout-asset-picker__empty">No assets match your search.</div>
                )}
              </div>
            </div>
          )}
        </label>

        {selectedBuilderAssetType === "prop" ? (
          <label className="layout-panel__field">
            <span className="layout-panel__label">Upload Item</span>
            <input
              className="layout-panel__input"
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              onChange={(e) => onBuilderAssetUpload(e, "item")}
            />
            {isUploadingBuilderAsset ? (
              <span className="layout-info-editor__hint">Uploading and converting to webp...</span>
            ) : null}
          </label>
        ) : null}

        <button
          type="button"
          className="layout-panel__action layout-panel__action--primary"
          onClick={onAddItemToScene}
          disabled={selectedBuilderAssetType === "animated" ? false : !selectedBuilderItemSrc}
        >
          Add Item To Scene
        </button>

        <span className="layout-panel__label layout-panel__field">Or add</span>
        <div className="layout-panel__actions layout-panel__actions--tight">
          <button type="button" className="layout-panel__action" onClick={onAddLight}>
            Light
          </button>
          <button type="button" className="layout-panel__action" onClick={onAddSmoke}>
            Smoke
          </button>
          <button type="button" className="layout-panel__action" onClick={onAddHotspot}>
            Click Area
          </button>
        </div>
      </div>

      <div hidden={tab !== "object"}>
        <select
          className="layout-panel__select layout-panel__field"
          aria-label="Selected object"
          value={selectedLayoutSpriteId ?? ""}
          onChange={(e) => setSelectedLayoutSpriteId(e.target.value || null)}
        >
          <option value="">Choose an object…</option>
          {spriteOptions.map(({ id, name }) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        {selectedLayoutSpriteLive ? null : (
          <p className="layout-panel__hint">Click an object in the scene, or pick one from the list.</p>
        )}

        {selectedLayoutSpriteLive ? (
          <>
            <div className="layout-panel__stats">
              <span>X {selectedLayoutSpriteLive.x}</span>
              <span>Y {selectedLayoutSpriteLive.y}</span>
              <span>W {selectedLayoutSpriteLive.width}</span>
              <span>H {selectedLayoutSpriteLive.height}</span>
              <span>Z {selectedLayoutSpriteLive.zIndex ?? 0}</span>
            </div>

            {!isSmokeSelected ? (
              <>
                  <div className="layout-panel__icon-row layout-panel__toolbar">
                    {!isInvisibleSprite ? (
                      <>
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Scale down"
                      aria-label="Scale down"
                      onClick={() => controllerRef.current?.scaleSelectedLayoutSprite(0.9)}
                    >
                      <ZoomOut aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Scale up"
                      aria-label="Scale up"
                      onClick={() => controllerRef.current?.scaleSelectedLayoutSprite(1.1)}
                    >
                      <ZoomIn aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Flip horizontal"
                      aria-label="Flip horizontal"
                      onClick={() => controllerRef.current?.flipSelectedLayoutSpriteHorizontally()}
                    >
                      <FlipHorizontal2 aria-hidden="true" />
                    </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Z-index -1"
                      aria-label="Z-index down"
                      onClick={() => controllerRef.current?.offsetSelectedLayoutSpriteZIndex(-1)}
                    >
                      <ArrowDownWideNarrow aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Z-index +1"
                      aria-label="Z-index up"
                      onClick={() => controllerRef.current?.offsetSelectedLayoutSpriteZIndex(1)}
                    >
                      <ArrowUpWideNarrow aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Send to back"
                      aria-label="Send to back"
                      onClick={() => controllerRef.current?.sendSelectedLayoutSpriteToBack()}
                    >
                      <ArrowDown aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="layout-panel__icon-btn"
                      title="Bring to front"
                      aria-label="Bring to front"
                      onClick={() => controllerRef.current?.bringSelectedLayoutSpriteToFront()}
                    >
                      <ArrowUp aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="layout-panel__icon-btn layout-panel__icon-btn--danger"
                      title="Delete"
                      aria-label="Delete"
                      onClick={() => {
                        controllerRef.current?.deleteSelectedLayoutSprite();
                        setSelectedLayoutSpriteId(null);
                      }}
                    >
                      <Trash aria-hidden="true" />
                    </button>
                  </div>

                {isLightSelected ? (
                  <LayoutPanelSection title="Light Settings" defaultOpen>
                    <div className="layout-panel__field-row">
                      {(["width", "height"] as const).map((side) => (
                        <label key={side} className="layout-panel__field">
                          <span className="layout-panel__label">{side === "width" ? "Width" : "Height"}</span>
                          <SizeInput
                            key={selectedLayoutSpriteLive?.id}
                            value={selectedLayoutSpriteLive?.[side] ?? 200}
                            onChange={(next) =>
                              controllerRef.current?.setSizeSelectedLayoutSprite(
                                side === "width" ? next : (selectedLayoutSpriteLive?.width ?? 200),
                                side === "height" ? next : (selectedLayoutSpriteLive?.height ?? 200),
                              )
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">Color</span>
                      <input
                        className="layout-panel__input"
                        type="color"
                        value={selectedLayoutSpriteLight?.color ?? "#e47c3e"}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteLight({ color: e.target.value })
                        }
                      />
                    </label>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">
                        Intensity {((selectedLayoutSpriteLight?.intensity ?? 1) * 100).toFixed(0)}%
                      </span>
                      <input
                        className="layout-panel__input"
                        type="range"
                        min={0}
                        max={200}
                        step={1}
                        value={Math.round((selectedLayoutSpriteLight?.intensity ?? 1) * 100)}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteLight({
                            intensity: Number(e.target.value) / 100,
                          })
                        }
                      />
                    </label>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">
                        Opacity {((selectedLayoutSpriteAlpha ?? 0.22) * 100).toFixed(0)}%
                      </span>
                      <input
                        className="layout-panel__input"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round((selectedLayoutSpriteAlpha ?? 0.22) * 100)}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteAlpha(Number(e.target.value) / 100)
                        }
                      />
                    </label>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">Blend Mode</span>
                      <select
                        className="layout-panel__select"
                        value={selectedLayoutSpriteLight?.blendMode ?? "screen"}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteLight({
                            blendMode: e.target.value as "normal" | "screen" | "add" | "lighten",
                          })
                        }
                      >
                        <option value="screen">Screen</option>
                        <option value="add">Add</option>
                        <option value="lighten">Lighten</option>
                        <option value="normal">Normal</option>
                      </select>
                    </label>

                    <LayoutPanelSection
                      title="Particles"
                      defaultOpen={selectedLayoutSpriteParticles?.enabled ?? false}
                    >
                      <div className="layout-panel__toggle-group">
                        <label className="layout-panel__toggle">
                          <input
                            type="checkbox"
                            checked={selectedLayoutSpriteParticles?.enabled ?? false}
                            onChange={(e) =>
                              controllerRef.current?.updateSelectedLayoutSpriteParticles({
                                enabled: e.target.checked,
                              })
                            }
                          />
                          <span>Enable Particles</span>
                        </label>
                      </div>

                      {selectedLayoutSpriteParticles?.enabled ? (
                        <>
                          <div className="layout-panel__actions">
                            {Object.entries(LIGHT_PARTICLE_PRESETS).map(([id, preset]) => (
                              <button
                                key={id}
                                type="button"
                                className="layout-panel__action"
                                onClick={() =>
                                  controllerRef.current?.updateSelectedLayoutSpriteParticles(preset.config)
                                }
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>

                          {(
                            [
                              ["Particle Color", "color", "color"],
                            ] as const
                          ).map(([label, type, field]) => (
                            <label key={field} className="layout-panel__field">
                              <span className="layout-panel__label">{label}</span>
                              <input
                                className="layout-panel__input"
                                type={type}
                                value={(selectedLayoutSpriteParticles as Record<string, string>)[field] ?? "#f7deb0"}
                                onChange={(e) =>
                                  controllerRef.current?.updateSelectedLayoutSpriteParticles({
                                    [field]: e.target.value,
                                  })
                                }
                              />
                            </label>
                          ))}

                          <label className="layout-panel__field">
                            <span className="layout-panel__label">Particle Blend Mode</span>
                            <select
                              className="layout-panel__select"
                              value={selectedLayoutSpriteParticles?.blendMode ?? "screen"}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteParticles({
                                  blendMode: e.target.value as "normal" | "screen" | "add" | "lighten",
                                })
                              }
                            >
                              <option value="screen">Screen</option>
                              <option value="add">Add</option>
                              <option value="lighten">Lighten</option>
                              <option value="normal">Normal</option>
                            </select>
                          </label>

                          {(
                            [
                              ["Count", "count", 1, 20, 1, 5],
                              ["Size", "size", 1, 14, 1, 4],
                            ] as const
                          ).map(([label, field, min, max, step, def]) => (
                            <label key={field} className="layout-panel__field">
                              <span className="layout-panel__label">
                                {label} {Math.round((selectedLayoutSpriteParticles as Record<string, number>)[field] ?? def)}
                                {field === "size" ? "px" : ""}
                              </span>
                              <input
                                className="layout-panel__input"
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={Math.round((selectedLayoutSpriteParticles as Record<string, number>)[field] ?? def)}
                                onChange={(e) =>
                                  controllerRef.current?.updateSelectedLayoutSpriteParticles({
                                    [field]: Number(e.target.value),
                                  })
                                }
                              />
                            </label>
                          ))}

                          {(
                            [
                              ["Opacity", "opacity", 1, 100, 1, 0.18, 100],
                              ["Speed", "speed", 20, 240, 1, 1, 100],
                              ["Drift", "drift", 20, 240, 1, 1, 100],
                            ] as const
                          ).map(([label, field, min, max, step, def, divisor]) => (
                            <label key={field} className="layout-panel__field">
                              <span className="layout-panel__label">
                                {label} {Math.round((selectedLayoutSpriteParticles as Record<string, number>)[field] ?? def) * (divisor === 100 && def < 1 ? 100 : 1)}%
                              </span>
                              <input
                                className="layout-panel__input"
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={Math.round(((selectedLayoutSpriteParticles as Record<string, number>)[field] ?? def) * divisor)}
                                onChange={(e) =>
                                  controllerRef.current?.updateSelectedLayoutSpriteParticles({
                                    [field]: Number(e.target.value) / divisor,
                                  })
                                }
                              />
                            </label>
                          ))}

                          {(
                            [
                              ["Area Width", "areaWidth", 12, 220, 1, 56, "px"],
                              ["Area Height", "areaHeight", 12, 260, 1, 88, "px"],
                            ] as const
                          ).map(([label, field, min, max, step, def, unit]) => (
                            <label key={field} className="layout-panel__field">
                              <span className="layout-panel__label">
                                {label} {Math.round((selectedLayoutSpriteParticles as Record<string, number>)[field] ?? def)}{unit}
                              </span>
                              <input
                                className="layout-panel__input"
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={Math.round((selectedLayoutSpriteParticles as Record<string, number>)[field] ?? def)}
                                onChange={(e) =>
                                  controllerRef.current?.updateSelectedLayoutSpriteParticles({
                                    [field]: Number(e.target.value),
                                  })
                                }
                              />
                            </label>
                          ))}
                        </>
                      ) : null}
                    </LayoutPanelSection>

                    <div className="layout-panel__actions">
                      <button
                        type="button"
                        className="layout-panel__action"
                        onClick={() => {
                          controllerRef.current?.deleteSelectedLayoutSprite();
                          setSelectedLayoutSpriteId(null);
                        }}
                      >
                        Remove Light
                      </button>
                    </div>
                  </LayoutPanelSection>
                ) : null}


                {/* Runtime Smoke Settings */}
                {selectedLayoutSpriteLive?.runtimeType === "smoke" ? (
                  <LayoutPanelSection title="Smoke Settings" defaultOpen>
                    <SmokeAppearanceFields
                      value={selectedLayoutSpriteLive.smokeControls}
                      onChange={(next) =>
                        controllerRef.current?.updateSelectedLayoutSpriteSmokeControls(next)
                      }
                    />
                  </LayoutPanelSection>
                ) : null}


                {isHotspot ? (
                  <LayoutPanelSection title="Click Area Size" defaultOpen>
                    {(["width", "height"] as const).map((side) => (
                      <label key={side} className="layout-panel__field">
                        <span className="layout-panel__label">
                          {side === "width" ? "Width" : "Height"} {selectedLayoutSpriteLive[side]}
                        </span>
                        <input
                          className="layout-panel__input"
                          type="range"
                          min={20}
                          max={900}
                          step={1}
                          value={selectedLayoutSpriteLive[side]}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            controllerRef.current?.setSizeSelectedLayoutSprite(
                              side === "width" ? next : selectedLayoutSpriteLive.width,
                              side === "height" ? next : selectedLayoutSpriteLive.height,
                            );
                          }}
                        />
                      </label>
                    ))}
                  </LayoutPanelSection>
                ) : null}

                <LayoutPanelSection title="Layer & Visibility">
                  <label className="layout-panel__field">
                    <span className="layout-panel__label">Layer</span>
                    <select
                      className="layout-panel__select"
                      value={selectedLayoutSpriteLive.layer ?? "environmentLayer"}
                      onChange={(e) =>
                        controllerRef.current?.setSelectedLayoutSpriteLayer(
                          e.target.value as "backgroundLayer" | "environmentLayer" | "actorLayer" | "effectsLayer",
                        )
                      }
                    >
                      <option value="environmentLayer">Environment</option>
                      <option value="actorLayer">Actor</option>
                      <option value="effectsLayer">Effects</option>
                      <option value="backgroundLayer">Background</option>
                    </select>
                  </label>
                  <label className="layout-panel__toggle">
                    <input
                      type="checkbox"
                      checked={selectedLayoutSpriteLive.initiallyHidden ?? false}
                      onChange={(e) =>
                        controllerRef.current?.setSelectedLayoutSpriteInitiallyHidden(e.target.checked)
                      }
                    />
                    <span>Initially Hidden (reveal slot)</span>
                  </label>
                </LayoutPanelSection>


                <LayoutPanelSection title="Interaction">
                  <div className="layout-panel__toggle-group">
                    {(["clickable", "hasInfo", "hasDrawer", "collectible"] as const).map((key) => (
                      <label key={key} className="layout-panel__toggle">
                        <input
                          type="checkbox"
                          checked={selectedLayoutSpriteInteraction?.[key] ?? false}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                              [key]: e.target.checked,
                            })
                          }
                        />
                        <span>
                          {key === "clickable" ? "Clickable" : key === "hasInfo" ? "Has Info" : key === "hasDrawer" ? "Has Drawer" : "Collectible"}
                        </span>
                      </label>
                    ))}
                  </div>

                  <label className="layout-panel__field">
                    <span className="layout-panel__label">Bubble Message</span>
                    <textarea
                      className="layout-panel__textarea"
                      rows={4}
                      value={selectedLayoutSpriteLiveInteraction?.bubbleMessage ?? ""}
                      disabled={!selectedLayoutSpriteInteraction?.clickable}
                      onChange={(e) =>
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                          bubbleMessage: e.target.value || undefined,
                        })
                      }
                      placeholder="Custom character bubble text when this object is clicked"
                    />
                  </label>

                  {selectedLayoutSpriteInteraction?.clickable && selectedLayoutSpriteInteraction?.hasInfo ? (
                    <div className="layout-panel__actions">
                      <button type="button" className="layout-panel__action" onClick={onOpenInfoEditor}>
                        Edit Info Modal
                      </button>
                    </div>
                  ) : null}

                  {selectedLayoutSpriteInteraction?.clickable ? (
                    <>
                      <label className="layout-panel__field" style={{ marginTop: 4 }}>
                        <span className="layout-panel__label">Spotify URL</span>
                        <input
                          className="layout-panel__input"
                          type="text"
                          placeholder="https://open.spotify.com/track/…"
                          value={selectedLayoutSpriteInteraction?.spotifyUrl ?? ""}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                              spotifyUrl: e.target.value || undefined,
                            })
                          }
                        />
                      </label>
                      <label className="layout-panel__field">
                        <span className="layout-panel__label">YouTube URL</span>
                        <input
                          className="layout-panel__input"
                          type="text"
                          placeholder="https://youtube.com/watch?v=…"
                          value={selectedLayoutSpriteInteraction?.youtubeUrl ?? ""}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                              youtubeUrl: e.target.value || undefined,
                            })
                          }
                        />
                      </label>
                    </>
                  ) : null}

                  {selectedLayoutSpriteInteraction?.clickable && selectedLayoutSpriteInteraction?.hasDrawer ? (
                    <div className="layout-panel__actions">
                      <button type="button" className="layout-panel__action" onClick={onOpenDrawerEditor}>
                        Edit Drawer
                      </button>
                    </div>
                  ) : null}

                  {selectedLayoutSpriteInteraction?.clickable && selectedLayoutSpriteInteraction?.collectible ? (
                    <>
                      <ItemPicker
                        key={`gives-${selectedLayoutSpriteId}`}
                        label="Gives Item"
                        value={selectedLayoutSpriteInteraction?.givesCollectibleItemId}
                        items={collectibleItems}
                        emptyLabel="Select item from registry…"
                        onChange={(id) => controllerRef.current?.updateSelectedLayoutSpriteInteraction({ givesCollectibleItemId: id })}
                      />
                      <div className="layout-panel__actions">
                        <button type="button" className="layout-panel__action" onClick={onOpenCollectEditor}>
                          Edit Collect Item (legacy)
                        </button>
                      </div>
                    </>
                  ) : null}

                  {selectedLayoutSpriteInteraction?.clickable ? (
                    <>
                      <hr style={{ border: "none", borderTop: "1px solid var(--color-border,#333)", margin: "8px 0" }} />
                      <label className="layout-panel__toggle">
                        <input
                          type="checkbox"
                          checked={selectedLayoutSpriteInteraction?.hasGame ?? false}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteInteraction({ hasGame: e.target.checked || undefined })
                          }
                        />
                        <span>Has Game</span>
                      </label>

                      {selectedLayoutSpriteInteraction?.hasGame ? (
                        <>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">Game</span>
                            <select
                              className="layout-panel__input"
                              value={selectedLayoutSpriteInteraction?.gameId ?? "sliding-puzzle"}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ gameId: e.target.value })
                              }
                            >
                              <option value="sliding-puzzle">Sliding Puzzle</option>
                            </select>
                          </label>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">On Win</span>
                            <select
                              className="layout-panel__input"
                              value={selectedLayoutSpriteInteraction?.onGameWinAction ?? "giveItem"}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                  onGameWinAction: e.target.value as "giveItem" | "openModal",
                                })
                              }
                            >
                              <option value="giveItem">Give Item</option>
                              <option value="openModal">Open Modal</option>
                            </select>
                          </label>
                          {(selectedLayoutSpriteInteraction?.onGameWinAction ?? "giveItem") === "giveItem" && collectibleItems.length > 0 ? (
                            <ItemPicker
                              key={`game-win-${selectedLayoutSpriteId}`}
                              label="Give Item"
                              value={selectedLayoutSpriteInteraction?.onGameWinItemId}
                              items={collectibleItems}
                              emptyLabel="Select item…"
                              onChange={(id) => controllerRef.current?.updateSelectedLayoutSpriteInteraction({ onGameWinItemId: id })}
                            />
                          ) : null}
                        </>
                      ) : null}

                      <hr style={{ border: "none", borderTop: "1px solid var(--color-border,#333)", margin: "8px 0" }} />
                      <label className="layout-panel__toggle">
                        <input
                          type="checkbox"
                          checked={selectedLayoutSpriteInteraction?.hasYesNo ?? false}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteInteraction({ hasYesNo: e.target.checked || undefined })
                          }
                        />
                        <span>Has Yes/No</span>
                      </label>

                      {selectedLayoutSpriteInteraction?.hasYesNo ? (
                        <>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">Question</span>
                            <textarea
                              className="layout-panel__input"
                              rows={2}
                              value={selectedLayoutSpriteInteraction?.yesNoQuestion ?? ""}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ yesNoQuestion: e.target.value || undefined })
                              }
                              placeholder="e.g. Want to work together?"
                            />
                          </label>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">YES Action</span>
                            <select
                              className="layout-panel__input"
                              value={selectedLayoutSpriteInteraction?.yesNoYesAction ?? "contact-form"}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                  yesNoYesAction: e.target.value as "contact-form" | "go-to-scene",
                                  yesNoYesScene: e.target.value === "contact-form" ? undefined : selectedLayoutSpriteInteraction?.yesNoYesScene,
                                })
                              }
                            >
                              <option value="contact-form">Open Contact Form</option>
                              <option value="go-to-scene">Go to Scene</option>
                            </select>
                          </label>
                          {(selectedLayoutSpriteInteraction?.yesNoYesAction ?? "contact-form") === "go-to-scene" ? (
                            <label className="layout-panel__field">
                              <span className="layout-panel__label">Scene</span>
                              <select
                                className="layout-panel__input"
                                value={selectedLayoutSpriteInteraction?.yesNoYesScene ?? "__none__"}
                                onChange={(e) =>
                                  controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                    yesNoYesScene: e.target.value === "__none__" ? undefined : e.target.value,
                                  })
                                }
                              >
                                <option value="__none__">Select scene…</option>
                                {builderScenes.map((scene) => (
                                  <option key={scene.id} value={scene.id}>{scene.label}</option>
                                ))}
                              </select>
                            </label>
                          ) : null}
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">NO Message</span>
                            <textarea
                              className="layout-panel__input"
                              rows={2}
                              value={selectedLayoutSpriteInteraction?.yesNoNoMessage ?? ""}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ yesNoNoMessage: e.target.value || undefined })
                              }
                              placeholder="e.g. Maybe next time!"
                            />
                          </label>
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {selectedLayoutSpriteInteraction?.clickable && !selectedLayoutSpriteInteraction?.collectible && collectibleItems.length > 0 ? (
                    <>
                      <hr style={{ border: "none", borderTop: "1px solid var(--color-border,#333)", margin: "8px 0" }} />
                      <span className="layout-panel__label">Item Interaction</span>
                      <ItemPicker
                        key={`accepted-${selectedLayoutSpriteId}`}
                        label="Accepted Item"
                        value={selectedLayoutSpriteInteraction?.acceptedCollectibleItemId}
                        items={collectibleItems}
                        emptyLabel="None"
                        onChange={(id) => controllerRef.current?.updateSelectedLayoutSpriteInteraction({ acceptedCollectibleItemId: id })}
                      />

                      {selectedLayoutSpriteInteraction?.acceptedCollectibleItemId ? (
                        <>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">Action</span>
                            <select
                              className="layout-panel__input"
                              value={selectedLayoutSpriteInteraction?.onAcceptAction ?? "openModal"}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                  onAcceptAction: e.target.value as "openModal" | "giveCollectible",
                                })
                              }
                            >
                              <option value="openModal">Open modal</option>
                              <option value="giveCollectible">Give new item</option>
                            </select>
                          </label>

                          {(selectedLayoutSpriteInteraction?.onAcceptAction ?? "openModal") === "giveCollectible" ? (
                            <ItemPicker
                              key={`accept-gives-${selectedLayoutSpriteId}`}
                              label="Give Item"
                              value={selectedLayoutSpriteInteraction?.onAcceptGivesItemId}
                              items={collectibleItems}
                              emptyLabel="Select item…"
                              onChange={(id) => controllerRef.current?.updateSelectedLayoutSpriteInteraction({ onAcceptGivesItemId: id })}
                            />
                          ) : null}
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {selectedLayoutSpriteInteraction?.clickable && !selectedLayoutSpriteInteraction?.collectible ? (
                    <>
                      <hr style={{ border: "none", borderTop: "1px solid var(--color-border,#333)", margin: "8px 0" }} />
                      <span className="layout-panel__label">Multi-Slot Puzzle</span>

                      {(selectedLayoutSpriteInteraction?.slots ?? []).map((slot: InteractionSlot, idx: number) => (
                        <div key={slot.id} style={{ border: "1px solid var(--color-border,#333)", borderRadius: 4, padding: "6px 8px", marginBottom: 6 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                            <span className="layout-panel__label">Slot {idx + 1}</span>
                            <button
                              type="button"
                              className="layout-panel__icon-btn layout-panel__icon-btn--danger"
                              onClick={() => {
                                const next = (selectedLayoutSpriteInteraction?.slots ?? []).filter((_: InteractionSlot, i: number) => i !== idx);
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slots: next });
                              }}
                            >
                              ✕
                            </button>
                          </div>
                          <ItemPicker
                            key={`slot-${selectedLayoutSpriteId}-${slot.id}`}
                            label="Accepts Item"
                            value={slot.acceptsItemId === "__none__" ? undefined : slot.acceptsItemId || undefined}
                            items={collectibleItems}
                            emptyLabel="Select item…"
                            onChange={(id) => {
                                const next = (selectedLayoutSpriteInteraction?.slots ?? []).map((s: InteractionSlot, i: number) =>
                                  i === idx ? { ...s, acceptsItemId: id ?? "__none__" } : s
                                );
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slots: next });
                              }}
                          />
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">On Fill</span>
                            <select
                              className="layout-panel__input"
                              value={slot.onFill ?? "reveal"}
                              onChange={(e) => {
                                const next = (selectedLayoutSpriteInteraction?.slots ?? []).map((s: InteractionSlot, i: number) =>
                                  i === idx ? { ...s, onFill: e.target.value as "reveal" | "change" } : s
                                );
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slots: next });
                              }}
                            >
                              <option value="reveal">Reveal (alpha 0→1)</option>
                              <option value="change">Change texture</option>
                            </select>
                          </label>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">Target Sprite</span>
                            <select
                              className="layout-panel__input"
                              value={slot.targetSpriteId ?? "__none__"}
                              onChange={(e) => {
                                const next = (selectedLayoutSpriteInteraction?.slots ?? []).map((s: InteractionSlot, i: number) =>
                                  i === idx ? { ...s, targetSpriteId: e.target.value === "__none__" ? undefined : e.target.value } : s
                                );
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slots: next });
                              }}
                            >
                              <option value="__none__">Select sprite…</option>
                              {visibleLayoutSprites.map((sp) => (
                                <option key={sp.id} value={sp.id}>{sp.id}</option>
                              ))}
                            </select>
                          </label>
                          {(slot.onFill ?? "reveal") === "change" ? (
                            <label className="layout-panel__field">
                              <span className="layout-panel__label">Changes To (src)</span>
                              <input
                                className="layout-panel__input"
                                type="text"
                                placeholder="/assets/scene/…webp"
                                value={slot.changesToSrc ?? ""}
                                onChange={(e) => {
                                  const next = (selectedLayoutSpriteInteraction?.slots ?? []).map((s: InteractionSlot, i: number) =>
                                    i === idx ? { ...s, changesToSrc: e.target.value || undefined } : s
                                  );
                                  controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slots: next });
                                }}
                              />
                            </label>
                          ) : null}
                        </div>
                      ))}

                      <button
                        type="button"
                        className="layout-panel__action"
                        onClick={() => {
                          const newSlot: InteractionSlot = { id: `slot-${Date.now()}`, acceptsItemId: "" };
                          const next = [...(selectedLayoutSpriteInteraction?.slots ?? []), newSlot];
                          controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slots: next });
                        }}
                      >
                        + Add Slot
                      </button>

                      {(selectedLayoutSpriteInteraction?.slots ?? []).length > 0 && collectibleItems.length > 0 ? (
                        <div style={{ marginTop: 6 }}>
                          <ItemPicker
                            key={`slots-reward-${selectedLayoutSpriteId}`}
                            label="All Slots Reward Item"
                            value={selectedLayoutSpriteInteraction?.slotsRewardItemId}
                            items={collectibleItems}
                            emptyLabel="None"
                            onChange={(id) => controllerRef.current?.updateSelectedLayoutSpriteInteraction({ slotsRewardItemId: id })}
                          />
                        </div>
                      ) : null}
                    </>
                  ) : null}

                </LayoutPanelSection>


                {!isLightSelected && !isInvisibleSprite ? (
                  <LayoutPanelSection title="Visual">
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">
                        Brightness {((selectedLayoutSpriteVisuals?.brightness ?? 0) * 100).toFixed(0)}%
                      </span>
                      <input
                        className="layout-panel__input"
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={Math.round((selectedLayoutSpriteVisuals?.brightness ?? 0) * 100)}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteVisuals({
                            brightness: Number(e.target.value) / 100,
                          })
                        }
                      />
                    </label>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">
                        Contrast {((selectedLayoutSpriteVisuals?.contrast ?? 0) * 100).toFixed(0)}%
                      </span>
                      <input
                        className="layout-panel__input"
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={Math.round((selectedLayoutSpriteVisuals?.contrast ?? 0) * 100)}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteVisuals({
                            contrast: Number(e.target.value) / 100,
                          })
                        }
                      />
                    </label>
                    <label className="layout-panel__toggle">
                      <input
                        type="checkbox"
                        checked={selectedLayoutSpriteVisuals?.waterRipple ?? false}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteVisuals({
                            waterRipple: e.target.checked || undefined,
                          })
                        }
                      />
                      <span>Water Ripple</span>
                    </label>
                    {selectedLayoutSpriteVisuals?.waterRipple ? (
                      <label className="layout-panel__field">
                        <span className="layout-panel__label">
                          Ripple Strength {selectedLayoutSpriteVisuals.waterRippleStrength ?? 4}
                        </span>
                        <input
                          className="layout-panel__input"
                          type="range"
                          min={1}
                          max={30}
                          step={1}
                          value={selectedLayoutSpriteVisuals.waterRippleStrength ?? 4}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteVisuals({
                              waterRippleStrength: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    ) : null}
                                      <label className="layout-panel__field">
                      <span className="layout-panel__label">Blur {selectedLayoutSpriteVisuals?.blur ?? 0}px</span>
                      <input
                        className="layout-panel__input"
                        type="range"
                        min={0}
                        max={20}
                        step={0.5}
                        value={selectedLayoutSpriteVisuals?.blur ?? 0}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteVisuals({
                            blur: Number(e.target.value) || undefined,
                          })
                        }
                      />
                    </label>
                  </LayoutPanelSection>
                ) : null}


                {!isLightSelected && !isInvisibleSprite ? (
                  <LayoutPanelSection
                    title="Shadow"
                    defaultOpen={selectedLayoutSpriteShadow?.enabled ?? false}
                  >
                    <div className="layout-panel__toggle-group">
                      <label className="layout-panel__toggle">
                        <input
                          type="checkbox"
                          checked={selectedLayoutSpriteShadow?.enabled ?? false}
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteShadow({
                              enabled: e.target.checked,
                            })
                          }
                        />
                        <span>Enable Shadow</span>
                      </label>
                    </div>
                    {selectedLayoutSpriteShadow?.enabled ? (
                      <>
                        <div className="layout-panel__toggle-group">
                          <label className="layout-panel__toggle">
                            <input
                              type="checkbox"
                              checked={selectedLayoutSpriteShadow?.flipY ?? false}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteShadow({
                                  flipY: e.target.checked,
                                })
                              }
                            />
                            <span>Mirror Shadow</span>
                          </label>
                        </div>
                        <label className="layout-panel__field">
                          <span className="layout-panel__label">
                            Angle {(selectedLayoutSpriteShadow?.angle ?? 0).toFixed(2)}
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={-200}
                            max={200}
                            step={1}
                            value={Math.round((selectedLayoutSpriteShadow?.angle ?? 0) * 100)}
                            onChange={(e) =>
                              controllerRef.current?.updateSelectedLayoutSpriteShadow({
                                angle: Number(e.target.value) / 100,
                              })
                            }
                          />
                        </label>
                        <label className="layout-panel__field">
                          <span className="layout-panel__label">
                            Length {Math.round((selectedLayoutSpriteShadow?.length ?? 0.3) * 100)}%
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={5}
                            max={150}
                            step={1}
                            value={Math.round((selectedLayoutSpriteShadow?.length ?? 0.3) * 100)}
                            onChange={(e) =>
                              controllerRef.current?.updateSelectedLayoutSpriteShadow({
                                length: Number(e.target.value) / 100,
                              })
                            }
                          />
                        </label>
                        <label className="layout-panel__field">
                          <span className="layout-panel__label">
                            Opacity {Math.round((selectedLayoutSpriteShadow?.alpha ?? 0.35) * 100)}%
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={Math.round((selectedLayoutSpriteShadow?.alpha ?? 0.35) * 100)}
                            onChange={(e) =>
                              controllerRef.current?.updateSelectedLayoutSpriteShadow({
                                alpha: Number(e.target.value) / 100,
                              })
                            }
                          />
                        </label>
                        <label className="layout-panel__field">
                          <span className="layout-panel__label">
                            Offset X {selectedLayoutSpriteShadow?.offsetX ?? 0}
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={-300}
                            max={300}
                            step={1}
                            value={selectedLayoutSpriteShadow?.offsetX ?? 0}
                            onChange={(e) =>
                              controllerRef.current?.updateSelectedLayoutSpriteShadow({
                                offsetX: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                        <label className="layout-panel__field">
                          <span className="layout-panel__label">
                            Offset Y {selectedLayoutSpriteShadow?.offsetY ?? 0}
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={-300}
                            max={300}
                            step={1}
                            value={selectedLayoutSpriteShadow?.offsetY ?? 0}
                            onChange={(e) =>
                              controllerRef.current?.updateSelectedLayoutSpriteShadow({
                                offsetY: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                      </>
                    ) : null}
                  </LayoutPanelSection>
                ) : null}

                {(["statue", "wind-turbine", "working-desk", "vinyl-turning", "two-character-fight", "small-breath-and-bre", "character-slightly-t", "animate-only-subtle", "dont-change-the-ima", "the-hands-emerge-fro", "character-idle"] as const).includes(selectedLayoutSpriteLive?.runtimeType as never) ? (
                  <LayoutPanelSection title="Animation" defaultOpen>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">Animation Control</span>
                      <input
                        type="checkbox"
                        checked={selectedLayoutSpriteLive?.animControlEnabled ?? false}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteAnimControlEnabled(e.target.checked)
                        }
                      />
                    </label>
                    {collectibleItems.length > 0 && (
                      <ItemPicker
                        key={`anim-trigger-${selectedLayoutSpriteId}`}
                        label="Item Trigger"
                        value={selectedLayoutSpriteLive?.interaction?.animTriggerItemId}
                        items={collectibleItems}
                        emptyLabel="— none —"
                        onChange={(id) => controllerRef.current?.updateSelectedLayoutSpriteInteraction({ animTriggerItemId: id })}
                      />
                    )}
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">
                        Speed {(selectedLayoutSpriteLive?.animSpeed ?? 0.3).toFixed(2)}
                      </span>
                      <input
                        className="layout-panel__input"
                        type="range"
                        min={1}
                        max={100}
                        step={1}
                        value={Math.round((selectedLayoutSpriteLive?.animSpeed ?? 0.3) * 100)}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteAnimSpeed(
                            Number(e.target.value) / 100
                          )
                        }
                      />
                    </label>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">Rest Frame (0–35)</span>
                      <input
                        className="layout-panel__input"
                        type="number"
                        min={0}
                        max={35}
                        step={1}
                        value={selectedLayoutSpriteLive?.animStopFrame ?? 0}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteAnimStopFrame(
                            Number(e.target.value)
                          )
                        }
                      />
                    </label>
                    <label className="layout-panel__field">
                      <span className="layout-panel__label">Click Frame (0–35)</span>
                      <input
                        className="layout-panel__input"
                        type="number"
                        min={0}
                        max={35}
                        step={1}
                        value={selectedLayoutSpriteLive?.animClickFrame ?? 35}
                        onChange={(e) =>
                          controllerRef.current?.updateSelectedLayoutSpriteAnimClickFrame(
                            Number(e.target.value)
                          )
                        }
                      />
                    </label>
                  </LayoutPanelSection>
                ) : null}

                {!isLightSelected && selectedLayoutSpriteId ? (
                  <LayoutPanelSection title="Dialogue">
                    <DialogueEditor
                      key={selectedLayoutSpriteId}
                      spriteId={selectedLayoutSpriteId}
                      config={selectedLayoutSpriteInteraction?.dialogue}
                      items={collectibleItems}
                      sprites={visibleLayoutSprites}
                      getSpriteThumbnail={(id) => controllerRef.current?.getLayoutSpriteThumbnail?.(id)}
                      onPreview={onPreviewDialogue}
                      onChange={(dialogue) =>
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({ dialogue })
                      }
                    />
                  </LayoutPanelSection>
                ) : null}

                {!isLightSelected && selectedLayoutSpriteId ? (
                  <LayoutPanelSection title="On Complete">
                    <CompleteActionEditor
                      spriteId={selectedLayoutSpriteId}
                      config={selectedLayoutSpriteInteraction?.onComplete}
                      scenes={builderScenes}
                      sprites={visibleLayoutSprites}
                      items={collectibleItems}
                      getSpriteThumbnail={(id) => controllerRef.current?.getLayoutSpriteThumbnail?.(id)}
                      onChange={(onComplete) =>
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({ onComplete })
                      }
                    />
                  </LayoutPanelSection>
                ) : null}

                {!isLightSelected && selectedLayoutSpriteId ? (
                  <LayoutPanelSection title="Scene Sequence">
                    <SequenceEditor
                      key={selectedLayoutSpriteId}
                      spriteId={selectedLayoutSpriteId}
                      config={selectedLayoutSpriteInteraction?.sequence}
                      items={collectibleItems}
                      sprites={visibleLayoutSprites}
                      getSpriteThumbnail={(id) => controllerRef.current?.getLayoutSpriteThumbnail?.(id)}
                      onPreview={(steps) => controllerRef.current?.runSequence(steps, true)}
                      onChange={(sequence) =>
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({ sequence })
                      }
                    />
                  </LayoutPanelSection>
                ) : null}

                {!isLightSelected && selectedLayoutSpriteId ? (
                  <LayoutPanelSection title="Move Action">
                    <MoveActionEditor
                      spriteId={selectedLayoutSpriteId}
                      action={selectedLayoutSpriteInteraction?.moveAction}
                      sprites={visibleLayoutSprites}
                      items={collectibleItems}
                      getSpriteThumbnail={(id) => controllerRef.current?.getLayoutSpriteThumbnail?.(id)}
                      onChange={(moveAction) =>
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({ moveAction })
                      }
                    />
                  </LayoutPanelSection>
                ) : null}



                {/* Rain splash */}
                {!isInvisibleSprite ? (
                  <LayoutPanelSection title="Rain Splash">
                  <div className="layout-panel__toggle-group">
                    <label className="layout-panel__toggle">
                      <input
                        type="checkbox"
                        checked={effectiveRainSplashSegments.some((s) => s.enabled)}
                        onChange={(e) =>
                          controllerRef.current?.setSelectedLayoutSpriteRainSplashSegments(
                            e.target.checked ? [createDefaultRainSplashConfig()] : [],
                          )
                        }
                      />
                      <span>Rain Splash</span>
                    </label>
                  </div>

                  {effectiveRainSplashSegments.length > 0 && activeRainSplashSegment ? (
                    <>
                      <div className="layout-panel__actions">
                        <button
                          type="button"
                          className="layout-panel__action"
                          onClick={() => {
                            onUpdateRainSplashSegments(
                              (segs) => [...segs, createDefaultRainSplashConfig()],
                              effectiveRainSplashSegments,
                            );
                            setSelectedRainSplashSegmentIndex(effectiveRainSplashSegments.length);
                          }}
                        >
                          Add Segment
                        </button>
                        <button
                          type="button"
                          className="layout-panel__action"
                          onClick={() =>
                            onUpdateRainSplashSegments(
                              (segs) => segs.filter((_, i) => i !== selectedRainSplashSegmentIndex),
                              effectiveRainSplashSegments,
                            )
                          }
                          disabled={effectiveRainSplashSegments.length <= 1}
                        >
                          Delete Segment
                        </button>
                      </div>

                      {effectiveRainSplashSegments.length > 1 ? (
                        <div className="layout-panel__actions">
                          {effectiveRainSplashSegments.map((_, i) => (
                            <button
                              key={i}
                              type="button"
                              className={`layout-panel__action${i === selectedRainSplashSegmentIndex ? " is-active" : ""}`}
                              onClick={() => setSelectedRainSplashSegmentIndex(i)}
                            >
                              Seg {i + 1}
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {(
                        [
                          ["Zone Left", "zoneLeft", 0, 1, 0.01],
                          ["Zone Right", "zoneRight", 0, 1, 0.01],
                          ["Zone Top", "zoneTop", 0, 1, 0.01],
                          ["Zone Bottom", "zoneBottom", 0, 1, 0.01],
                          ["Splash Left", "splashLeft", 0, 1, 0.01],
                          ["Splash Right", "splashRight", 0, 1, 0.01],
                          ["Splash Y", "splashY", 0, 1, 0.01],
                          ["Splash X Offset", "splashXOffset", -500, 500, 1],
                        ] as const
                      ).map(([label, field, min, max, step]) => (
                        <label key={field} className="layout-panel__field">
                          <span className="layout-panel__label">
                            {label} {((activeRainSplashSegment as Record<string, number>)[field] ?? 0).toFixed(2)}
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={min}
                            max={max}
                            step={step}
                            value={(activeRainSplashSegment as Record<string, number>)[field] ?? 0}
                            onChange={(e) =>
                              onUpdateRainSplashSegments(
                                (segs) =>
                                  segs.map((seg, i) =>
                                    i === selectedRainSplashSegmentIndex
                                      ? { ...seg, [field]: Number(e.target.value) }
                                      : seg,
                                  ),
                                effectiveRainSplashSegments,
                              )
                            }
                          />
                        </label>
                      ))}

                      <label className="layout-panel__field">
                        <span className="layout-panel__label">Width {activeRainSplashWidthPercent}%</span>
                        <input
                          className="layout-panel__input"
                          type="range"
                          min={1}
                          max={100}
                          step={1}
                          value={activeRainSplashWidthPercent}
                          onChange={(e) =>
                            onUpdateRainSplashSegments(
                              (segs) =>
                                segs.map((seg, i) =>
                                  i === selectedRainSplashSegmentIndex
                                    ? { ...seg, widthRatio: Number(e.target.value) / 100 }
                                    : seg,
                                ),
                              effectiveRainSplashSegments,
                            )
                          }
                        />
                      </label>
                      <label className="layout-panel__field">
                        <span className="layout-panel__label">Min Width {activeRainSplashMinWidthPercent}%</span>
                        <input
                          className="layout-panel__input"
                          type="range"
                          min={1}
                          max={100}
                          step={1}
                          value={activeRainSplashMinWidthPercent}
                          onChange={(e) =>
                            onUpdateRainSplashSegments(
                              (segs) =>
                                segs.map((seg, i) =>
                                  i === selectedRainSplashSegmentIndex
                                    ? { ...seg, minWidthRatio: Number(e.target.value) / 100 }
                                    : seg,
                                ),
                              effectiveRainSplashSegments,
                            )
                          }
                        />
                      </label>
                      <label className="layout-panel__field">
                        <span className="layout-panel__label">Max Width {activeRainSplashMaxWidthPercent}%</span>
                        <input
                          className="layout-panel__input"
                          type="range"
                          min={1}
                          max={100}
                          step={1}
                          value={activeRainSplashMaxWidthPercent}
                          onChange={(e) =>
                            onUpdateRainSplashSegments(
                              (segs) =>
                                segs.map((seg, i) =>
                                  i === selectedRainSplashSegmentIndex
                                    ? { ...seg, maxWidthRatio: Number(e.target.value) / 100 }
                                    : seg,
                                ),
                              effectiveRainSplashSegments,
                            )
                          }
                        />
                      </label>

                      {(
                        [
                          ["Min Duration", "minDurationMs", 60, 600, 10, 180, "ms"],
                          ["Max Duration", "maxDurationMs", 60, 800, 10, 320, "ms"],
                        ] as const
                      ).map(([label, field, min, max, step, def, unit]) => (
                        <label key={field} className="layout-panel__field">
                          <span className="layout-panel__label">
                            {label} {Math.round((activeRainSplashSegment as Record<string, number>)[field] ?? def)}{unit}
                          </span>
                          <input
                            className="layout-panel__input"
                            type="range"
                            min={min}
                            max={max}
                            step={step}
                            value={Math.round((activeRainSplashSegment as Record<string, number>)[field] ?? def)}
                            onChange={(e) =>
                              onUpdateRainSplashSegments(
                                (segs) =>
                                  segs.map((seg, i) =>
                                    i === selectedRainSplashSegmentIndex
                                      ? { ...seg, [field]: Number(e.target.value) }
                                      : seg,
                                  ),
                                effectiveRainSplashSegments,
                              )
                            }
                          />
                        </label>
                      ))}
                    </>
                  ) : null}
                </LayoutPanelSection>
                ) : null}
              </>
            ) : null}


            {/* Smoke controls */}
            {isSmokeSelected && sceneThreeSmokeControls ? (
              <LayoutPanelSection title="Smoke Controls" defaultOpen>
                {(
                  [
                    ["Smoke X", "x", 1100, 1700, 1],
                    ["Smoke Y", "y", 240, 620, 1],
                  ] as const
                ).map(([label, field, min, max, step]) => (
                  <label key={field} className="layout-panel__field">
                    <span className="layout-panel__label">{label}</span>
                    <input
                      className="layout-panel__input"
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={sceneThreeSmokeControls[field]}
                      onChange={(e) => onSmokeUpdate(field, Number(e.target.value))}
                    />
                  </label>
                ))}

                {(
                  [
                    ["Smoke Scale", "scale", 0.4, 2, 0.01],
                    ["Density", "density", 0.2, 2, 0.01],
                    ["Drift", "drift", 0.2, 2, 0.01],
                    ["Rise", "rise", 0.2, 2, 0.01],
                    ["Speed", "speed", 0.2, 2, 0.01],
                  ] as const
                ).map(([label, field, min, max, step]) => (
                  <label key={field} className="layout-panel__field">
                    <span className="layout-panel__label">{label}</span>
                    <input
                      className="layout-panel__input"
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={sceneThreeSmokeControls[field]}
                      onChange={(e) => onSmokeUpdate(field, Number(e.target.value))}
                    />
                  </label>
                ))}
              </LayoutPanelSection>
            ) : null}
          </>
        ) : null}
      </div>
    </aside>
  );
}

function SmokeAppearanceFields({
  value,
  onChange,
}: {
  value: SceneSpriteRuntimeSmokeConfig | undefined;
  onChange: (next: Partial<SceneSpriteRuntimeSmokeConfig>) => void;
}) {
  const smoke = { ...RUNTIME_SMOKE_DEFAULTS, ...value };

  return (
    <>
      <label className="layout-panel__field">
        <span className="layout-panel__label">Color {smoke.color}</span>
        <input
          className="layout-panel__input"
          type="color"
          value={smoke.color}
          onChange={(e) =>
            // The end colour follows until it has been set to something else.
            onChange(
              smoke.colorEnd === smoke.color
                ? { color: e.target.value, colorEnd: e.target.value }
                : { color: e.target.value },
            )
          }
        />
      </label>
      <label className="layout-panel__toggle">
        <input
          type="checkbox"
          checked={smoke.colorEnd !== smoke.color}
          onChange={(e) =>
            onChange({ colorEnd: e.target.checked ? (smoke.color === "#5a5a66" ? "#cfc9c1" : "#5a5a66") : smoke.color })
          }
        />
        <span>Fade into a second color</span>
      </label>
      {smoke.colorEnd !== smoke.color ? (
        <label className="layout-panel__field">
          <span className="layout-panel__label">Second Color {smoke.colorEnd}</span>
          <input
            className="layout-panel__input"
            type="color"
            value={smoke.colorEnd}
            onChange={(e) => onChange({ colorEnd: e.target.value })}
          />
        </label>
      ) : null}
      <label className="layout-panel__field">
        <span className="layout-panel__label">Blend Mode</span>
        <select
          className="layout-panel__input"
          value={smoke.blendMode}
          onChange={(e) => onChange({ blendMode: e.target.value })}
        >
          {SMOKE_BLEND_MODES.map(([mode, label]) => (
            <option key={mode} value={mode}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {SMOKE_SLIDERS.map(([label, field, min, max, step]) => (
        <label key={field} className="layout-panel__field">
          <span className="layout-panel__label">
            {label} {smoke[field].toFixed(step >= 1 ? 0 : 2)}
          </span>
          <input
            className="layout-panel__input"
            type="range"
            min={min}
            max={max}
            step={step}
            value={smoke[field]}
            onChange={(e) => onChange({ [field]: Number(e.target.value) })}
          />
        </label>
      ))}
      <button type="button" className="layout-panel__action" onClick={() => onChange(RUNTIME_SMOKE_DEFAULTS)}>
        Reset Smoke
      </button>
    </>
  );
}
