"use client";

import { useState, type ChangeEvent } from "react";
import { ImagePicker } from "@/components/game-ui/image-picker";
import { INFO_MODAL_STAGE_ORDER } from "@/lib/game/builder-constants";
import type {
  SceneInfoModalConfig,
  SceneInfoModalStageConfig,
  SceneInfoModalStageId,
  SceneSpriteInteractionConfig,
  LayoutSpriteSnapshot,
} from "@/lib/game/types";

type EditorTab = "content" | "itemUse";

type Props = {
  isOpen: boolean;
  interaction: SceneSpriteInteractionConfig | null | undefined;
  selectedSpriteId: string | null;
  allLayoutSprites?: LayoutSpriteSnapshot[];
  getSpriteThumbnail: (spriteId: string) => string | undefined;
  selectedInfoEditorStage: SceneInfoModalStageId;
  selectedInfoEditorStageConfig: Partial<SceneInfoModalStageConfig>;
  layoutInfoImageOptions: string[];
  isUploadingInfoImage: boolean;
  isUploadingCollectibleImage: boolean;
  onClose: () => void;
  onStageChange: (stageId: SceneInfoModalStageId) => void;
  onStageUpdate: (stageId: SceneInfoModalStageId, patch: Partial<SceneInfoModalConfig[SceneInfoModalStageId]>) => void;
  onInteractionUpdate: (patch: Partial<SceneSpriteInteractionConfig>) => void;
  onImageUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onCollectibleImageUpload: (event: ChangeEvent<HTMLInputElement>) => void;
};

