"use client";

import { ImagePicker, ItemPicker } from "@/components/game-ui/image-picker";
import { BUILDER_ANIMATED_PRESET_OPTIONS } from "@/lib/game/builder-constants";
import type {
  CollectibleItemDefinition,
  LayoutSpriteSnapshot,
  SceneMoveActionConfig,
} from "@/lib/game/types";

// The main character walks with its own system, so it is not a move animation.
const ANIMATIONS = BUILDER_ANIMATED_PRESET_OPTIONS.filter(
  (preset) => preset.id !== "main-character" && preset.id !== "main-character-v2" && preset.id !== "statue",
);

const DEFAULT_ACTION: SceneMoveActionConfig = {
  trigger: "click",
  dx: 300,
  dy: 0,
  durationMs: 2500,
  endBehavior: "stay",
};

type Props = {
  spriteId: string;
  action: SceneMoveActionConfig | undefined;
  sprites: LayoutSpriteSnapshot[];
  items: CollectibleItemDefinition[];
  getSpriteThumbnail: (spriteId: string) => string | undefined;
  onChange: (action: SceneMoveActionConfig | undefined) => void;
};

export function MoveActionEditor({ spriteId, action, sprites, items, getSpriteThumbnail, onChange }: Props) {
  const update = (patch: Partial<SceneMoveActionConfig>) =>
    action && onChange({ ...action, ...patch });

  const numberField = (label: string, key: "dx" | "dy" | "durationMs", step: number) => (
    <label className="layout-panel__field">
      <span className="layout-panel__label">{label}</span>
      <input
        className="layout-panel__input"
        type="number"
        step={step}
        value={action?.[key] ?? 0}
        onChange={(e) => update({ [key]: Number(e.target.value) })}
      />
    </label>
  );

  return (
    <>
      <label className="layout-panel__toggle">
        <input
          type="checkbox"
          checked={Boolean(action)}
          onChange={(e) => onChange(e.target.checked ? DEFAULT_ACTION : undefined)}
        />
        <span>Has Move Action</span>
      </label>

      {action ? (
        <>
          <label className="layout-panel__field">
            <span className="layout-panel__label">When</span>
            <select
              className="layout-panel__select"
              value={action.trigger}
              onChange={(e) => update({ trigger: e.target.value as SceneMoveActionConfig["trigger"] })}
            >
              <option value="click">This object is clicked</option>
              <option value="item">An item is used on this object</option>
            </select>
          </label>

          {action.trigger === "item" ? (
            <ItemPicker
              key={`move-item-${spriteId}`}
              label="Item"
              value={action.itemId}
              items={items}
              emptyLabel="Select item…"
              onChange={(itemId) => update({ itemId })}
            />
          ) : null}

          <ImagePicker
            key={`move-target-${spriteId}`}
            label="Object To Move"
            value={action.targetSpriteId}
            options={sprites.filter((s) => s.id !== spriteId).map((s) => s.id)}
            emptyLabel={`This object (${spriteId})`}
            emptyPreview={getSpriteThumbnail(spriteId)}
            getPreview={getSpriteThumbnail}
            getName={(id) => sprites.find((s) => s.id === id)?.interaction?.infoTitle ?? id}
            onChange={(targetSpriteId) => update({ targetSpriteId })}
          />

          <label className="layout-panel__field">
            <span className="layout-panel__label">Animation While Moving</span>
            <select
              className="layout-panel__select"
              value={action.animation ?? ""}
              onChange={(e) => update({ animation: e.target.value || undefined })}
            >
              <option value="">Keep current</option>
              {ANIMATIONS.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.label}</option>
              ))}
            </select>
          </label>

          {numberField("Move X (px, minus = left)", "dx", 10)}
          {numberField("Move Y (px, minus = up)", "dy", 10)}
          {numberField("Duration (ms)", "durationMs", 100)}

          <label className="layout-panel__field">
            <span className="layout-panel__label">Jump Height (px, 0 = slide)</span>
            <input
              className="layout-panel__input"
              type="number"
              min={0}
              step={10}
              value={action.jumpHeight ?? (action.animation === "frog-jump" ? 80 : 0)}
              onChange={(e) => update({ jumpHeight: Math.max(0, Number(e.target.value)) })}
            />
          </label>

          <label className="layout-panel__field">
            <span className="layout-panel__label">Number Of Jumps</span>
            <input
              className="layout-panel__input"
              type="number"
              min={1}
              step={1}
              value={action.hops ?? 1}
              onChange={(e) => update({ hops: Math.max(1, Math.round(Number(e.target.value))) })}
            />
          </label>

          <label className="layout-panel__field">
            <span className="layout-panel__label">After Arriving</span>
            <select
              className="layout-panel__select"
              value={action.endBehavior}
              onChange={(e) => update({ endBehavior: e.target.value as SceneMoveActionConfig["endBehavior"] })}
            >
              <option value="stay">Stay there</option>
              <option value="return">Go back to start</option>
              <option value="hide">Disappear</option>
            </select>
          </label>

          <label className="layout-panel__toggle">
            <input
              type="checkbox"
              checked={action.flip ?? false}
              onChange={(e) => update({ flip: e.target.checked || undefined })}
            />
            <span>Mirror While Moving</span>
          </label>

          <p className="layout-panel__hint">Denemek için layout modunu kapatıp tıkla.</p>
        </>
      ) : null}
    </>
  );
}
