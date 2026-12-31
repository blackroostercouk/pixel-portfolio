"use client";

import { useEffect, useState, type ReactNode } from "react";

export type InspectImage = { src: string; alt: string; visible: boolean };

type Props = {
  images: InspectImage[];
  title: string;
  text?: string;
  /** What a click on the object does; without it the object is only looked at. */
  hint?: string;
  onObjectClick?: () => void;
  onClose: () => void;
  children?: ReactNode;
};

const TYPE_MS = 22;

/** The text appears letter by letter; the rest is laid out hidden so nothing jumps. */
function TypedText({ text }: { text: string }) {
  const [length, setLength] = useState(0);

  useEffect(() => {
    if (length >= text.length) return;
    const timer = setTimeout(() => setLength(length + 1), TYPE_MS);
    return () => clearTimeout(timer);
  }, [length, text]);

  return (
    <p className="inspect__text" onClick={() => setLength(text.length)} aria-label={text}>
      <span aria-hidden="true">{text.slice(0, length)}</span>
      <span aria-hidden="true" style={{ visibility: "hidden" }}>{text.slice(length)}</span>
    </p>
  );
}

/** An object held up close: the world dims and there is nothing but the thing itself. */
export function InspectView({ images, title, text, hint, onObjectClick, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="inspect" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <button type="button" className="inspect__close" aria-label="Put it down" onClick={onClose}>
        ×
      </button>

      <div className="inspect__stage" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          className={`inspect__object${onObjectClick ? " is-interactive" : ""}`}
          onClick={onObjectClick}
          aria-label={hint ?? title}
        >
          {images.map((image) => (
            <img
              key={image.src}
              className={image.visible ? "is-visible" : ""}
              src={image.src}
              alt={image.visible ? image.alt : ""}
              draggable={false}
            />
          ))}
        </button>

        <h2 className="inspect__title font-pixel">{title}</h2>
        {text ? <TypedText key={text} text={text} /> : null}
        {children}
        {hint ? <p className="inspect__hint font-pixel">{hint}</p> : null}
      </div>

      <div className="scene-grain" aria-hidden="true" />
    </div>
  );
}
