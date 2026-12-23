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

/** Exit geometry is in the same logical units as the cabinet. */
export const MOBILE_EXIT = {
  width: 50,
  height: 64,
  gap: 12,
  edgeClearance: 8,
  icon: 24,
} as const;

export function landscapeDimensions(width: number, height: number) {
  return { width: Math.max(width, height), height: Math.min(width, height) };
}

/** Fit the complete landscape composition to the visible rectangle. Rotation
 * does not participate in sizing; the exit scales with the cabinet. */
export function fitMobileViewport(width: number, height: number) {
  const available = landscapeDimensions(width, height);
  const fit = fitViewport(available.width, available.height);
  const sideClearance = MOBILE_EXIT.width + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance;
  const scale = Math.min(fit.scale, available.width / (fit.logicalWidth + 2 * sideClearance));

  return {
    ...fit,
    scale,
    renderedWidth: fit.logicalWidth * scale,
    renderedHeight: fit.logicalHeight * scale,
  };
}
