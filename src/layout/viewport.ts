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

/** Keep the exit outside the pocket's layout. Use the right gutter when it
 * accommodates the control, its gap and edge clearance; otherwise use the left. */
export const MOBILE_EXIT = {
  width: 44,
  gap: 8,
  edgeClearance: 4,
} as const;

export function mobileExitSide(availableWidth: number, renderedWidth: number): 'left' | 'right' {
  const gutter = (availableWidth - renderedWidth) / 2;
  return gutter >= MOBILE_EXIT.width + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance ? 'right' : 'left';
}
