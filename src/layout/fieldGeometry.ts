/** All thirteen positions share the same mirrored curve; hyphens stay level. */
export function fieldArchPosition(index: number, count: number): number {
  const center = (count - 1) / 2;
  return center > 0 ? ((index - center) / center) ** 2 : 0;
}
