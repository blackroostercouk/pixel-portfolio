// The same ordered dither as filters/dither-filter.ts, for images drawn on a 2D canvas.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const LEVELS = 8;
const STRENGTH = 0.6;
const MIX = 0.5;

export function ditherCanvas(context: CanvasRenderingContext2D, pixelSize: number) {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const steps = LEVELS - 1;

  for (let y = 0, i = 0; y < height; y++) {
    const row = (Math.floor(y / pixelSize) % 4) * 4;
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i + 3] === 0) continue;
      const offset = (BAYER[row + (Math.floor(x / pixelSize) % 4)]! / 16 - 0.5) * (STRENGTH / LEVELS);
      for (let c = i; c < i + 3; c++) {
        const value = data[c]! / 255;
        const quantized = Math.min(1, Math.max(0, Math.floor((value + offset) * steps + 0.5) / steps));
        data[c] = (value + (quantized - value) * MIX) * 255;
      }
    }
  }

  context.putImageData(image, 0, 0);
}
