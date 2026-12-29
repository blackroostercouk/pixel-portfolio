"use client";

import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

// A wide window for editor forms that do not fit in the narrow layout panel.
export function EditorModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="layout-info-editor-backdrop editor-modal" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="layout-info-editor editor-modal__window font-pixel"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // Keep typing and arrows away from the scene's own shortcuts.
          if (e.key !== "Escape") e.stopPropagation();
        }}
      >
        <div className="layout-info-editor__header">
          <h2 className="layout-info-editor__title">{title}</h2>
          <button type="button" className="layout-info-editor__close" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
