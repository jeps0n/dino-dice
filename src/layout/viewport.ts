/** One logical landscape machine; smaller viewports scale the complete board.
 * Neither wagers nor status badges participate in frame sizing. */
export const VIEWPORT = {
  minimumWidth: 1100,
  minimumHeight: 730,
  maximumWidth: 1580,
  maximumHeight: 1013,
  maximumDialogWidth: 460,
  maximumDialogHeight: 520,
} as const;

export function fitViewport(width: number, height: number) {
  const availableWidth = Math.max(1, Math.min(VIEWPORT.maximumWidth, width * (width < 1100 ? .94 : .88)));
  const availableHeight = Math.max(1, Math.min(VIEWPORT.maximumHeight, height - 32));
  const scale = Math.min(1, availableWidth / VIEWPORT.minimumWidth, availableHeight / VIEWPORT.minimumHeight);
  const logicalWidth = Math.min(VIEWPORT.maximumWidth, availableWidth / scale);
  const logicalHeight = Math.min(VIEWPORT.maximumHeight, availableHeight / scale);
  const modalScale = Math.min(1, Math.max(1, width - 16) / VIEWPORT.maximumDialogWidth, Math.max(1, height - 16) / VIEWPORT.maximumDialogHeight);
  return {
    logicalWidth, logicalHeight, scale, modalScale,
    renderedWidth: logicalWidth * scale, renderedHeight: logicalHeight * scale,
  };
}

/** The exit fits the existing right gutter before any cabinet scale changes. */
export const MOBILE_EXIT = {
  maximumWidth: 44,
  minimumWidth: 24,
  maximumGap: 8,
  minimumGap: 4,
  edgeClearance: 4,
} as const;

export function landscapeDimensions(width: number, height: number) {
  return { width: Math.max(width, height), height: Math.min(width, height) };
}

export type LandscapeDimensions = ReturnType<typeof landscapeDimensions>;

/** Use the native landscape fit as the composition. A smaller visible
 * rectangle can reduce the entire composition, but never reshuffle it. */
export function fitMobileViewport(
  width: number,
  height: number,
  nativeViewport?: LandscapeDimensions,
) {
  const available = landscapeDimensions(width, height);
  const referenceSize = nativeViewport ?? available;
  const reference = fitViewport(referenceSize.width, referenceSize.height);
  const minimumGutter = MOBILE_EXIT.minimumWidth + MOBILE_EXIT.minimumGap + MOBILE_EXIT.edgeClearance;
  const usableWidth = Math.min(available.width, referenceSize.width);
  const scale = Math.min(
    reference.scale,
    Math.max(1, usableWidth - 2 * minimumGutter) / reference.logicalWidth,
    Math.max(1, available.height - 32) / reference.logicalHeight,
  );
  const renderedWidth = reference.logicalWidth * scale;
  const gutter = (usableWidth - renderedWidth) / 2;
  const gap = Math.min(MOBILE_EXIT.maximumGap, Math.max(MOBILE_EXIT.minimumGap,
    gutter - MOBILE_EXIT.minimumWidth - MOBILE_EXIT.edgeClearance));
  return {
    ...reference,
    scale,
    modalScale: fitViewport(available.width, available.height).modalScale,
    renderedWidth,
    renderedHeight: reference.logicalHeight * scale,
    exitWidth: Math.min(MOBILE_EXIT.maximumWidth, Math.max(1, gutter - gap - MOBILE_EXIT.edgeClearance)),
    exitGap: gap,
    exitHeight: Math.max(24, Math.min(42, referenceSize.height * .08)),
  };
}
