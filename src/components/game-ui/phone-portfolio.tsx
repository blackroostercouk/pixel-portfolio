"use client";

import { useEffect, useRef, useState } from "react";
import { GlassRaindrops } from "@/components/game-ui/glass-raindrops";
import { PORTFOLIO_CREDITS, type PortfolioWork } from "@/lib/game/portfolio";
import { ditherCanvas } from "@/lib/game/ui/dither-canvas";

// hand-lift.webp: the phone turning towards the viewer, 36 frames on a 6×6 grid.
const SHEET_SRC = "/assets/ui/phone/hand-lift.webp";
// The last frame again in high resolution; the screen is laid over it.
const STILL_SRC = "/assets/ui/phone/hand-phone.webp";
const FRAME = { width: 522, height: 508, columns: 6, count: 36 };
const OPEN_FRAME_MS = 40;
// 36 frames = 1080ms; globals.css slides the hand away over the last 420ms of it.
const CLOSE_FRAME_MS = 30;
const STILL = { width: 1672, height: 941 };
// Film grain over the whole view, 0 (off) to 1.
const GRAIN_STRENGTH = 0.08;

type Phase = "loading" | "lifting" | "open" | "lowering";

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

type Props = { isRaining: boolean; onClose: () => void };

/** The character's hand lifting a phone that lists the portfolio. */
export function PhonePortfolio({ isRaining, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [works, setWorks] = useState<PortfolioWork[] | null>(null);
  const [filter, setFilter] = useState("All");
  const [openWorkId, setOpenWorkId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLCanvasElement>(null);
  const sheetRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/portfolio")
      .then((response) => response.json())
      .then((body: { works?: PortfolioWork[] }) => isMounted && setWorks(body.works ?? []))
      .catch(() => isMounted && setWorks([]));
    Promise.all([loadImage(SHEET_SRC), loadImage(STILL_SRC)])
      .then(([sheet, still]) => {
        if (!isMounted) return;
        const context = stillRef.current?.getContext("2d");
        if (context) {
          context.clearRect(0, 0, STILL.width, STILL.height);
          context.drawImage(still, 0, 0);
          ditherCanvas(context, 2);
        }
        sheetRef.current = sheet;
        setPhase(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "open" : "lifting");
      })
      .catch(() => isMounted && setPhase("open"));
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "lifting" && phase !== "lowering") return;
    const context = canvasRef.current?.getContext("2d", { willReadFrequently: true });
    const sheet = sheetRef.current;
    const isLifting = phase === "lifting";
    const frameMs = isLifting ? OPEN_FRAME_MS : CLOSE_FRAME_MS;
    let request = 0;
    let start: number | null = null;
    const draw = (now: number) => {
      start ??= now;
      const step = Math.floor((now - start) / frameMs);
      if (step >= FRAME.count || !context || !sheet) {
        if (isLifting) setPhase("open");
        else onClose();
        return;
      }
      const index = isLifting ? step : FRAME.count - 1 - step;
      context.clearRect(0, 0, FRAME.width, FRAME.height);
      context.drawImage(
        sheet,
        (index % FRAME.columns) * FRAME.width,
        Math.floor(index / FRAME.columns) * FRAME.height,
        FRAME.width,
        FRAME.height,
        0,
        0,
        FRAME.width,
        FRAME.height,
      );
      // The frames are shown about twice their size, so one pixel matches the still's two.
      ditherCanvas(context, 1);
      request = requestAnimationFrame(draw);
    };
    request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, [phase, onClose]);

  const close = () => (sheetRef.current ? setPhase("lowering") : onClose());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (openWorkId) setOpenWorkId(null);
      else close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const categories = [...new Set((works ?? []).map((work) => work.category.trim()).filter(Boolean))];
  const activeFilter = categories.includes(filter) ? filter : "All";
  const visible = (works ?? []).filter((work) => activeFilter === "All" || work.category.trim() === activeFilter);
  const openWork = works?.find((work) => work.id === openWorkId);
  const credits = PORTFOLIO_CREDITS.filter(({ key }) => openWork?.[key]?.trim());

  return (
    <div className={`phone-portfolio is-${phase}`} role="dialog" aria-modal="true" aria-label="Selected work">
      <div className="phone-portfolio__backdrop" onClick={close} />
      <div className="phone-portfolio__stage">
        <canvas ref={canvasRef} className="phone-portfolio__lift" width={FRAME.width} height={FRAME.height} />
        <canvas ref={stillRef} className="phone-portfolio__still" width={STILL.width} height={STILL.height} />

        <div className="phone-portfolio__screen" inert={phase !== "open"}>
          {openWork ? (
            <div key={openWork.id} className="phone-portfolio__scroll">
              {openWork.image ? <img className="phone-portfolio__hero" src={openWork.image} alt="" /> : null}
              <h2 className="phone-portfolio__title">{openWork.title}</h2>
              <p className="phone-portfolio__category">{openWork.category}</p>
              <p className="phone-portfolio__description">{openWork.description}</p>
              {/^https?:\/\//i.test(openWork.url) ? (
                <a className="phone-portfolio__button" href={openWork.url} target="_blank" rel="noopener noreferrer">
                  Visit project
                  <img className="is-forward" src="/assets/ui/phone/icon-arrow.webp" alt="" />
                </a>
              ) : null}
              {openWork.about?.trim() ? (
                <>
                  <h3 className="phone-portfolio__heading">About</h3>
                  <p className="phone-portfolio__description">{openWork.about}</p>
                </>
              ) : null}
              {credits.length > 0 ? (
                <>
                  <h3 className="phone-portfolio__heading">Credits</h3>
                  <dl className="phone-portfolio__credits">
                    {credits.map(({ key, label }) => (
                      <div key={key}>
                        <dt>{label}</dt>
                        <dd>{openWork[key]}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : null}
            </div>
          ) : (
            <>
              <div className="phone-portfolio__crest" aria-hidden="true">
                <i />
                <img src="/assets/ui/phone/icon-archive.webp" alt="" />
                <i />
              </div>
              <h2 className="phone-portfolio__title">Selected work</h2>
              {categories.length > 0 ? (
                <div className="phone-portfolio__filters">
                  {["All", ...categories].map((name) => (
                    <button
                      key={name}
                      type="button"
                      className={`phone-portfolio__filter${name === activeFilter ? " is-active" : ""}`}
                      aria-pressed={name === activeFilter}
                      onClick={() => setFilter(name)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="phone-portfolio__scroll">
                {visible.map((work) => (
                  <button key={work.id} type="button" className="phone-portfolio__card" onClick={() => setOpenWorkId(work.id)}>
                    {work.image ? <img src={work.image} alt="" /> : <span />}
                    <span className="phone-portfolio__card-text">
                      <strong>{work.title || "Untitled"}</strong>
                      <em>{work.category}</em>
                    </span>
                    <img className="phone-portfolio__chevron" src="/assets/ui/phone/icon-chevron.webp" alt="" />
                  </button>
                ))}
                {works === null ? <p className="phone-portfolio__description">Loading...</p> : null}
                {works?.length === 0 ? <p className="phone-portfolio__description">No work added yet.</p> : null}
              </div>
            </>
          )}

          <button type="button" className="phone-portfolio__button" onClick={openWork ? () => setOpenWorkId(null) : close}>
            <img src="/assets/ui/phone/icon-arrow.webp" alt="" />
            {openWork ? "All work" : "Back to world"}
          </button>
        </div>
        {isRaining && (phase === "open" || phase === "lowering") ? <GlassRaindrops /> : null}
      </div>

      <div className="scene-grain" aria-hidden="true" style={{ opacity: GRAIN_STRENGTH }} />
    </div>
  );
}
