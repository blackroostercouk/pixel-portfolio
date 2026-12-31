"use client";

import { useEffect, useState } from "react";
import { EditorModal } from "@/components/game-ui/editor-modal";
import { PORTFOLIO_CREDITS, type PortfolioWork } from "@/lib/game/portfolio";
import { supabase } from "@/lib/supabase/client";

export function PortfolioEditor({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState<PortfolioWork[]>([]);
  const [status, setStatus] = useState("Loading...");
  const [isBusy, setIsBusy] = useState(false);
  // Nothing can be saved before the list has arrived, or it would be overwritten.
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/portfolio")
      .then(async (response) => {
        const body = (await response.json()) as { works?: PortfolioWork[] };
        if (!response.ok || !body.works) throw new Error();
        if (!isMounted) return;
        setDraft(body.works);
        setIsLoaded(true);
        setStatus("");
      })
      .catch(() => isMounted && setStatus("Could not load the work list. Close and try again."));
    return () => {
      isMounted = false;
    };
  }, []);

  const update = (id: string, patch: Partial<PortfolioWork>) =>
    setDraft((list) => list.map((work) => (work.id === id ? { ...work, ...patch } : work)));

  const move = (index: number, step: -1 | 1) =>
    setDraft((list) => {
      const next = [...list];
      const [work] = next.splice(index, 1);
      next.splice(index + step, 0, work!);
      return next;
    });

  const upload = async (id: string, file: File | undefined) => {
    if (!file) return;
    setIsBusy(true);
    setStatus("Uploading image...");
    const form = new FormData();
    form.append("file", file);
    const response = await fetch("/api/layout-info-image", { method: "POST", body: form });
    const body = (await response.json().catch(() => ({}))) as { src?: string; error?: string };
    if (body.src) update(id, { image: body.src });
    setStatus(body.src ? "Image added. Remember to save." : `Upload failed: ${body.error ?? response.status}`);
    setIsBusy(false);
  };

  const save = async () => {
    setIsBusy(true);
    setStatus("Saving...");
    const { data } = await supabase.auth.getSession();
    const response = await fetch("/api/portfolio", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${data.session?.access_token ?? ""}`,
      },
      body: JSON.stringify({ works: draft }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    setStatus(response.ok ? "Saved." : `Save failed: ${body.error ?? response.status}`);
    setIsBusy(false);
  };

  const field = (
    work: PortfolioWork,
    key: "title" | "category" | "url" | (typeof PORTFOLIO_CREDITS)[number]["key"],
    label: string,
    placeholder: string,
  ) => (
    <label className="layout-panel__field">
      <span className="layout-panel__label">{label}</span>
      <input
        className="layout-panel__input layout-panel__input--text"
        value={work[key] ?? ""}
        placeholder={placeholder}
        onChange={(e) => update(work.id, { [key]: e.target.value })}
      />
    </label>
  );

  return (
    <EditorModal title="Selected Work" onClose={onClose}>
      {draft.map((work, index) => (
        <div key={work.id} className="portfolio-editor__work">
          {field(work, "title", "Title", "Varden Club")}
          {field(work, "category", "Category", "Shopify")}
          {field(work, "url", "Link", "https://")}
          <label className="layout-panel__field">
            <span className="layout-panel__label">Description</span>
            <textarea
              className="layout-panel__input layout-panel__input--text"
              rows={3}
              value={work.description}
              onChange={(e) => update(work.id, { description: e.target.value })}
            />
          </label>
          <label className="layout-panel__field">
            <span className="layout-panel__label">About</span>
            <textarea
              className="layout-panel__input layout-panel__input--text"
              rows={6}
              value={work.about ?? ""}
              onChange={(e) => update(work.id, { about: e.target.value })}
            />
          </label>
          {PORTFOLIO_CREDITS.map(({ key, label, placeholder }) => (
            <div key={key}>{field(work, key, label, placeholder)}</div>
          ))}
          <label className="layout-panel__field">
            <span className="layout-panel__label">Image</span>
            {work.image ? <img className="portfolio-editor__image" src={work.image} alt="" /> : null}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              disabled={isBusy}
              onChange={(e) => void upload(work.id, e.target.files?.[0])}
            />
          </label>
          <div className="portfolio-editor__row">
            <button type="button" className="layout-info-editor__close" disabled={index === 0} onClick={() => move(index, -1)}>
              Move Up
            </button>
            <button type="button" className="layout-info-editor__close" disabled={index === draft.length - 1} onClick={() => move(index, 1)}>
              Move Down
            </button>
            <button
              type="button"
              className="layout-info-editor__close"
              onClick={() => setDraft((list) => list.filter((item) => item.id !== work.id))}
            >
              Delete
            </button>
          </div>
        </div>
      ))}

      <div className="portfolio-editor__row">
        <button
          type="button"
          className="layout-info-editor__close"
          disabled={!isLoaded}
          onClick={() =>
            setDraft((list) => [
              ...list,
              { id: `work-${Date.now()}`, title: "", category: "", image: "", url: "", description: "" },
            ])
          }
        >
          + Add Work
        </button>
        <button type="button" className="layout-info-editor__close" disabled={isBusy || !isLoaded} onClick={() => void save()}>
          Save
        </button>
        <span role="status">{status}</span>
      </div>
    </EditorModal>
  );
}
