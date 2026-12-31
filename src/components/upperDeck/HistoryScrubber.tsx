import { cabinetBounds, cabinetPointerX } from '../../layout/cabinetCoordinates';
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { HOUSE_RULES } from '../../game/gameConfig';
import type { HistoryRecord } from '../../game/history';
import { historyOffsetFromPointer, historyThumbFraction } from '../../layout/historyScrubbing';

const { visible, advance } = HOUSE_RULES.history;

interface Props {
  history: readonly HistoryRecord[];
  index: number;
  max: number;
  onChange: (index: number) => void;
}

export function HistoryScrubber({ history, index, max, onChange }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ pointer: number; grabOffset: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    const pointer = drag.current?.pointer;
    drag.current = null;
    if (pointer !== undefined && track.current?.hasPointerCapture(pointer))
      track.current.releasePointerCapture(pointer);
    setDragging(false);
  }, [history]);

  function offsetAt(event: PointerEvent<HTMLDivElement>, grabOffset: number) {
    const trackRect = cabinetBounds(event.currentTarget);
    return historyOffsetFromPointer(
      cabinetPointerX(event.currentTarget, event.clientX, event.clientY) - trackRect.left, trackRect.width,
      thumb.current ? cabinetBounds(thumb.current).width : 0, grabOffset, max,
    );
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!max || !event.isPrimary || event.button !== 0 || !thumb.current) return;
    event.preventDefault();
    const bounds = cabinetBounds(thumb.current);
    const pointer = cabinetPointerX(event.currentTarget, event.clientX, event.clientY);
    const onThumb = pointer >= bounds.left && pointer <= bounds.right;
    const grabOffset = onThumb ? pointer - bounds.left : bounds.width / 2;
    drag.current = { pointer: event.pointerId, grabOffset };
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    onChange(offsetAt(event, grabOffset));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    onChange(offsetAt(event, drag.current.grabOffset));
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    const positions: Record<string, number> = {
      ArrowLeft: index - 1, ArrowDown: index - 1,
      ArrowRight: index + 1, ArrowUp: index + 1,
      PageUp: index + advance, PageDown: index - advance,
      Home: 0, End: max,
    };
    if (!(event.key in positions)) return;
    event.preventDefault();
    onChange(Math.max(0, Math.min(max, positions[event.key])));
  }

  const style = {
    '--thumb-share': `${historyThumbFraction(history.length, visible) * 100}%`,
    '--thumb-progress': max ? index / max : 0,
  } as CSSProperties;

  return (
    <div
      ref={track}
      className={`history-position ${dragging ? 'dragging' : ''}`}
      role="slider"
      tabIndex={max ? 0 : -1}
      aria-label="History position"
      aria-disabled={!max}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={index}
      aria-valuetext={history.length ? `Entries ${index + 1}–${Math.min(index + visible, history.length)} of ${history.length}` : 'No history'}
      style={style}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onKeyDown={keyboard}
    >
      <span ref={thumb} className="history-thumb" aria-hidden="true" />
    </div>
  );
}
