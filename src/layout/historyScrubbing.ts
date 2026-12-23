/** Pointer coordinates are measured in rendered pixels, including viewport scaling. */
export function historyOffsetFromPointer(
  pointer: number, trackWidth: number, thumbWidth: number, grabOffset: number, max: number,
): number {
  const travel = trackWidth - thumbWidth;
  if (travel <= 0 || max <= 0) return 0;
  const fraction = Math.max(0, Math.min(1, (pointer - grabOffset) / travel));
  return Math.round(fraction * max);
}

export function historyThumbFraction(count: number, visible: number): number {
  return visible / Math.max(visible, count);
}
