import { useLayoutEffect, useRef } from 'react';
import { cabinetBounds } from './cabinetCoordinates';

export interface ClearanceEdges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Express measured cabinet boundaries in the board's unscaled coordinate space. */
export function wagerLimitRegion(board: ClearanceEdges, available: ClearanceEdges, scale: number) {
  return {
    left: (available.left - board.left) / scale,
    top: (available.top - board.top) / scale,
    width: (available.right - available.left) / scale,
    height: (available.bottom - available.top) / scale,
  };
}

/** Reserve the actual free region above Don't Come, to the right of the OFF puck.
 * The surface's inner border, DC frame and reserved OFF anchor are the boundaries,
 * regardless of where the moving puck is currently displayed. */
export function useWagerLimitRegion(enabled: boolean, resetAvailable: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const board = ref.current;
    const surface = board?.closest<HTMLElement>('.surface');
    const dc = board?.querySelector<HTMLElement>('.dont-come-column');
    const anchor = board?.querySelector<HTMLElement>('[data-puck-anchor="off"]');
    const reset = board?.querySelector<HTMLElement>('.reset-point');
    if (!enabled || !board || !surface || !dc || !anchor) return;
    const update = () => {
      const b = cabinetBounds(board);
      const s = cabinetBounds(surface);
      const d = cabinetBounds(dc);
      const reserved = cabinetBounds(anchor);
      const scale = b.width / parseFloat(getComputedStyle(board).width);
      if (!(scale > 0)) return;
      const style = getComputedStyle(surface);
      const region = wagerLimitRegion(b, {
        left: Math.max(reserved.right, reset ? cabinetBounds(reset).right : reserved.right),
        right: s.right - parseFloat(style.borderRightWidth) * scale,
        top: s.top + parseFloat(style.borderTopWidth) * scale,
        bottom: d.top,
      }, scale);
      for (const [key, value] of Object.entries(region)) {
        board.style.setProperty(`--limit-region-${key}`, `${value}px`);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    [board, surface, dc, anchor, ...(reset ? [reset] : [])].forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [enabled, resetAvailable]);
  return ref;
}
