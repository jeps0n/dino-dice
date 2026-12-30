type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

export function supportsFullscreen(): boolean {
  return typeof document !== 'undefined' && document.fullscreenEnabled
    && typeof document.documentElement.requestFullscreen === 'function';
}

/** The fullscreen request must begin inside the player's click handler. */
export async function requestFullscreen(): Promise<boolean> {
  if (!supportsFullscreen()) return false;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    return document.fullscreenElement === document.documentElement;
  } catch {
    return false;
  }
}

export async function lockLandscape(): Promise<void> {
  const orientation = screen.orientation as LockableOrientation | undefined;
  try {
    await orientation?.lock?.('landscape');
  } catch {
    // The landscape cabinet remains available without a native lock.
  }
}

export function unlockOrientation(): void {
  try {
    screen.orientation?.unlock?.();
  } catch {
    // A browser may already have released the lock.
  }
}

export async function leaveFullscreen(): Promise<void> {
  unlockOrientation();
  if (document.fullscreenElement !== document.documentElement) return;
  try {
    await document.exitFullscreen();
  } catch {
    // The launch screen remains usable if the browser refuses to exit.
  }
}
