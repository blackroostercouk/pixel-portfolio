"use client";

import { useEffect, useRef, useState } from "react";
import { ditherCanvas } from "@/lib/game/ui/dither-canvas";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
// Where the telescope points when it is first raised (fractions of the picture).
const START = { x: 0.64, y: 0.5 };
// Everything below this line of the picture is water, which keeps moving.
const WATERLINE = 0.71;
// Ordered dither and film grain, in blocks of this many CSS pixels.
const DOT = 1.5;
const DITHER_MIX = 0.65;
const GRAIN = 0.07;
// Film grain over the brass as well.
const FRAME_GRAIN = 0.12;

const VERTEX = `
attribute vec2 corner;
varying vec2 p;
void main() {
  p = corner;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
varying vec2 p;
uniform sampler2D view;
uniform vec2 centre;
uniform vec2 span;
uniform float time;
uniform float block;

// The 4x4 ordered dither pattern, 0 to 15/16.
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}

vec3 look(vec2 uv) {
  float water = smoothstep(${WATERLINE}, ${WATERLINE + 0.03}, uv.y);
  uv.x += water * 0.0016 * sin(uv.y * 420.0 - time * 1.7) * sin(uv.y * 97.0 + time * 0.9);
  return texture2D(view, uv).rgb;
}

void main() {
  float r = length(p);
  if (r > 1.0) discard;
  // Screen y runs up, the picture's runs down.
  vec2 q = vec2(p.x, -p.y);
  // Fisheye: the middle is magnified and the rim is squeezed.
  float bend = 0.6 + 0.4 * r * r;
  // The glass splits colours a little toward the rim.
  float split = 0.012 * r * r * r;
  vec3 colour = vec3(
    look(centre + q * span * (bend + split)).r,
    look(centre + q * span * bend).g,
    look(centre + q * span * (bend - split)).b
  );
  colour *= 1.12 - 0.85 * smoothstep(0.55, 1.0, r);
  // A faint reflection on the glass.
  colour += vec3(0.55, 0.65, 0.8) * 0.07 * smoothstep(0.45, 0.0, length(p - vec2(-0.42, 0.48)));
  vec2 cell = floor(gl_FragCoord.xy / block);
  float offset = bayer2(0.5 * cell) * 0.25 + bayer2(cell) - 0.5;
  vec3 stepped = floor((colour + offset / 8.0) * 7.0 + 0.5) / 7.0;
  colour = mix(colour, clamp(stepped, 0.0, 1.0), ${DITHER_MIX});
  // The grain jumps about a dozen times a second, like film.
  vec2 seed = cell + floor(time * 12.0) * vec2(17.0, 59.0);
  colour += (fract(sin(mod(seed.x * 12.9898 + seed.y * 78.233, 6.2832)) * 43758.5453) - 0.5) * ${GRAIN};
  gl_FragColor = vec4(colour, 1.0);
}`;

type Aim = { x: number; y: number; zoom: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A picture of the brass parts, dithered at the size it is shown. */
function Dithered({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !context) return;
    const image = new Image();
    const draw = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (!image.complete || !image.naturalWidth || !width || !height) return;
      canvas.width = width;
      canvas.height = height;
      context.drawImage(image, 0, 0, width, height);
      ditherCanvas(context, Math.max(1, Math.round(DOT * ratio)));
    };
    image.onload = draw;
    image.src = src;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      image.onload = null;
    };
  }, [src]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** Looking through a telescope: drag to look around, scroll, pinch or turn the wheel to zoom. */
