"use client";

import { ImagePicker, ItemPicker } from "@/components/game-ui/image-picker";
import type {
  CollectibleItemDefinition,
  LayoutSpriteSnapshot,
  SceneCompleteActionConfig,
} from "@/lib/game/types";

const DEFAULT_ACTION: SceneCompleteActionConfig = { trigger: "click", action: "scene" };

type Props = {
  spriteId: string;
  config: SceneCompleteActionConfig | undefined;
  scenes: { id: string; label: string }[];
  sprites: LayoutSpriteSnapshot[];
  items: CollectibleItemDefinition[];
  getSpriteThumbnail: (spriteId: string) => string | undefined;
  onChange: (config: SceneCompleteActionConfig | undefined) => void;
};

export function CompleteActionEditor({
  spriteId,
  config,
  scenes,
  sprites,
  items,
  getSpriteThumbnail,
  onChange,
}: Props) {
  const update = (patch: Partial<SceneCompleteActionConfig>) =>
    config && onChange({ ...config, ...patch });

  return (
    <>
      <label className="layout-panel__toggle">
        <input
          type="checkbox"
          checked={Boolean(config)}
          onChange={(e) => onChange(e.target.checked ? DEFAULT_ACTION : undefined)}
        />
        <span>Has On Complete</span>
      </label>

      {config ? (
        <>
          <label className="layout-panel__field">
            <span className="layout-panel__label">When</span>
            <select
              className="layout-panel__select"
              value={config.trigger}
              onChange={(e) => update({ trigger: e.target.value as SceneCompleteActionConfig["trigger"] })}
            >
              <option value="click">This object is clicked</option>
              <option value="item">An item is used on this object</option>
              <option value="slots">All puzzle slots are filled</option>
              <option value="game">The mini game is won</option>
              <option value="move">Its move action finishes</option>
              <option value="dialogue">Its dialogue finishes</option>
            </select>
          </label>

          {config.trigger === "item" ? (
            <ItemPicker
              key={`complete-item-${spriteId}`}
              label="Item"
              value={config.itemId}
              items={items}
              emptyLabel="Select item…"
              onChange={(itemId) => update({ itemId })}
            />
          ) : null}

          <label className="layout-panel__field">
            <span className="layout-panel__label">Then</span>
            <select
              className="layout-panel__select"
              value={config.action}
              onChange={(e) => update({ action: e.target.value as SceneCompleteActionConfig["action"] })}
            >
              <option value="scene">Go to scene</option>
              <option value="reveal">Show a hidden object</option>
            </select>
          </label>

          {config.action === "scene" ? (
            <label className="layout-panel__field">
              <span className="layout-panel__label">Scene</span>
              <select
                className="layout-panel__select"
                value={config.sceneId ?? ""}
                onChange={(e) => update({ sceneId: e.target.value || undefined })}
              >
                <option value="">Select scene…</option>
                {scenes.map((scene) => (
                  <option key={scene.id} value={scene.id}>{scene.label}</option>
                ))}
              </select>
            </label>
          ) : (
            <ImagePicker
              key={`complete-target-${spriteId}`}
              label="Object To Show"
              value={config.targetSpriteId}
              options={sprites.filter((s) => s.id !== spriteId).map((s) => s.id)}
              emptyLabel="Select object…"
              getPreview={getSpriteThumbnail}
              getName={(id) => sprites.find((s) => s.id === id)?.interaction?.infoTitle ?? id}
              onChange={(targetSpriteId) => update({ targetSpriteId })}
            />
          )}

          <label className="layout-panel__field">
            <span className="layout-panel__label">Only after conversation (optional)</span>
            <input
              className="layout-panel__input"
              type="text"
              placeholder="e.g. copper-radio-playing"
              value={config.afterDialogueId ?? ""}
              onChange={(e) => update({ afterDialogueId: e.target.value.trim() || undefined })}
            />
          </label>

          {config.afterDialogueId ? (
            <label className="layout-panel__field">
              <span className="layout-panel__label">What the character says before that</span>
              <input
                className="layout-panel__input"
                type="text"
                value={config.lockedMessage ?? ""}
                onChange={(e) => update({ lockedMessage: e.target.value || undefined })}
              />
            </label>
          ) : null}

          <label className="layout-panel__field">
            <span className="layout-panel__label">Delay (ms)</span>
            <input
              className="layout-panel__input"
              type="number"
              min={0}
              step={500}
              value={config.delayMs ?? 0}
              onChange={(e) => update({ delayMs: Math.max(0, Number(e.target.value)) || undefined })}
            />
          </label>
        </>
      ) : null}
    </>
  );
}