export function InfoEditor({
  isOpen,
  interaction,
  selectedSpriteId,
  allLayoutSprites = [],
  getSpriteThumbnail,
  selectedInfoEditorStage,
  selectedInfoEditorStageConfig,
  layoutInfoImageOptions,
  isUploadingInfoImage,
  isUploadingCollectibleImage,
  onClose,
  onStageChange,
  onStageUpdate,
  onInteractionUpdate,
  onImageUpload,
  onCollectibleImageUpload,
}: Props) {
  const [activeTab, setActiveTab] = useState<EditorTab>("content");

  if (!isOpen || !interaction?.clickable || !interaction?.hasInfo) return null;

  const hasCollectible = Boolean(interaction?.infoModal?.final?.collectibleSrc);
  const targetOptions = allLayoutSprites.filter((s) => s.id !== selectedSpriteId);
  const getSpriteName = (id: string) =>
    targetOptions.find((s) => s.id === id)?.interaction?.infoTitle ?? id;

  return (
    <div className="layout-info-editor-backdrop" onClick={onClose}>
      <div className="layout-info-editor font-pixel" onClick={(e) => e.stopPropagation()}>
        <div className="layout-info-editor__header">
          <p className="layout-info-editor__eyebrow">Info Modal Content</p>
          <button type="button" className="layout-info-editor__close" onClick={onClose}>
            Close
          </button>
        </div>

        {/* Top-level tabs: Content | Item Use */}
        <div className="layout-info-editor__tabs">
          <button
            type="button"
            className={`layout-info-editor__tab${activeTab === "content" ? " is-active" : ""}`}
            onClick={() => setActiveTab("content")}
          >
            Content
          </button>
          {hasCollectible ? (
            <button
              type="button"
              className={`layout-info-editor__tab${activeTab === "itemUse" ? " is-active" : ""}`}
              onClick={() => setActiveTab("itemUse")}
            >
              Item Use
            </button>
          ) : null}
        </div>

        {/* ── Item Use tab ── */}
        {activeTab === "itemUse" ? (
          <div>
            <p className="layout-panel__hint" style={{ marginBottom: 8 }}>
              Final stage&apos;de collect edilen item seçiliyken hangi objeye tıklanınca ne olsun?
            </p>

            <ImagePicker
              key={`target-${selectedSpriteId}`}
              label="Target Object"
              value={interaction?.collectTargetObjectId}
              options={targetOptions.map((s) => s.id)}
              emptyLabel="None"
              getPreview={getSpriteThumbnail}
              getName={getSpriteName}
              onChange={(id) => onInteractionUpdate({ collectTargetObjectId: id })}
            />

            {interaction?.collectTargetObjectId ? (
              <>
                <label className="layout-panel__field">
                  <span className="layout-panel__label">Action</span>
                  <select
                    className="layout-panel__select"
                    value={interaction?.collectTargetAction ?? "openModal"}
                    onChange={(e) =>
                      onInteractionUpdate({
                        collectTargetAction: e.target.value as "openModal" | "giveCollectible",
                      })
                    }
                  >
                    <option value="openModal">Open modal on target</option>
                    <option value="giveCollectible">Give a new item</option>
                  </select>
                </label>

                <label className="layout-panel__field">
                  <input
                    type="checkbox"
                    checked={interaction?.collectConsumeOnUse ?? false}
                    onChange={(e) =>
                      onInteractionUpdate({ collectConsumeOnUse: e.target.checked || undefined })
                    }
                  />
                  <span className="layout-panel__label">Remove from inventory after use</span>
                </label>

                {(interaction?.collectTargetAction ?? "openModal") === "giveCollectible" ? (
                  <>
                    <ImagePicker
                      key={`reward-${selectedSpriteId}-${selectedInfoEditorStage}`}
                      label="Reward Image"
                      value={interaction?.collectTargetCollectibleSrc}
                      options={layoutInfoImageOptions}
                      emptyLabel="Select image..."
                      onChange={(src) => onInteractionUpdate({ collectTargetCollectibleSrc: src })}
                    />

                    <label className="layout-panel__field">
                      <span className="layout-panel__label">Reward Label</span>
                      <input
                        className="layout-panel__input"
                        type="text"
                        value={interaction?.collectTargetCollectibleLabel ?? ""}
                        placeholder="e.g. Golden Key"
                        onChange={(e) =>
                          onInteractionUpdate({
                            collectTargetCollectibleLabel: e.target.value || undefined,
                          })
                        }
                      />
                    </label>

                    <p className="layout-panel__hint" style={{ marginTop: 8 }}>
                      Bu reward item başka bir objeyle de kullanılabilir:
                    </p>

                    <ImagePicker
                      key={`reward-target-${selectedSpriteId}`}
                      label="Reward → Target Object"
                      value={interaction?.rewardTargetObjectId}
                      options={targetOptions.map((s) => s.id)}
                      emptyLabel="None"
                      getPreview={getSpriteThumbnail}
                      getName={getSpriteName}
                      onChange={(id) => onInteractionUpdate({ rewardTargetObjectId: id })}
                    />

                    {interaction?.rewardTargetObjectId ? (
                      <>
                        <label className="layout-panel__field">
                          <span className="layout-panel__label">Reward → Action</span>
                          <select
                            className="layout-panel__select"
                            value={interaction?.rewardTargetAction ?? "openModal"}
                            onChange={(e) =>
                              onInteractionUpdate({
                                rewardTargetAction: e.target.value as "openModal" | "giveCollectible",
                              })
                            }
                          >
                            <option value="openModal">Open modal on target</option>
                            <option value="giveCollectible">Give another item</option>
                          </select>
                        </label>

                        <label className="layout-panel__field">
                          <input
                            type="checkbox"
                            checked={interaction?.rewardConsumeOnUse ?? false}
                            onChange={(e) =>
                              onInteractionUpdate({ rewardConsumeOnUse: e.target.checked || undefined })
                            }
                          />
                          <span className="layout-panel__label">Remove from inventory after use</span>
                        </label>
                      </>
                    ) : null}
                  </>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        {/* ── Content tab ── */}
        {activeTab === "content" ? (
          <div>
            {/* Stage tabs: Normal | Updated | Final */}
            <div className="layout-info-editor__tabs">
              {INFO_MODAL_STAGE_ORDER.map((stageId) => (
                <button
                  key={stageId}
                  type="button"
                  className={`layout-info-editor__tab${selectedInfoEditorStage === stageId ? " is-active" : ""}`}
                  onClick={() => onStageChange(stageId)}
                >
                  {stageId.charAt(0).toUpperCase() + stageId.slice(1)}
                </button>
              ))}
            </div>

            <label className="layout-panel__field">
              <span className="layout-panel__label">Title</span>
              <input
                className="layout-panel__input"
                type="text"
                value={selectedInfoEditorStageConfig.title ?? ""}
                onChange={(e) =>
                  onStageUpdate(selectedInfoEditorStage, { title: e.target.value || undefined })
                }
                placeholder="Modal title"
              />
            </label>

            <label className="layout-panel__field">
              <span className="layout-panel__label">Text</span>
              <textarea
                className="layout-panel__textarea"
                rows={6}
                value={selectedInfoEditorStageConfig.text ?? ""}
                onChange={(e) =>
                  onStageUpdate(selectedInfoEditorStage, { text: e.target.value || undefined })
                }
                placeholder="Modal description text"
              />
            </label>

            <ImagePicker
              key={`image-${selectedSpriteId}-${selectedInfoEditorStage}`}
              label="Image"
              value={selectedInfoEditorStageConfig.imageSrc}
              options={layoutInfoImageOptions}
              emptyLabel="No image"
              onChange={(src) => onStageUpdate(selectedInfoEditorStage, { imageSrc: src })}
            />

            {selectedInfoEditorStage === "normal" ? (
              <ImagePicker
                key={`second-${selectedSpriteId}-${selectedInfoEditorStage}`}
                label="Second Image"
                value={selectedInfoEditorStageConfig.secondImageSrc}
                options={layoutInfoImageOptions}
                emptyLabel="No second image"
                onChange={(src) => onStageUpdate("normal", { secondImageSrc: src })}
              />
            ) : null}

            <label className="layout-panel__field">
              <span className="layout-panel__label">Upload Image</span>
              <input
                className="layout-panel__input"
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                onChange={onImageUpload}
              />
              <span className="layout-info-editor__hint">
                {isUploadingInfoImage
                  ? "Uploading and converting to webp..."
                  : "Choose any image file. It will be copied into the project and converted to webp automatically."}
              </span>
            </label>

            <label className="layout-panel__toggle">
              <input
                type="checkbox"
                checked={selectedInfoEditorStageConfig.inputEnabled ?? false}
                onChange={(e) =>
                  onStageUpdate(selectedInfoEditorStage, { inputEnabled: e.target.checked || undefined })
                }
              />
              <span>User Input</span>
            </label>

            {selectedInfoEditorStageConfig.inputEnabled ? (
              <>
                <label className="layout-panel__field">
                  <span className="layout-panel__label">Input Placeholder</span>
                  <input
                    className="layout-panel__input"
                    type="text"
                    value={selectedInfoEditorStageConfig.inputPlaceholder ?? ""}
                    onChange={(e) =>
                      onStageUpdate(selectedInfoEditorStage, { inputPlaceholder: e.target.value || undefined })
                    }
                    placeholder="Type the answer..."
                  />
                </label>

                <label className="layout-panel__field">
                  <span className="layout-panel__label">Correct Answer</span>
                  <input
                    className="layout-panel__input"
                    type="text"
                    value={selectedInfoEditorStageConfig.correctAnswer ?? ""}
                    onChange={(e) =>
                      onStageUpdate(selectedInfoEditorStage, { correctAnswer: e.target.value || undefined })
                    }
                    placeholder="Expected answer"
                  />
                  <span className="layout-info-editor__hint">Exactly four digits (e.g. 1987) shows a wheel lock.</span>
                </label>
              </>
            ) : null}

            {selectedInfoEditorStage === "final" ? (
              <>
                <div className="layout-info-editor__divider" />
                <p className="layout-info-editor__section-label">Collectible Item</p>

                <ImagePicker
                  key={`collectible-${selectedSpriteId}-${selectedInfoEditorStage}`}
                  label="Collectible Image"
                  value={selectedInfoEditorStageConfig.collectibleSrc}
                  options={layoutInfoImageOptions}
                  emptyLabel="No collectible"
                  onChange={(src) => onStageUpdate("final", { collectibleSrc: src })}
                />

                <label className="layout-panel__field">
                  <span className="layout-panel__label">Upload Collectible</span>
                  <input
                    className="layout-panel__input"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={onCollectibleImageUpload}
                  />
                  <span className="layout-info-editor__hint">
                    {isUploadingCollectibleImage ? "Uploading..." : "Upload the collectible icon image."}
                  </span>
                </label>

                <label className="layout-panel__field">
                  <span className="layout-panel__label">Collectible Label</span>
                  <input
                    className="layout-panel__input"
                    type="text"
                    value={selectedInfoEditorStageConfig.collectibleLabel ?? ""}
                    onChange={(e) =>
                      onStageUpdate("final", { collectibleLabel: e.target.value || undefined })
                    }
                    placeholder="Item name"
                  />
                </label>

                <ImagePicker
                  key={`finish-${selectedSpriteId}-${selectedInfoEditorStage}`}
                  label="Finish Image"
                  value={selectedInfoEditorStageConfig.collectibleFinishImageSrc}
                  options={layoutInfoImageOptions}
                  emptyLabel="No finish image"
                  onChange={(src) => onStageUpdate("final", { collectibleFinishImageSrc: src })}
                />
                <span className="layout-info-editor__hint">
                  Collect edildikten sonra gösterilecek görsel
                </span>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
