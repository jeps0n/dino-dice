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

const DIALOG_MARGIN = 8;

function dialogScale(width: number, height: number, dialogWidth: number = VIEWPORT.maximumDialogWidth,
  dialogHeight: number = VIEWPORT.maximumDialogHeight) {
  return Math.min(1, Math.max(1, width - 2 * DIALOG_MARGIN) / dialogWidth,
    Math.max(1, height - 2 * DIALOG_MARGIN) / dialogHeight);
}

type VisibleRectangle = { width: number; height: number; left: number; top: number };
type SafeInsets = { left: number; right: number; top: number; bottom: number };

/** Pocket is upright and fits its measured border box in the current visual
 * viewport. Neither stable chrome bounds nor cabinet history constrain it. */
export function fitPocketDialog(viewport: VisibleRectangle, insets: SafeInsets,
  dialog: { width: number; height: number }) {
  const width = Math.max(1, viewport.width - insets.left - insets.right);
  const height = Math.max(1, viewport.height - insets.top - insets.bottom);
  return {
    scale: dialogScale(width, height, dialog.width, dialog.height),
    centerX: viewport.left + insets.left + width / 2,
    centerY: viewport.top + insets.top + height / 2,
  };
}

/** Landscape overlays retain the stable safe bounds of the playing surface.
 * The visible rectangle remains a cap. */
export function fitMobileLandscapeDialog(width: number, height: number, stable?: { width: number; height: number }) {
  const sameOrientation = stable && stable.width > 0 && stable.height > 0
    && (stable.width < stable.height) === (width < height);
  const w = Math.min(width, sameOrientation ? stable.width : width);
  const h = Math.min(height, sameOrientation ? stable.height : height);
  const landscape = landscapeDimensions(w, h);
  return dialogScale(landscape.width, landscape.height);
}

export function fitViewport(width: number, height: number) {
  const availableWidth = Math.max(1, Math.min(VIEWPORT.maximumWidth, width * (width < 1100 ? .94 : .88)));
  const availableHeight = Math.max(1, Math.min(VIEWPORT.maximumHeight, height - 32));
  const scale = Math.min(1, availableWidth / VIEWPORT.minimumWidth, availableHeight / VIEWPORT.minimumHeight);
  const logicalWidth = Math.min(VIEWPORT.maximumWidth, availableWidth / scale);
  const logicalHeight = Math.min(VIEWPORT.maximumHeight, availableHeight / scale);
  const modalScale = dialogScale(width, height);
  return {
    logicalWidth, logicalHeight, scale, modalScale,
    renderedWidth: logicalWidth * scale, renderedHeight: logicalHeight * scale,
  };
}

/** The outer header and its separation occupy one fixed cabinet allowance. */
export const OUTER_HEADER = { height: 36, total: 43 } as const;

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

/** Intersect the measured, normalized stable viewport bounds. An orientation
 * that has not been visited contributes no guessed chrome allowance. */
export function commonMobileEnvelope(rectangles: readonly Rectangle[]): Rectangle | undefined {
  if (!rectangles.length) return undefined;
  const normalized = rectangles.map(({ width, height }) => landscapeDimensions(width, height));
  return {
    width: Math.min(...normalized.map(rect => rect.width)),
    height: Math.min(...normalized.map(rect => rect.height)),
  };
}

/** Largest uniform scale fitting the common screen envelope and current safe
 * rectangle. Reserve the exit gutter only during actual native fullscreen. */
export function fitMobileViewport(width: number, height: number, commonEnvelope?: Rectangle, fullscreen = false) {
  const available = landscapeDimensions(width, height);
  const fitWidth = Math.min(available.width, commonEnvelope?.width ?? available.width);
  const fitHeight = Math.min(available.height, commonEnvelope?.height ?? available.height);
  const sideClearance = fullscreen ? MOBILE_EXIT.size + MOBILE_EXIT.gap + MOBILE_EXIT.edgeClearance : 0;
  const topClearance = fullscreen ? MOBILE_EXIT.size / 2 + MOBILE_EXIT.rise - OUTER_HEADER.height / 2 + MOBILE_EXIT.edgeClearance : 0;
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
    renderedWidth: MOBILE_CABINET.width * scale,
    renderedHeight: MOBILE_CABINET.height * scale,
  };
}
