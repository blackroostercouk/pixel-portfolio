// Half-size copies of every spritesheet, loaded on phones to save memory.
// Run after adding or changing a sheet: node scripts/make-mobile-sheets.mjs
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.join(import.meta.dirname, "..", "public", "assets", "scene");

for (const folder of readdirSync(root)) {
  const jsonPath = path.join(root, folder, `${folder}.json`);
  if (!existsSync(jsonPath)) continue;

  const sheet = JSON.parse(readFileSync(jsonPath, "utf8"));
  const image = path.join(root, folder, sheet.meta.image);
  const name = `${folder}@0.5x`;
  const layers = [];
  const frames = {};
  let width = 0;
  let height = 0;

  for (const [key, entry] of Object.entries(sheet.frames)) {
    const { x, y, w, h } = entry.frame;
    if (entry.trimmed || entry.rotated || x % w || y % h) throw new Error(`${folder}: ${key} is not on a plain grid`);
    const half = { w: Math.round(w / 2), h: Math.round(h / 2) };
    const frame = { x: (x / w) * half.w, y: (y / h) * half.h, ...half };
    // Frames are resized one by one, so neighbours never bleed into each other.
    const input = await sharp(image)
      .extract({ left: x, top: y, width: w, height: h })
      .resize(half.w, half.h, { fit: "fill" })
      .png()
      .toBuffer();
    layers.push({ input, left: frame.x, top: frame.y });
    frames[key] = { ...entry, frame, spriteSourceSize: { x: 0, y: 0, ...half }, sourceSize: half };
    width = Math.max(width, frame.x + half.w);
    height = Math.max(height, frame.y + half.h);
  }

  await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(path.join(root, folder, `${name}.webp`));
  writeFileSync(
    path.join(root, folder, `${name}.json`),
    JSON.stringify({ ...sheet, frames, meta: { ...sheet.meta, image: `${name}.webp`, size: { w: width, h: height }, scale: "0.5" } }),
  );
  console.log(folder, `${width}x${height}`);
}
