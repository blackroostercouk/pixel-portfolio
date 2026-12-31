"use client";

import { useEffect, useRef } from "react";

// Sizes are fractions of the glass width, so drops look the same on any screen.
const LANDINGS_PER_SECOND = 7;
const MAX_BEADS = 140;
const RUNNER_EVERY_MS = 1800;
const SHAPES = 10;
const MIST_DOTS = 130;
// How strongly the water shows as a whole, 0 to 1.
const WATER_OPACITY = 0.62;

type Bead = { x: number; y: number; r: number; age: number; life: number; shape: number };
type Runner = { x: number; y: number; r: number; speed: number; wait: number; trail: number; shape: number; path: { x: number; y: number; age: number }[] };

const random = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * One drop of water, drawn once and then stamped. No two are quite round; each
 * casts a soft shadow, is shaded at the top and gathers light at the bottom.
 */
function makeDropImage() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;

  const points = 14;
  const wobble = Array.from({ length: points }, () => random(0.9, 1.08));
  const outline = new Path2D();
  const at = (i: number) => {
    const angle = (i / points) * Math.PI * 2;
    // Gravity makes the lower half a little fuller.
    const radius = 46 * wobble[i % points]! * (1 + 0.07 * Math.sin(angle));
    return { x: 64 + Math.cos(angle) * radius, y: 62 + Math.sin(angle) * radius };
  };
  for (let i = 0; i <= points; i++) {
    const a = at(i);
    const b = at(i + 1);
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (i === 0) outline.moveTo(middle.x, middle.y);
    else outline.quadraticCurveTo(a.x, a.y, middle.x, middle.y);
  }

  c.save();
  c.shadowColor = "rgba(0, 0, 0, 0.4)";
  c.shadowBlur = 9;
  c.shadowOffsetY = 7;
  c.fillStyle = "rgba(20, 30, 40, 0.16)";
  c.fill(outline);
  c.restore();

  c.save();
  c.clip(outline);
  const shade = c.createLinearGradient(0, 16, 0, 112);
  shade.addColorStop(0, "rgba(0, 4, 10, 0.5)");
  shade.addColorStop(0.45, "rgba(30, 45, 60, 0.08)");
  shade.addColorStop(1, "rgba(215, 232, 248, 0.22)");
  c.fillStyle = shade;
  c.fillRect(0, 0, 128, 128);
  // The crescent of light focused through the drop.
  const glow = c.createRadialGradient(68, 94, 2, 66, 88, 40);
  glow.addColorStop(0, "rgba(245, 250, 255, 0.34)");
  glow.addColorStop(1, "rgba(245, 250, 255, 0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  // Water is nearly invisible in the middle and dark only at its edge.
  c.lineWidth = 7;
  c.strokeStyle = "rgba(0, 3, 8, 0.28)";
  c.stroke(outline);
  c.restore();

  c.fillStyle = "rgba(255, 253, 245, 0.55)";
  c.beginPath();
  c.ellipse(47, 40, 8, 5, -0.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(255, 253, 245, 0.3)";
  c.beginPath();
  c.arc(61, 33, 2.5, 0, Math.PI * 2);
  c.fill();
  return canvas;
}

/** Rain landing and running down the phone's glass. */
export function GlassRaindrops() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const drops = Array.from({ length: SHAPES }, makeDropImage);
    const shape = () => Math.floor(Math.random() * SHAPES);
    // The finest spray, too small to move.
    const mist = Array.from({ length: MIST_DOTS }, () => ({ x: Math.random(), y: Math.random(), r: random(0.0015, 0.0038), shape: shape() }));
    const beads: Bead[] = [];
    const runners: Runner[] = [];
    let width = 0;
    let height = 0;
    let previous: number | null = null;
    let elapsedTotal = 0;
    let untilLanding = 0;
    let untilRunner = 900;
    let request = 0;

    const stamp = (image: number, x: number, y: number, rx: number, ry: number, alpha: number) => {
      context.globalAlpha = alpha;
      // The shape fills about 72% of its image; the rest holds the shadow.
      context.drawImage(drops[image]!, (x - rx * 1.39) * width, (y - ry * 1.39) * width, rx * 2.78 * width, ry * 2.78 * width);
    };

    const frame = (now: number) => {
      const elapsed = Math.min(50, now - (previous ?? now));
      previous = now;

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = Math.round(canvas.clientWidth * ratio);
      const nextHeight = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      width = canvas.width;
      height = canvas.height;
      // y is measured in glass widths too, so this is the bottom edge.
      const bottom = height / (width || 1);

      elapsedTotal += elapsed;

      untilLanding -= elapsed;
      while (untilLanding <= 0) {
        untilLanding += random(0.3, 1.9) * (1000 / LANDINGS_PER_SECOND);
        // Mostly small drops, now and then a fat one.
        const r = 0.004 + 0.013 * Math.random() ** 2.6;
        const x = Math.random();
        const y = random(0, bottom);
        const touching = beads.find((bead) => Math.hypot(bead.x - x, bead.y - y) < bead.r + r);
        if (touching) {
          // Two drops that touch become one bigger one.
          touching.r = Math.min(0.022, Math.cbrt(touching.r ** 3 + r ** 3));
          touching.age = 0;
          continue;
        }
        beads.push({ x, y, r, age: 0, life: random(8000, 20000), shape: shape() });
        if (beads.length > MAX_BEADS) beads.shift();
      }

      untilRunner -= elapsed;
      if (untilRunner <= 0) {
        untilRunner = random(0.5, 1.8) * RUNNER_EVERY_MS;
        runners.push({ x: random(0.05, 0.95), y: random(0, bottom * 0.6), r: random(0.013, 0.02), speed: 0, wait: random(300, 1500), trail: 0, shape: shape(), path: [] });
      }

      context.clearRect(0, 0, width, height);

      const gathered = Math.min(1, elapsedTotal / 6000);
      for (const dot of mist) stamp(dot.shape, dot.x, dot.y * bottom, dot.r, dot.r, 0.45 * gathered);

      for (let i = beads.length - 1; i >= 0; i--) {
        const bead = beads[i]!;
        bead.age += elapsed;
        if (bead.age > bead.life) {
          beads.splice(i, 1);
          continue;
        }
        // It hits, spreads for an instant and then pulls itself together.
        const splat = 1 + 0.45 * Math.max(0, 1 - bead.age / 130);
        stamp(bead.shape, bead.x, bead.y, bead.r * splat, bead.r * splat, Math.min(1, bead.age / 60, (bead.life - bead.age) / 4000));
      }

      // A runner sticks, then slides in fits and starts and leaves water behind.
      context.lineCap = "round";
      for (let i = runners.length - 1; i >= 0; i--) {
        const runner = runners[i]!;
        if (runner.wait > 0) {
          runner.wait -= elapsed;
          runner.speed *= 0.82;
        } else {
          runner.speed = Math.min(0.0007, runner.speed + elapsed * 0.0000022);
          if (Math.random() < elapsed / 700) runner.wait = random(60, 600);
        }
        const step = runner.speed * elapsed;
        runner.y += step;
        runner.x += random(-0.35, 0.35) * step;
        runner.trail += step;
        if (step > 0.0008) runner.path.push({ x: runner.x, y: runner.y - runner.r * 0.6, age: 0 });
        if (runner.trail > runner.r * random(1.3, 3.2)) {
          runner.trail = 0;
          beads.push({ x: runner.x + random(-0.005, 0.005), y: runner.y - runner.r * 1.3, r: runner.r * random(0.16, 0.36), age: 130, life: random(3000, 8000), shape: shape() });
          if (beads.length > MAX_BEADS) beads.shift();
        }
        // It picks up the drops in its way.
        for (let j = beads.length - 1; j >= 0; j--) {
          const bead = beads[j]!;
          if (bead.y > runner.y && Math.hypot(bead.x - runner.x, bead.y - runner.y) < runner.r + bead.r) {
            beads.splice(j, 1);
            runner.speed = Math.min(0.0007, runner.speed + 0.00008);
          }
        }

        // The wet streak behind it, drying from the far end.
        runner.path = runner.path.filter((point) => (point.age += elapsed) < 1600);
        context.globalAlpha = 1;
        for (let p = 1; p < runner.path.length; p++) {
          const from = runner.path[p - 1]!;
          const to = runner.path[p]!;
          const fade = 1 - to.age / 1600;
          context.strokeStyle = `rgba(205, 225, 245, ${0.08 * fade})`;
          context.lineWidth = runner.r * 0.9 * fade * width;
          context.beginPath();
          context.moveTo(from.x * width, from.y * width);
          context.lineTo(to.x * width, to.y * width);
          context.stroke();
        }

        if (runner.y > bottom + runner.r * 2) {
          runners.splice(i, 1);
          continue;
        }
        const stretch = 1.1 + Math.min(0.45, runner.speed * 800);
        stamp(runner.shape, runner.x, runner.y, runner.r * 0.92, runner.r * stretch, 1);
      }
      context.globalAlpha = 1;

      request = requestAnimationFrame(frame);
    };

    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, []);

  return <canvas ref={ref} className="phone-portfolio__rain" style={{ opacity: WATER_OPACITY }} aria-hidden="true" />;
}
