import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { HistoryScrubber } from './HistoryScrubber';
import { HOUSE_RULES } from '../../game/gameConfig';
import { maxHistoryOffset, nextHistoryOffset, rollTone, isRollRecord, type HistoryRecord } from '../../game/history';

const { visible, animationMs, gapPx } = HOUSE_RULES.history;

export function RollHistory({ history }: { history: readonly HistoryRecord[] }) {
  const [offset, setOffset] = useState(0);
  const [moving, setMoving] = useState(false);
  const [pulse, setPulse] = useState<-1 | 1 | 0>(0);
  const timer = useRef<number | null>(null);
  const busy = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const max = maxHistoryOffset(history.length);
  const index = Math.min(offset, max);
  // Completed rolls return to the newest view without animating a stale chain.
  useLayoutEffect(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    animation.current?.cancel();
    animation.current = null;
    busy.current = false;
    setOffset(0);
    setMoving(false);
    setPulse(0);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      animation.current?.cancel();
    };
  }, [history]);

  function navigate(direction: -1 | 1) {
    if (busy.current) return;
    const next = nextHistoryOffset(index, history.length, direction);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    busy.current = true;
    setMoving(next !== index && !reduced);
    if (next !== index && !reduced && strip.current) {
      const translate = (position: number) => `translateX(calc(${-position * 100 / visible}% - ${position * gapPx / visible}px))`;
      animation.current?.cancel();
      animation.current = strip.current.animate(
        [{ transform: translate(index) }, { transform: translate(next) }],
        { duration: animationMs, easing: 'cubic-bezier(.25,.65,.3,1)' }
      );
    }
    setPulse(direction);
    setOffset(next);
    timer.current = window.setTimeout(() => {
      busy.current = false;
      animation.current?.cancel();
      animation.current = null;
      setMoving(false);
      setPulse(0);
      timer.current = null;
    }, reduced ? 0 : animationMs);
  }

  // Scrubbing interrupts any in-flight chevron animation without waiting.
  function scrub(next: number) {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    animation.current?.cancel();
    animation.current = null;
    busy.current = false;
    setMoving(false);
    setPulse(0);
    setOffset(Math.max(0, Math.min(max, next)));
  }

  const stripStyle = {
    '--visible': visible,
    '--history-gap': `${gapPx}px`,
    '--history-offset': index,
    '--history-duration': `${animationMs}ms`,
  } as CSSProperties;
  const count = Math.max(visible, history.length);
  return <section className="roll-history" aria-label="Roll history" style={stripStyle}>
    <div className="history-heading">ROLL HISTORY</div>
    <div className="history-track">
      <button
        className={`history-chevron ${pulse === -1 ? 'pulse' : ''}`}
        aria-label="Newer rolls"
        aria-disabled={index === 0 || moving}
        onClick={() => navigate(-1)}
      >‹</button>
      <div className="history-window">
        <div ref={strip} className={`history-cards ${moving ? 'moving' : ''}`}>
          {Array.from({ length: count }, (_, i) => {
            const record = history[i];
            return <span
              className={`history-card ${record ? rollTone(record) : 'empty'}`}
              key={i}
              aria-hidden={i < index || i >= index + visible}
              aria-label={isRollRecord(record) ? `Rolled ${record.total}` : record ? 'Reset point' : 'Empty slot'}
            >{isRollRecord(record) ? record.total : record ? <span>RESET<br />POINT</span> : '—'}</span>;
          })}
        </div>
      </div>
      <button
        className={`history-chevron ${pulse === 1 ? 'pulse' : ''}`}
        aria-label="Older rolls"
        aria-disabled={index === max || moving}
        onClick={() => navigate(1)}
      >›</button>
    </div>
    <HistoryScrubber history={history} index={index} max={max} onChange={scrub} />
    <div className="history-boundaries" aria-live="polite">
      <span className={pulse === -1 && index === 0 ? 'boundary-pulse' : ''}>{index === 0 ? 'Most recent' : `${index + 1}–${Math.min(index + visible, history.length)} of ${history.length}`}</span>
      <span className={pulse === 1 && index === max ? 'boundary-pulse' : ''}>{index === max ? 'End of history' : ''}</span>
    </div>
  </section>;
}