export function TelescopeView({ src, onClose }: { src: string; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ridgesRef = useRef<HTMLSpanElement>(null);
  // Where the user wants to look; the picture eases toward it.
  const aim = useRef<Aim>({ ...START, zoom: MIN_ZOOM });
  const picture = useRef({ aspect: 2.4 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [failed, setFailed] = useState(false);

  // Keeps the view inside the picture at the current zoom.
  const steer = (next: Partial<Aim>) => {
    const zoom = clamp(next.zoom ?? aim.current.zoom, MIN_ZOOM, MAX_ZOOM);
    const halfY = 0.5 / zoom;
    const halfX = halfY / picture.current.aspect;
    aim.current = {
      zoom,
      x: clamp(next.x ?? aim.current.x, halfX, 1 - halfX),
      y: clamp(next.y ?? aim.current.y, halfY, 1 - halfY),
    };
  };
  const zoomBy = (factor: number) => steer({ zoom: aim.current.zoom * factor });
  // A drag of one lens width moves the view by what the lens shows.
  const panBy = (dx: number, dy: number) => {
    const size = canvasRef.current?.clientWidth || 1;
    const perPixel = 1 / (aim.current.zoom * size) * 0.7;
    steer({ x: aim.current.x - (dx * perPixel) / picture.current.aspect, y: aim.current.y - dy * perPixel });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { premultipliedAlpha: false });
    if (!canvas || !gl) {
      setFailed(true);
      return;
    }

    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const centre = uniform("centre");
    const span = uniform("span");
    const time = uniform("time");
    const block = uniform("block");

    let loaded = false;
    let request = 0;
    const shown = { ...aim.current, zoom: 0.8 };

    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      picture.current.aspect = image.width / image.height;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      // Not a power of two in size, so no repeating and no mipmaps.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      steer({});
      loaded = true;
    };
    image.onerror = () => setFailed(true);
    image.src = src;

    const frame = (now: number) => {
      request = requestAnimationFrame(frame);
      if (!loaded) return;
      const size = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);

      shown.x += (aim.current.x - shown.x) * 0.14;
      shown.y += (aim.current.y - shown.y) * 0.14;
      shown.zoom += (aim.current.zoom - shown.zoom) * 0.12;
      const halfY = 0.5 / shown.zoom;
      gl.uniform2f(centre, shown.x, shown.y);
      gl.uniform2f(span, halfY / picture.current.aspect, halfY);
      gl.uniform1f(time, (now / 1000) % 600);
      gl.uniform1f(block, Math.max(1, Math.round(DOT * Math.min(window.devicePixelRatio || 1, 2))));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // The ridges roll as the wheel turns.
      if (ridgesRef.current) ridgesRef.current.style.backgroundPositionY = `${(shown.zoom - 1) * 90}%`;
    };
    request = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(request);
      image.onload = image.onerror = null;
    };
  }, [src]);

  useEffect(() => {
    // Captured first, so the arrows look around instead of walking the character.
    const onKey = (event: KeyboardEvent) => {
      const step = 40;
      const actions: Record<string, () => void> = {
        Escape: onClose,
        "+": () => zoomBy(1.2),
        "=": () => zoomBy(1.2),
        "-": () => zoomBy(1 / 1.2),
        ArrowLeft: () => panBy(step, 0),
        ArrowRight: () => panBy(-step, 0),
        ArrowUp: () => panBy(0, step),
        ArrowDown: () => panBy(0, -step),
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      action();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  const release = (event: React.PointerEvent) => pointers.current.delete(event.pointerId);

  return (
    <div
      className="telescope"
      role="dialog"
      aria-label="Telescope"
      // A click on the dark around the telescope lowers it.
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target === event.currentTarget || target.classList.contains("telescope__barrel")) onClose();
      }}
      onWheel={(event) => zoomBy(Math.exp(-event.deltaY * 0.0015))}
    >
      <div className="telescope__barrel">
        <div
          className="telescope__lens"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          }}
          onPointerMove={(event) => {
            const before = pointers.current.get(event.pointerId);
            if (!before) return;
            const now = { x: event.clientX, y: event.clientY };
            const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
            pointers.current.set(event.pointerId, now);
            if (!other) {
              panBy(now.x - before.x, now.y - before.y);
              return;
            }
            const was = Math.hypot(before.x - other.x, before.y - other.y);
            if (was > 0) zoomBy(Math.hypot(now.x - other.x, now.y - other.y) / was);
          }}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <canvas ref={canvasRef} className="telescope__view" />
          {failed ? <p>The lens is clouded over.</p> : null}
          <Dithered src="/assets/ui/telescope/ring.webp" className="telescope__ring" />
        </div>

        <div
          className="telescope__wheel"
          role="slider"
          tabIndex={0}
          aria-label="Zoom"
          aria-valuemin={MIN_ZOOM}
          aria-valuemax={MAX_ZOOM}
          aria-valuenow={MIN_ZOOM}
          onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            zoomBy(Math.exp(-event.movementY * 0.012));
          }}
        >
          <Dithered src="/assets/ui/telescope/wheel.webp" />
          <span ref={ridgesRef} />
        </div>
      </div>

      <div className="scene-grain" aria-hidden="true" style={{ opacity: FRAME_GRAIN }} />
    </div>
  );
}
