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
  verticalClearance: 32,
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
  // Normalized center offsets measured in a phone browser tab. Browsers
  // expose the visible dimensions, not the physical positions of their bars.
  centerX: 40,
  centerY: 20,
} as const;

export function mobileScreenEnvelope(width: number, height: number, phoneBrowser: boolean): Rectangle {
  const screen = landscapeDimensions(width, height);
  return {
    width: Math.max(1, screen.width - (phoneBrowser ? PHONE_BROWSER_CHROME.long : 0)),
    height: Math.max(1, screen.height - (phoneBrowser ? PHONE_BROWSER_CHROME.short : 0)),
  };
}

/** Largest uniform scale satisfying every known usable rectangle. The
 * symmetric gutter keeps the machine centered rather than moving My Pocket. */
export function fitMobileViewport(width: number, height: number, commonEnvelope?: Rectangle) {
  const available = landscapeDimensions(width, height);
  const sideClearance = MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance;
  const fitWidth = Math.min(available.width, commonEnvelope?.width ?? available.width);
  const fitHeight = Math.min(available.height, commonEnvelope?.height ?? available.height);
  const topClearance = MOBILE_EXIT.size / 2 + MOBILE_EXIT.rise - 35 / 2 + MOBILE_EXIT.edgeClearance;
  const scale = Math.min(
    1,
    Math.max(1, fitWidth) / (MOBILE_CABINET.width + 2 * sideClearance),
    Math.max(1, fitHeight) / (MOBILE_CABINET.height + 2 * topClearance),
    Math.max(1, fitHeight - MOBILE_CABINET.verticalClearance) / MOBILE_CABINET.height,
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

/** Intersect the screen envelope with all measured usable rectangles.
 * Commutative and monotonic: neither a first nor last orientation wins. */
export function commonMobileEnvelope(envelope: Rectangle, width: number, height: number): Rectangle {
  const available = landscapeDimensions(width, height);
  return {
    width: Math.min(envelope.width, available.width),
    height: Math.min(envelope.height, available.height),
  };
}


/** Place the unchanged cabinet at one screen-relative anchor. Browser chrome
 * is asymmetric: portrait subtracts from the long axis, landscape from the
 * short axis. Estimate the visible center from the shared chrome envelope,
 * then constrain the translation to the actual safe rectangle. */
export function mobileCabinetOffset(
  screen: Rectangle,
  safe: { width: number; height: number; centerX: number; centerY: number },
  fit: ReturnType<typeof fitMobileViewport>,
  portrait: boolean,
  phoneBrowser: boolean,
) {
  if (!phoneBrowser) return { x: 0, y: 0 };

  const safeSize = landscapeDimensions(safe.width, safe.height);
  const chrome = PHONE_BROWSER_CHROME;
  // The profile measures the safe rectangle, including device insets.
  // Do not count those insets again if the browser includes them in its
  // visual viewport. On the other axis use the measured safe-area offset.
  const safeCenterX = portrait
    ? Math.max(0, screen.width - safeSize.width) * chrome.centerX / chrome.long
    : safe.centerX;
  const safeCenterY = portrait
    ? safe.centerX
    : Math.max(0, screen.height - safeSize.height) * chrome.centerY / chrome.short;
  const gutter = fit.scale * (MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance);
  const exitTop = fit.scale * (MOBILE_EXIT.size / 2 + MOBILE_EXIT.rise - 35 / 2 + MOBILE_EXIT.edgeClearance);
  const roomX = Math.max(0, (safeSize.width - fit.renderedWidth) / 2 - gutter);
  const roomY = Math.max(0, (safeSize.height - fit.renderedHeight) / 2 - exitTop);
  const clamp = (value: number, room: number) => Math.max(-room, Math.min(room, value));

  return {
    x: clamp(chrome.centerX - safeCenterX, roomX),
    y: clamp(chrome.centerY - safeCenterY, roomY),
  };
}
