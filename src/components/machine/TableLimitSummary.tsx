import { useLayoutEffect, useRef } from 'react';
import { HOUSE_RULES } from '../../game/gameConfig';
import { cabinetBounds } from '../../layout/cabinetCoordinates';

/** Center in the actual free space, with the alternate gap used only when needed. */
export function TableLimitSummary() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const label = ref.current;
    const deck = label?.closest<HTMLElement>('.control-deck');
    const lastWin = deck?.querySelector('.last-win');
    const firstChip = deck?.querySelector('.chip:first-child');
    const lastChip = deck?.querySelector('.chip:last-child');
    const clear = deck?.querySelector('.clear');
    if (!label || !deck || !lastWin || !firstChip || !lastChip || !clear) return;

    function align() {
      if (!label || !deck || !lastWin || !firstChip || !lastChip || !clear) return;
      const bounds = cabinetBounds(deck);
      const scale = bounds.width / deck.offsetWidth;
      if (!scale) return;
      const leading = cabinetBounds(firstChip);
      const left = cabinetBounds(lastWin).right;
      const right = cabinetBounds(clear).left;
      const trailing = cabinetBounds(lastChip);
      const gap = parseFloat(getComputedStyle(deck).getPropertyValue('--deck-gap')) * scale;
      const required = cabinetBounds(label).width + 2 * gap;
      const x = leading.left - left >= required
        ? (left + leading.left) / 2
        : (trailing.right + right) / 2;
      const metric = cabinetBounds(lastWin);
      const y = (metric.top + metric.bottom) / 2;
      label.style.left = `${(x - bounds.left) / scale - deck.clientLeft}px`;
      label.style.top = `${(y - bounds.top) / scale - deck.clientTop}px`;
    }

    align();
    const observer = new ResizeObserver(align);
    [deck, lastWin, firstChip, lastChip, clear, label].forEach(element => observer.observe(element));
    void document.fonts.ready.then(() => { if (label.isConnected) align(); });
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="table-limit-summary">
      <span className="control-label">TABLE MAX</span>
      <strong className="limit-maximum">{HOUSE_RULES.maximumTotal}</strong>
    </div>
  );
}
