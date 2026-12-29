/**
 * Breaks a frame of the scene into particles that drift away and leave a black screen,
 * then gathers the next scene out of particles on that screen. It runs on its own WebGL2 canvas above the page, so it survives a scene rebuild.
 */

const DISSOLVE_MS = 1600;
const GATHER_MS = 1200;
const FADE_MS = 350;
const MAX_PARTICLES = 160_000;
const MIN_CELL_PX = 3;

const VERTEX_SHADER = `#version 300 es
uniform vec2 u_view;
uniform vec4 u_rect;
uniform float u_cell;
uniform int u_cols;
uniform float u_dpr;
uniform float u_progress;
uniform float u_arriving;

out vec2 v_uv;
out vec2 v_span;
out float v_alpha;

float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

void main() {
  vec2 cell = vec2(gl_VertexID % u_cols, gl_VertexID / u_cols);
  vec2 home = (cell + 0.5) * u_cell;
  float id = float(gl_VertexID % 7919) + cell.y * 0.137;

  // The scene comes apart, and the next one comes together, from left to right with a
  // ragged edge. u_arriving plays a particle's path backwards, on the other side of the
  // wind, so both halves keep moving the same way.
  float delay = 0.45 * (0.6 * home.x / u_rect.z + 0.4 * hash(id));
  float local = clamp((u_progress - delay) / 0.55, 0.0, 1.0);
  float t = mix(local, 1.0 - local, u_arriving);
  float move = t * t;

  float angle = hash(id + 1.0) * 6.2831853;
  vec2 scatter = vec2(cos(angle), sin(angle)) * mix(30.0, 180.0, hash(id + 2.0));
  vec2 wind = vec2(260.0, -140.0) * t * (1.0 - 2.0 * u_arriving);
  vec2 position = u_rect.xy + home + (scatter + wind) * move;

  float restSize = u_cell * u_dpr + 1.0;
  gl_Position = vec4(position / u_view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  gl_PointSize = restSize * mix(1.0, 0.35, move);

  v_uv = home / u_rect.zw;
  v_span = vec2(restSize / u_dpr) / u_rect.zw;
  v_alpha = 1.0 - smoothstep(0.3, 1.0, t);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision mediump float;

uniform sampler2D u_frame;

in vec2 v_uv;
in vec2 v_span;
in float v_alpha;

out vec4 outColor;

void main() {
  outColor = texture(u_frame, v_uv + (gl_PointCoord - 0.5) * v_span) * v_alpha;
}
`;

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();

  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }

  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/**
 * Draws `source` as moving particles on a new canvas inside `screen`. The first frame is
 * drawn before this returns, so `source` may be a WebGL canvas that was just rendered.
 * Returns a function that removes the canvas, or null if the effect cannot run.
 */
function animateParticles(screen: HTMLElement, source: HTMLCanvasElement, arriving: boolean, onDone: () => void) {
  const rect = source.getBoundingClientRect();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !rect.width || !rect.height) return null;

  const viewWidth = window.innerWidth;
  const viewHeight = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewWidth * dpr);
  canvas.height = Math.round(viewHeight * dpr);
  canvas.style.cssText = "display:block;width:100%;height:100%";

  const gl = canvas.getContext("webgl2", { antialias: false });
  const program = gl ? createProgram(gl) : null;
  if (!gl || !program) return null;

  const cell = Math.max(MIN_CELL_PX, Math.ceil(Math.sqrt((rect.width * rect.height) / MAX_PARTICLES)));
  const cols = Math.ceil(rect.width / cell);
  const count = cols * Math.ceil(rect.height / cell);

  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.uniform2f(gl.getUniformLocation(program, "u_view"), viewWidth, viewHeight);
  gl.uniform4f(gl.getUniformLocation(program, "u_rect"), rect.left, rect.top, rect.width, rect.height);
  gl.uniform1f(gl.getUniformLocation(program, "u_cell"), cell);
  gl.uniform1i(gl.getUniformLocation(program, "u_cols"), cols);
  gl.uniform1f(gl.getUniformLocation(program, "u_dpr"), dpr);
  gl.uniform1f(gl.getUniformLocation(program, "u_arriving"), arriving ? 1 : 0);
  const progressLocation = gl.getUniformLocation(program, "u_progress");

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  screen.appendChild(canvas);

  let frameId = 0;
  const start = performance.now();
  const draw = () => {
    const duration = arriving ? GATHER_MS : DISSOLVE_MS;
    const progress = Math.min((performance.now() - start) / duration, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(progressLocation, progress);
    gl.drawArrays(gl.POINTS, 0, count);

    if (progress < 1) frameId = requestAnimationFrame(draw);
    else onDone();
  };
  draw();

  return () => {
    cancelAnimationFrame(frameId);
    canvas.remove();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}

/**
 * Starts the transition by dissolving `source`. `finished` resolves once the screen is
 * black. `reveal` gathers the given frame and then lifts the screen, calling `onDone`.
 * `close` removes the screen at once.
 */
export function playParticleDissolve(source: HTMLCanvasElement) {
  const screen = document.createElement("div");
  screen.setAttribute("aria-hidden", "true");
  screen.style.cssText = `position:fixed;inset:0;z-index:2147483647;background:#000;transition:opacity ${FADE_MS}ms`;
  // Only the fullscreen element's children are visible in fullscreen.
  (document.fullscreenElement ?? document.body).appendChild(screen);

  let release: (() => void) | null = null;
  let finish = () => {};
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });

  release = animateParticles(screen, source, false, () => {
    release?.();
    release = null;
    finish();
  });
  if (!release) screen.animate([{ opacity: 0 }, { opacity: 1 }], FADE_MS).onfinish = () => finish();

  const close = () => {
    screen.style.pointerEvents = "none";
    screen.style.opacity = "0";
    window.setTimeout(() => {
      release?.();
      release = null;
      screen.remove();
    }, FADE_MS);
  };

  let isRevealing = false;
  const reveal = (next: HTMLCanvasElement | null, onDone: () => void) => {
    if (isRevealing) return;
    isRevealing = true;
    const done = () => {
      close();
      onDone();
    };
    release = next ? animateParticles(screen, next, true, done) : null;
    if (!release) done();
  };

  return { finished, reveal, close };
}
