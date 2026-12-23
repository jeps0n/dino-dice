import { useLayoutEffect, useRef } from 'react';

/** Match the playable areas, excluding the shared frame and felt gutter. */
export function equalComeColumnWidth(
  comeWidth: number, comeHeight: number, dcHeight: number, frameWidth: number,
): number {
  return dcHeight > 0 ? comeWidth * comeHeight / dcHeight + frameWidth : 0;
}

export function useEqualComeArea() {
  const table = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const root = table.current;
    const board = root?.querySelector<HTMLElement>('.number-board');
    const come = root?.querySelector<HTMLElement>('.come-frame .come');
    const dc = root?.querySelector<HTMLElement>('.dont-come');
    const frame = root?.querySelector<HTMLElement>('.dont-come-column');
    if (!board || !come || !dc || !frame) return;

    const dimension = (element: HTMLElement, key: 'width' | 'height') =>
      parseFloat(getComputedStyle(element)[key]);
    const update = () => {
      const width = equalComeColumnWidth(
        dimension(come, 'width'), dimension(come, 'height'),
        dimension(dc, 'height'), dimension(frame, 'width') - dimension(dc, 'width'),
      );
      if (width > 0) board.style.setProperty('--dc-width', `${width.toFixed(3)}px`);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(board);
    observer.observe(come);
    return () => observer.disconnect();
  }, []);

  return table;
}
