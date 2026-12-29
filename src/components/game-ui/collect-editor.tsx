"use client";

import { useState, type ChangeEvent } from "react";
import { ImagePicker, ItemPicker } from "@/components/game-ui/image-picker";
import type { SceneSpriteInteractionConfig, LayoutSpriteSnapshot, CollectibleItemDefinition } from "@/lib/game/types";
import type { RefObject } from "react";
import type { PixelSceneController } from "@/lib/game/pixel-scene-controller";

const NONE_VALUE = "__none__";
type Tab = "item" | "usage";

type Props = {
  isOpen: boolean;
  interaction: SceneSpriteInteractionConfig | null | undefined;
  selectedSpriteId: string | null;
  allLayoutSprites: LayoutSpriteSnapshot[];
  layoutInfoImageOptions: string[];
  isUploadingCollectIcon: boolean;
  collectibleItems: CollectibleItemDefinition[];
  controllerRef: RefObject<PixelSceneController | null>;
  onClose: () => void;
  onCollectIconUpload: (event: ChangeEvent<HTMLInputElement>) => void;
};

export function CollectEditor({
  isOpen,
  interaction,
  selectedSpriteId,
  allLayoutSprites,
  layoutInfoImageOptions,
  isUploadingCollectIcon,
  collectibleItems,
  controllerRef,
  onClose,
  onCollectIconUpload,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("item");

  if (!isOpen || !interaction?.clickable || !interaction?.collectible) return null;

  const targetOptions = allLayoutSprites.filter((s) => s.id !== selectedSpriteId);
  const getSpriteName = (id: string) =>
    targetOptions.find((s) => s.id === id)?.interaction?.infoTitle ?? id;
  const getSpriteThumbnail = (id: string) => controllerRef.current?.getLayoutSpriteThumbnail(id);
  const updateInteraction = (patch: Partial<SceneSpriteInteractionConfig>) =>
    controllerRef.current?.updateSelectedLayoutSpriteInteraction(patch);

  return (
    <div className="layout-info-editor-backdrop" onClick={onClose}>
      <div className="layout-info-editor font-pixel" onClick={(e) => e.stopPropagation()}>
        <div className="layout-info-editor__header">
          <h2 className="layout-info-editor__title">Collect Item</h2>
          <button type="button" className="layout-info-editor__close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="layout-info-editor__tabs">
          <button
            type="button"
            className={`layout-info-editor__tab${activeTab === "item" ? " is-active" : ""}`}
            onClick={() => setActiveTab("item")}
          >
            Item
          </button>
          <button
            type="button"
            className={`layout-info-editor__tab${activeTab === "usage" ? " is-active" : ""}`}
            onClick={() => setActiveTab("usage")}
          >
            Usage
          </button>
        </div>

        <div className="layout-info-editor__body">
          {activeTab === "item" ? (
            <>
              <label className="layout-panel__field">
                <span className="layout-panel__label">Item Name</span>
                <input
                  className="layout-panel__input"
                  type="text"
                  value={interaction?.collectLabel ?? ""}
                  placeholder="e.g. Magic Key"
                  onChange={(e) =>
                    controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                      collectLabel: e.target.value || undefined,
                    })
                  }
                />
              </label>

              <label className="layout-panel__field">
                <span className="layout-panel__label">Item Icon</span>
                <select
                  className="layout-panel__input"
                  value={interaction?.collectIconSrc ?? NONE_VALUE}
                  onChange={(e) =>
                    controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                      collectIconSrc: e.target.value === NONE_VALUE ? undefined : e.target.value,
                    })
                  }
                >
                  <option value={NONE_VALUE}>Use sprite image</option>
                  {layoutInfoImageOptions.map((src) => (
                    <option key={src} value={src}>
                      {src.split("/").pop()}
                    </option>
                  ))}
                </select>
              </label>

              {interaction?.collectIconSrc ? (
                <div className="layout-info-editor__preview">
                  <img
                    src={interaction.collectIconSrc}
                    alt="collect icon preview"
                    style={{ maxWidth: "80px", maxHeight: "80px", imageRendering: "pixelated" }}
                  />
                </div>
              ) : null}

              <label className="layout-panel__field">
                <span className="layout-panel__label">Upload Icon</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={onCollectIconUpload}
                  disabled={isUploadingCollectIcon}
                />
                {isUploadingCollectIcon ? (
                  <span className="layout-panel__hint">Uploading...</span>
                ) : null}
              </label>
            </>
          ) : (
            <>
              <p className="layout-panel__hint">
                Bu item seçiliyken hangi objeye tıklanınca aksiyon tetiklensin?
              </p>

              <ImagePicker
                key={`target-${selectedSpriteId}`}
                label="Target Object"
                value={interaction?.collectTargetObjectId}
                options={targetOptions.map((s) => s.id)}
                emptyLabel="None"
                getPreview={getSpriteThumbnail}
                getName={getSpriteName}
                onChange={(id) => updateInteraction({ collectTargetObjectId: id })}
              />

              {interaction?.collectTargetObjectId ? (
                <>
                  <label className="layout-panel__field">
                    <span className="layout-panel__label">Action</span>
                    <select
                      className="layout-panel__input"
                      value={interaction?.collectTargetAction ?? "openModal"}
                      onChange={(e) =>
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({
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
                        controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                          collectConsumeOnUse: e.target.checked || undefined,
                        })
                      }
                    />
                    <span className="layout-panel__label">Remove from inventory after use</span>
                  </label>

                  {(interaction?.collectTargetAction ?? "openModal") === "giveCollectible" ? (
                    <>
                      {collectibleItems.length > 0 ? (
                        <ItemPicker
                          key={`reward-item-${selectedSpriteId}`}
                          label="Reward from Registry"
                          value={interaction?.rewardCollectibleItemId}
                          items={collectibleItems}
                          emptyLabel="Manual (below)"
                          onChange={(id) => updateInteraction({ rewardCollectibleItemId: id })}
                        />
                      ) : null}

                      <ImagePicker
                        key={`reward-image-${selectedSpriteId}`}
                        label="Reward Image"
                        value={interaction?.collectTargetCollectibleSrc}
                        options={layoutInfoImageOptions}
                        emptyLabel="Select image..."
                        onChange={(src) => updateInteraction({ collectTargetCollectibleSrc: src })}
                      />

                      <label className="layout-panel__field">
                        <span className="layout-panel__label">Reward Label</span>
                        <input
                          className="layout-panel__input"
                          type="text"
                          value={interaction?.collectTargetCollectibleLabel ?? ""}
                          placeholder="e.g. Golden Key"
                          onChange={(e) =>
                            controllerRef.current?.updateSelectedLayoutSpriteInteraction({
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
                        onChange={(id) => updateInteraction({ rewardTargetObjectId: id })}
                      />

                      {interaction?.rewardTargetObjectId ? (
                        <>
                          <label className="layout-panel__field">
                            <span className="layout-panel__label">Reward → Action</span>
                            <select
                              className="layout-panel__input"
                              value={interaction?.rewardTargetAction ?? "openModal"}
                              onChange={(e) =>
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({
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
                                controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                  rewardConsumeOnUse: e.target.checked || undefined,
                                })
                              }
                            />
                            <span className="layout-panel__label">Remove from inventory after use</span>
                          </label>

                          {(interaction?.rewardTargetAction ?? "openModal") === "giveCollectible" ? (
                            <>
                              <label className="layout-panel__field">
                                <span className="layout-panel__label">Reward → Give Image</span>
                                <select
                                  className="layout-panel__input"
                                  value={interaction?.rewardTargetCollectibleSrc ?? NONE_VALUE}
                                  onChange={(e) =>
                                    controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                      rewardTargetCollectibleSrc: e.target.value === NONE_VALUE ? undefined : e.target.value,
                                    })
                                  }
                                >
                                  <option value={NONE_VALUE}>Select image...</option>
                                  {layoutInfoImageOptions.map((src) => (
                                    <option key={src} value={src}>
                                      {src.split("/").pop()}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="layout-panel__field">
                                <span className="layout-panel__label">Reward → Give Label</span>
                                <input
                                  className="layout-panel__input"
                                  type="text"
                                  value={interaction?.rewardTargetCollectibleLabel ?? ""}
                                  placeholder="e.g. Silver Badge"
                                  onChange={(e) =>
                                    controllerRef.current?.updateSelectedLayoutSpriteInteraction({
                                      rewardTargetCollectibleLabel: e.target.value || undefined,
                                    })
                                  }
                                />
                              </label>
                            </>
                          ) : null}
                        </>
                      ) : null}
                    </>
                  ) : null}
                </>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
