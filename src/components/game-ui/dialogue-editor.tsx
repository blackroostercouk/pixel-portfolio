"use client";

import { useEffect, useState } from "react";
import { EditorModal } from "@/components/game-ui/editor-modal";
import { ImagePicker, ItemPicker } from "@/components/game-ui/image-picker";
import { BUILT_IN_DIALOGUES, clearDialogueProgress } from "@/lib/game/dialogue";
import type {
  CollectibleItemDefinition,
  LayoutSpriteSnapshot,
  SceneDialogueConfig,
  SceneDialogueStep,
} from "@/lib/game/types";

type Props = {
  spriteId: string;
  config: SceneDialogueConfig | undefined;
  items: CollectibleItemDefinition[];
  sprites: LayoutSpriteSnapshot[];
  getSpriteThumbnail: (spriteId: string) => string | undefined;
  onChange: (config: SceneDialogueConfig | undefined) => void;
  onPreview: (dialogueId: string) => void;
};

export function DialogueEditor({
  spriteId,
  config,
  items,
  sprites,
  getSpriteThumbnail,
  onChange,
  onPreview,
}: Props) {
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const ids = Array.from(new Set([...BUILT_IN_DIALOGUES, ...uploaded])).sort();

  useEffect(() => {
    fetch("/api/dialogues", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { ids?: string[] }) => setUploaded(data.ids ?? []))
      .catch(() => setStatus("Could not list dialogues."));
  }, []);

  // Step 0 is the config itself; the rest live in `then`.
  // Objects with a second picture can be required to have been looked at.
  const seenIds = sprites.filter((s) => s.interaction?.infoModal?.normal?.secondImageSrc).map((s) => `seen:${s.id}`);
  const steps: SceneDialogueStep[] = config ? [config, ...(config.then ?? [])] : [];
  const updateStep = (index: number, patch: Partial<SceneDialogueStep>) => {
    if (!config) return;
    if (index === 0) onChange({ ...config, ...patch });
    else onChange({ ...config, then: config.then?.map((s, i) => (i === index - 1 ? { ...s, ...patch } : s)) });
  };

  const upload = async (files: File[]) => {
    if (!files.length) return;
    setStatus("Uploading…");
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    try {
      const response = await fetch("/api/dialogues", { method: "POST", body: form });
      const data = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !data.id) throw new Error(data.error ?? "Upload failed.");
      const { id } = data;
      setUploaded((current) => [...current, id]);
      setStatus(`Uploaded "${id}".`);
      if (config) onChange({ ...config, dialogueId: id });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed.");
    }
  };

  return (
    <>
      <p className="layout-panel__label">
        {config ? steps.map((s) => s.dialogueId).join(" → ") : "No conversation on this object"}
      </p>
      <button type="button" className="layout-panel__action" onClick={() => setOpen(true)}>
        Edit Dialogue…
      </button>

      {open ? (
      <EditorModal title="Dialogue" onClose={() => setOpen(false)}>
      <label className="layout-panel__toggle">
        <input
          type="checkbox"
          checked={Boolean(config)}
          onChange={(e) => onChange(e.target.checked ? { trigger: "click", dialogueId: ids[0] } : undefined)}
        />
        <span>Starts Dialogue</span>
      </label>

      {config ? (
        <>
          <label className="layout-panel__field">
            <span className="layout-panel__label">When</span>
            <select
              className="layout-panel__select"
              value={config.trigger}
              onChange={(e) => onChange({ ...config, trigger: e.target.value as SceneDialogueConfig["trigger"] })}
            >
              <option value="click">This object is clicked</option>
              <option value="item">An item is used on this object</option>
            </select>
          </label>

          {config.trigger === "item" ? (
            <ItemPicker
              key={`dialogue-item-${spriteId}`}
              label="Item"
              value={config.itemId}
              items={items}
              emptyLabel="Select item…"
              onChange={(itemId) => onChange({ ...config, itemId })}
            />
          ) : null}

          {steps.map((step, index) => (
            <div key={`${spriteId}-${index}`} className="editor-modal__card">
              <label className="layout-panel__field">
                <span className="layout-panel__label">{index === 0 ? "Dialogue" : `Then, visit ${index + 1}`}</span>
                <select
                  className="layout-panel__select"
                  value={step.dialogueId}
                  onChange={(e) => updateStep(index, { dialogueId: e.target.value })}
                >
                  {Array.from(new Set([step.dialogueId, ...ids])).map((id) => (
                    <option key={id} value={id}>{id}</option>
                  ))}
                </select>
              </label>
              <fieldset className="editor-modal__checks">
                <legend className="layout-panel__label">Only after finishing</legend>
                {Array.from(
                  new Set([
                    // Later conversations of this chain would lock it forever, so they are not offered.
                    ...ids.filter((id) => !steps.slice(index).some((s) => s.dialogueId === id)),
                    ...seenIds,
                    ...(step.requires ?? []),
                  ]),
                ).map((id) => (
                  <label key={id} className="layout-panel__toggle">
                    <input
                      type="checkbox"
                      checked={step.requires?.includes(id) ?? false}
                      onChange={(e) => {
                        const requires = e.target.checked
                          ? [...(step.requires ?? []), id]
                          : (step.requires ?? []).filter((r) => r !== id);
                        updateStep(index, { requires: requires.length ? requires : undefined });
                      }}
                    />
                    <span>{id}</span>
                  </label>
                ))}
              </fieldset>
              {index > 0 ? (
                <ItemPicker
                  label="Only when this item is used"
                  value={step.itemId}
                  items={items}
                  emptyLabel="Not needed (click)"
                  onChange={(itemId) => updateStep(index, { itemId })}
                />
              ) : null}
              <ImagePicker
                label="Show object when passed"
                value={step.showSpriteId}
                options={sprites.filter((s) => s.id !== spriteId).map((s) => s.id)}
                emptyLabel="Nothing"
                getPreview={getSpriteThumbnail}
                getName={(id) => sprites.find((s) => s.id === id)?.interaction?.infoTitle ?? id}
                onChange={(showSpriteId) => updateStep(index, { showSpriteId })}
              />
              <button type="button" className="layout-panel__action" onClick={() => {
                  setOpen(false);
                  onPreview(step.dialogueId);
                }}>
                Preview
              </button>
              {index > 0 ? (
                <button
                  type="button"
                  className="layout-panel__action"
                  onClick={() => onChange({ ...config, then: config.then?.filter((_, i) => i !== index - 1) })}
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}
          <div className="editor-modal__card">
            <label className="layout-panel__field">
              <span className="layout-panel__label">Final words (once the story is over)</span>
              <select
                className="layout-panel__select"
                value={config.final?.dialogueId ?? ""}
                onChange={(e) =>
                  onChange({
                    ...config,
                    final: e.target.value
                      ? { dialogueId: e.target.value, after: config.final?.after ?? ids[0]! }
                      : undefined,
                  })
                }
              >
                <option value="">None</option>
                {ids.map((id) => (
                  <option key={id} value={id}>{id}</option>
                ))}
              </select>
            </label>
            {config.final ? (
              <>
                <label className="layout-panel__field">
                  <span className="layout-panel__label">The story is over after</span>
                  <select
                    className="layout-panel__select"
                    value={config.final.after}
                    onChange={(e) => onChange({ ...config, final: { ...config.final!, after: e.target.value } })}
                  >
                    {ids.map((id) => (
                      <option key={id} value={id}>{id}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="layout-panel__action"
                  onClick={() => {
                    setOpen(false);
                    onPreview(config.final!.dialogueId);
                  }}
                >
                  Preview
                </button>
              </>
            ) : null}
          </div>
          <button
            type="button"
            className="layout-panel__action"
            onClick={() => onChange({ ...config, then: [...(config.then ?? []), { dialogueId: ids[0] }] })}
          >
            Add Next Dialogue
          </button>
          <button
            type="button"
            className="layout-panel__action"
            onClick={() => {
              clearDialogueProgress();
              window.location.reload();
            }}
          >
            Restart All Conversations
          </button>
        </>
      ) : null}

      <label className="layout-panel__field">
        <span className="layout-panel__label">Upload (JSON + avatar images, selected together)</span>
        <input
          className="layout-panel__input"
          type="file"
          multiple
          accept=".json,image/png,image/jpeg,image/webp"
          onChange={(e) => {
            void upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>
      {status ? <p className="layout-panel__label" role="status">{status}</p> : null}
      </EditorModal>
      ) : null}
    </>
  );
}
