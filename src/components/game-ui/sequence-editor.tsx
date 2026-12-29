"use client";

import { useState } from "react";
import { EditorModal } from "@/components/game-ui/editor-modal";
import { ImagePicker, ItemPicker } from "@/components/game-ui/image-picker";
import { BUILDER_ANIMATED_PRESET_OPTIONS } from "@/lib/game/builder-constants";
import { BUILT_IN_DIALOGUES } from "@/lib/game/dialogue";
import type {
  CollectibleItemDefinition,
  LayoutSpriteSnapshot,
  SceneSequenceConfig,
  SceneSequenceStep,
} from "@/lib/game/types";

const ANIMATIONS = BUILDER_ANIMATED_PRESET_OPTIONS.filter(
  (preset) => preset.id !== "main-character" && preset.id !== "main-character-v2" && preset.id !== "statue",
);

type Props = {
  spriteId: string;
  config: SceneSequenceConfig | undefined;
  items: CollectibleItemDefinition[];
  sprites: LayoutSpriteSnapshot[];
  getSpriteThumbnail: (spriteId: string) => string | undefined;
  onChange: (config: SceneSequenceConfig | undefined) => void;
  onPreview: (steps: SceneSequenceStep[]) => void;
};

export function SequenceEditor({ spriteId, config, items, sprites, getSpriteThumbnail, onChange, onPreview }: Props) {
  const [open, setOpen] = useState(false);
  // The conversations used in this scene, offered as triggers.
  const dialogueIds = Array.from(
    new Set([
      ...sprites.flatMap((s) => {
        const d = s.interaction?.dialogue;
        return d ? [d.dialogueId, ...(d.then ?? []).map((step) => step.dialogueId)] : [];
      }),
      ...(config?.dialogueId ? [config.dialogueId] : []),
    ]),
  );
  if (!dialogueIds.length) dialogueIds.push(...BUILT_IN_DIALOGUES);

  const newStep = (): SceneSequenceStep => ({
    spriteId: config?.steps.at(-1)?.spriteId ?? spriteId,
    dx: 0,
    dy: 0,
    durationMs: 2000,
    after: "stay",
  });
  const setSteps = (steps: SceneSequenceStep[]) => config && onChange({ ...config, steps });
  const updateStep = (index: number, patch: Partial<SceneSequenceStep>) =>
    config && setSteps(config.steps.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const moveStep = (index: number, by: number) => {
    if (!config) return;
    const steps = [...config.steps];
    const [step] = steps.splice(index, 1);
    steps.splice(index + by, 0, step!);
    setSteps(steps);
  };
  const name = (id: string) => sprites.find((s) => s.id === id)?.interaction?.infoTitle ?? id;

  return (
    <>
      <p className="layout-panel__label">
        {config ? `${config.steps.length} step(s), starts on ${config.trigger}` : "No sequence on this object"}
      </p>
      <button type="button" className="layout-panel__action" onClick={() => setOpen(true)}>
        Edit Sequence…
      </button>

      {open ? (
        <EditorModal title="Scene Sequence" onClose={() => setOpen(false)}>
          <label className="layout-panel__toggle">
            <input
              type="checkbox"
              checked={Boolean(config)}
              onChange={(e) =>
                onChange(e.target.checked ? { trigger: "click", steps: [newStep()] } : undefined)
              }
            />
            <span>Play a sequence of moves</span>
          </label>

          {config ? (
            <>
              <div className="editor-modal__card">
                <label className="layout-panel__field">
                  <span className="layout-panel__label">Starts when</span>
                  <select
                    className="layout-panel__select"
                    value={config.trigger}
                    onChange={(e) => {
                      const trigger = e.target.value as SceneSequenceConfig["trigger"];
                      onChange({
                        ...config,
                        trigger,
                        dialogueId: trigger === "dialogue" ? config.dialogueId ?? dialogueIds[0] : config.dialogueId,
                      });
                    }}
                  >
                    <option value="click">This object is clicked</option>
                    <option value="item">An item is used on this object</option>
                    <option value="dialogue">A conversation is passed</option>
                  </select>
                </label>
                {config.trigger === "item" ? (
                  <ItemPicker
                    key={`sequence-item-${spriteId}`}
                    label="Item"
                    value={config.itemId}
                    items={items}
                    emptyLabel="Select item…"
                    onChange={(itemId) => onChange({ ...config, itemId })}
                  />
                ) : null}
                {config.trigger === "dialogue" ? (
                  <label className="layout-panel__field">
                    <span className="layout-panel__label">Conversation</span>
                    <select
                      className="layout-panel__select"
                      value={config.dialogueId ?? ""}
                      onChange={(e) => onChange({ ...config, dialogueId: e.target.value })}
                    >
                      {dialogueIds.map((id) => (
                        <option key={id} value={id}>{id}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>

              <p className="layout-panel__label">
                Steps run one after another. X and Y are pixels from where the object is at that moment
                (negative is left / up). Moss walks look natural at about 85 px per second (110 with the lantern),
                so give a longer walk a longer duration. Give actors that enter the scene &quot;Initially hidden&quot;.
              </p>

              {config.steps.map((step, index) => (
                <div key={index} className="editor-modal__card">
                  <span className="layout-panel__label editor-modal__card-title">Step {index + 1}</span>
                  <ImagePicker
                    label="Object"
                    value={step.spriteId}
                    options={sprites.map((s) => s.id)}
                    emptyLabel="Select object…"
                    getPreview={getSpriteThumbnail}
                    getName={name}
                    onChange={(id) => id && updateStep(index, { spriteId: id })}
                  />
                  <label className="layout-panel__field">
                    <span className="layout-panel__label">Animation</span>
                    <select
                      className="layout-panel__select"
                      value={step.animation ?? ""}
                      onChange={(e) => updateStep(index, { animation: e.target.value || undefined })}
                    >
                      <option value="">Keep current</option>
                      {ANIMATIONS.map((preset) => (
                        <option key={preset.id} value={preset.id}>{preset.label}</option>
                      ))}
                    </select>
                  </label>
                  {(["dx", "dy", "durationMs"] as const).map((key) => (
                    <label key={key} className="layout-panel__field">
                      <span className="layout-panel__label">
                        {key === "dx" ? "Move X" : key === "dy" ? "Move Y" : "Duration (ms)"}
                      </span>
                      <input
                        className="layout-panel__input"
                        type="number"
                        step={key === "durationMs" ? 100 : 10}
                        value={step[key]}
                        onChange={(e) => updateStep(index, { [key]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                  <label className="layout-panel__field">
                    <span className="layout-panel__label">When the step ends</span>
                    <select
                      className="layout-panel__select"
                      value={step.after}
                      onChange={(e) => updateStep(index, { after: e.target.value as SceneSequenceStep["after"] })}
                    >
                      <option value="stay">Stay visible</option>
                      <option value="hide">Hide the object</option>
                    </select>
                  </label>
                  <label className="layout-panel__toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(step.faceLeft)}
                      onChange={(e) => updateStep(index, { faceLeft: e.target.checked || undefined })}
                    />
                    <span>Face left (flip)</span>
                  </label>
                  <label className="layout-panel__toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(step.freeze)}
                      onChange={(e) => updateStep(index, { freeze: e.target.checked || undefined })}
                    />
                    <span>Hold last frame of the animation</span>
                  </label>
                  <div className="editor-modal__actions editor-modal__wide">
                    <button type="button" className="layout-panel__action" disabled={index === 0} onClick={() => moveStep(index, -1)}>
                      Move Up
                    </button>
                    <button type="button" className="layout-panel__action" disabled={index === config.steps.length - 1} onClick={() => moveStep(index, 1)}>
                      Move Down
                    </button>
                    <button type="button" className="layout-panel__action" onClick={() => setSteps(config.steps.filter((_, i) => i !== index))}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <div className="editor-modal__actions">
                <button type="button" className="layout-panel__action" onClick={() => setSteps([...config.steps, newStep()])}>
                  Add Step
                </button>
                <button
                  type="button"
                  className="layout-panel__action"
                  onClick={() => {
                    setOpen(false);
                    onPreview(config.steps);
                  }}
                >
                  Preview
                </button>
              </div>
            </>
          ) : null}
        </EditorModal>
      ) : null}
    </>
  );
}
