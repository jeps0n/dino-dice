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

/** The exit occupies the right gutter, not the cabinet header layout. */
export const MOBILE_EXIT = {
  width: 44,
  gap: 8,
  edgeClearance: 4,
} as const;

export function landscapeDimensions(width: number, height: number) {
  return { width: Math.max(width, height), height: Math.min(width, height) };
}

/** Keep one landscape composition even when browser chrome or safe areas
 * change the available rectangle. Only the uniform scale may decrease. */
export function fitMobileViewport(
  width: number,
  height: number,
  screenWidth: number,
  screenHeight: number,
  portrait: boolean,
  landscapeScale?: number,
) {
  const screen = landscapeDimensions(screenWidth, screenHeight);
  const reference = fitViewport(screen.width, screen.height);
  const gutter = MOBILE_EXIT.width + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance;
  // Before a native landscape measurement exists, project the measured
  // portrait long-edge inset onto the landscape short edge.
  const initialPortraitHeight = Math.max(1, screen.height - Math.max(0, screen.width - width));
  const availableHeight = portrait && landscapeScale === undefined
    ? Math.min(height, initialPortraitHeight)
    : height;
  const scale = Math.min(
    reference.scale,
    Math.max(1, width - 2 * gutter) / reference.logicalWidth,
    Math.max(1, availableHeight - 32) / reference.logicalHeight,
    portrait ? landscapeScale ?? 1 : 1,
  );
  return {
    ...reference,
    scale,
    modalScale: fitViewport(width, height).modalScale,
    renderedWidth: reference.logicalWidth * scale,
    renderedHeight: reference.logicalHeight * scale,
    exitHeight: Math.max(24, Math.min(42, screen.height * .08)),
  };
}
