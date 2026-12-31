"use client";

import { DigitLock, isDigitLockAnswer } from "@/components/game-ui/digit-lock";
import { InspectView, type InspectImage } from "@/components/game-ui/inspect-view";
import type { SceneInfoModalStageConfig, SceneInfoModalStageId } from "@/lib/game/types";
import type { ActiveLayoutInfoModal } from "@/lib/game/hooks/use-info-modal";

type Props = {
  activeLayoutInfoModal: ActiveLayoutInfoModal | null;
  activeLayoutInfoStage: SceneInfoModalStageConfig | undefined;
  activeLayoutInfoStageId: SceneInfoModalStageId;
  activeLayoutInfoUsesWindow: boolean;
  activeLayoutInfoPortraitSrc: string;
  activeLayoutInfoHasAlternateImage: boolean;
  activeLayoutInfoHasFinalStage: boolean;
  activeLayoutInfoHasCollectible: boolean;
  activeLayoutInfoIsCollected: boolean;
  activeLayoutInfoModalFlipped: boolean;
  activeLayoutInfoInputValue: string;
  onClose: () => void;
  onPreviewClick: () => void;
  onInputChange: (value: string) => void;
  onInputSubmit: () => void;
};

export function LayoutInfoModal({
  activeLayoutInfoModal,
  activeLayoutInfoStage,
  activeLayoutInfoUsesWindow,
  activeLayoutInfoPortraitSrc,
  activeLayoutInfoHasAlternateImage,
  activeLayoutInfoHasFinalStage,
  activeLayoutInfoHasCollectible,
  activeLayoutInfoIsCollected,
  activeLayoutInfoModalFlipped,
  activeLayoutInfoInputValue,
  onClose,
  onPreviewClick,
  onInputChange,
  onInputSubmit,
}: Props) {
  if (!activeLayoutInfoModal || !activeLayoutInfoStage) return null;
  if (!activeLayoutInfoModal.interaction.hasInfo) return null;

  const stage = activeLayoutInfoStage;

  if (activeLayoutInfoUsesWindow) {
    return (
      <div className="item-info-modal-backdrop" onClick={onClose}>
      <div
        className="info-window-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="layout-info-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="info-window-modal__close"
          aria-label="Close object details"
          onClick={onClose}
        />

        <img
          className="info-window-modal__frame"
          src="/assets/ui/info_window.png"
          alt=""
          aria-hidden="true"
        />

        <div className="info-window-modal__speech">
          {activeLayoutInfoStage.text ? (
            <p className="info-window-modal__speech-text">{activeLayoutInfoStage.text}</p>
          ) : null}
        </div>

        <div className="info-window-modal__portrait">
          <img
            className="info-window-modal__portrait-image"
            src={activeLayoutInfoPortraitSrc}
            alt={activeLayoutInfoStage.title ?? "Character portrait"}
          />
        </div>

        <div className="info-window-modal__body">
          {activeLayoutInfoStage.title ? (
            <h2
              id="layout-info-modal-title"
              className="info-window-modal__title font-pixel"
            >
              {activeLayoutInfoStage.title}
            </h2>
          ) : null}

          {activeLayoutInfoStage.bodyText ? (
            <div className="info-window-modal__scroll">
              <p className="info-window-modal__body-text">{activeLayoutInfoStage.bodyText}</p>
            </div>
          ) : null}

          {activeLayoutInfoStage.inputEnabled ? (
            <div className="layout-runtime-input info-window-modal__input">
              {isDigitLockAnswer(activeLayoutInfoStage.correctAnswer) ? (
                <DigitLock value={activeLayoutInfoInputValue} onChange={onInputChange} />
              ) : (
                <input
                  className="layout-runtime-input__field"
                  type="text"
                  value={activeLayoutInfoInputValue}
                  onChange={(e) => onInputChange(e.target.value)}
                  placeholder={activeLayoutInfoStage.inputPlaceholder ?? "Type your answer..."}
                />
              )}
              <button
                type="button"
                className="layout-runtime-input__submit font-pixel"
                onClick={onInputSubmit}
              >
                Submit
              </button>
            </div>
          ) : null}
        </div>
      </div>
      </div>
    );
  }

  const title = stage.title ?? "Info";
  const collected = activeLayoutInfoIsCollected && Boolean(stage.collectibleFinishImageSrc);
  const canCollect = activeLayoutInfoHasCollectible && !activeLayoutInfoIsCollected;
  const images: InspectImage[] = [];
  if (stage.imageSrc) {
    images.push({ src: stage.imageSrc, alt: title, visible: !collected && !activeLayoutInfoModalFlipped });
  }
  if (stage.secondImageSrc) {
    images.push({ src: stage.secondImageSrc, alt: `${title}, other side`, visible: activeLayoutInfoModalFlipped });
  }
  if (stage.collectibleFinishImageSrc) {
    images.push({ src: stage.collectibleFinishImageSrc, alt: title, visible: collected });
  }
  const hint = activeLayoutInfoHasAlternateImage
    ? "Click to turn it over"
    : activeLayoutInfoHasFinalStage
      ? "Click to look closer"
      : canCollect
        ? `Click to take ${stage.collectibleLabel ?? "it"}`
        : undefined;

  return (
    <InspectView
      images={images}
      title={title}
      text={stage.text}
      hint={hint}
      onObjectClick={hint ? onPreviewClick : undefined}
      onClose={onClose}
    >
      {stage.inputEnabled ? (
        <div className="layout-runtime-input">
          {isDigitLockAnswer(stage.correctAnswer) ? (
            <DigitLock value={activeLayoutInfoInputValue} onChange={onInputChange} />
          ) : (
            <input
              className="layout-runtime-input__field"
              type="text"
              value={activeLayoutInfoInputValue}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder={stage.inputPlaceholder ?? "Type your answer..."}
            />
          )}
          <button type="button" className="layout-runtime-input__submit font-pixel" onClick={onInputSubmit}>
            Submit
          </button>
        </div>
      ) : null}
    </InspectView>
  );
}
