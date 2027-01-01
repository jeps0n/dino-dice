/** All thirteen positions share the same mirrored curve. */
export function fieldArchPosition(index: number, count: number): number {
  const center = (count - 1) / 2;
  return center > 0 ? ((index - center) / center) ** 2 : 0;
}

/** Pixel ink bounds avoid the advance-box approximations in some engines'
 * Canvas TextMetrics. Coordinates are relative to the drawing origin. */
export function fieldInkCenter(pixels: Uint8ClampedArray, width: number, height: number,
  scale: number, originX: number, originY: number) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 32) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  // Reject empty or edge-touching data (such as restricted canvas readback).
  if (right < left || left === 0 || right === width - 1 || top === 0 || bottom === height - 1) return null;
  return { x: (left + right + 1) / (2 * scale) - originX,
    y: (top + bottom + 1) / (2 * scale) - originY };
}
