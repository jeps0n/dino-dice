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

/** Mobile has one physical cabinet composition, independent of orientation. */
export const MOBILE_CABINET = {
  width: 1580,
  height: 730,
  edgeClearance: 4,
} as const;

export const MOBILE_EXIT = {
  size: 64,
  gap: 12,
  edgeClearance: 8,
  rise: 8,
  icon: 28,
} as const;

export function landscapeDimensions(width: number, height: number) {
  return { width: Math.max(width, height), height: Math.min(width, height) };
}

type Rectangle = ReturnType<typeof landscapeDimensions>;

/** iPhone browser tabs do not expose the unvisited orientation's drawable
 * rectangle. Reserve room on both axes for the URL/status bars and safe areas.
 * The allowances cover the measured phone browser composition; actual visible
 * measurements always constrain the fit further. Fullscreen and standalone
 * windows do not need the tab chrome allowance. */
const PHONE_BROWSER_CHROME = {
  long: 204,
  short: 80,
} as const;

export function mobileScreenEnvelope(width: number, height: number, phoneBrowser: boolean): Rectangle {
  const screen = landscapeDimensions(width, height);
  return {
    width: Math.max(1, screen.width - (phoneBrowser ? PHONE_BROWSER_CHROME.long : 0)),
    height: Math.max(1, screen.height - (phoneBrowser ? PHONE_BROWSER_CHROME.short : 0)),
  };
}

/** Largest uniform scale fitting the common screen envelope and current safe
 * rectangle. Reserve the exit gutter only during actual native fullscreen. */
export function fitMobileViewport(width: number, height: number, commonEnvelope?: Rectangle, fullscreen = false) {
  const available = landscapeDimensions(width, height);
  const fitWidth = Math.min(available.width, commonEnvelope?.width ?? available.width);
  const fitHeight = Math.min(available.height, commonEnvelope?.height ?? available.height);
  const sideClearance = fullscreen ? MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance : 0;
  const topClearance = fullscreen ? MOBILE_EXIT.size / 2 + MOBILE_EXIT.rise - 35 / 2 + MOBILE_EXIT.edgeClearance : 0;
  const padding = 2 * MOBILE_CABINET.edgeClearance;
  const scale = Math.min(
    1,
    Math.max(1, fitWidth - padding) / (MOBILE_CABINET.width + 2 * sideClearance),
    Math.max(1, fitHeight - padding) / (MOBILE_CABINET.height + 2 * topClearance),
  );

  return {
    logicalWidth: MOBILE_CABINET.width,
    logicalHeight: MOBILE_CABINET.height,
    scale,
    modalScale: fitViewport(available.width, available.height).modalScale,
    renderedWidth: MOBILE_CABINET.width * scale,
    renderedHeight: MOBILE_CABINET.height * scale,
  };
}
