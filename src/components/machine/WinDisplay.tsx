import { cabinetBounds } from '../../layout/cabinetCoordinates';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { formatWinningMessage } from '../../game/statusMessages';
import { animatedWinningAmount, WIN_TIMING, winningScale, progress } from '../../presentation/winTiming';
import type { PlayerFeedback } from '../../presentation/playerFeedback';
import { CenteredReadout } from './CenteredReadout';

/** Explicit interface references use optical caps; only puck references are italic. */
function TableMessage({ text }: { text: string }) {
  return (
    <span className="table-message readout-ink">
      {text.split(/(\(PUCK (?:ON|OFF)\)|\bCOME\b|\bDON’T COME\b|\bDON'T COME\b|come-out|point is established|established point)/g).map((part, index) => (
        part.startsWith('(PUCK ') ? <span key={index} className="message-interface message-puck">{part}</span>
          : /^(COME|DON[’']T COME)$/.test(part) ? <span key={index} className="message-interface">{part}</span>
          : /^(come-out|point is established|established point)$/.test(part) ? <strong key={index} className="message-term">{part}</strong>
          : part
      ))}
    </span>
  );
}

interface Props {
  amount: number;
  feedback?: PlayerFeedback;
  rolling: boolean;
  elapsed?: number | null;
}

export function WinDisplay({ amount, rolling, elapsed, feedback }: Props) {
  const display = useRef<HTMLDivElement>(null);
  const [maximumWidth, setMaximumWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = display.current;
    if (!element) return;
    const header = element.closest('.shell-header');
    const meter = header?.querySelector('.game-tokens');
    const brand = header?.querySelector('.brand h1');
    const shell = element.closest<HTMLElement>('.app-shell');
    if (!header || !meter || !brand || !shell) return;

    function fit() {
      if (!element || !meter || !brand || !shell) return;
      const bounds = cabinetBounds(element);
      const center = (bounds.left + bounds.right) / 2;
      const scale = cabinetBounds(shell).width / shell.offsetWidth;
      const free = Math.min(cabinetBounds(meter).left - center,
        center - cabinetBounds(brand).right);
      setMaximumWidth(Math.max(1, 2 * free / scale - 12));
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const active = !rolling && amount > 0 && elapsed !== null;
  const animated = active && elapsed !== undefined;
  const scale = animated ? winningScale(elapsed) : 1;
  const value = animated ? animatedWinningAmount(amount, elapsed) : amount;
  const opacity = animated ? Math.max(0, Math.min(1,
    1 - (elapsed - WIN_TIMING.countMs - WIN_TIMING.holdMs) / WIN_TIMING.shrinkMs)) : 1;

  const warmth = animated ? Math.min(progress(elapsed, WIN_TIMING.growMs), opacity) : Number(active);
  const message = !rolling && !active ? feedback?.text : '';
  return (
    <div ref={display} className={`win-display recessed-display${animated ? ' win-active' : ''}`}
      data-tone={active ? 'win' : feedback?.tone}
      data-message={message ? true : undefined}
      style={animated ? { transform: `scale(${scale})`, maxWidth: maximumWidth === null ? undefined : maximumWidth / scale, '--win-ink-opacity': opacity, '--win-warmth': `${warmth * 100}%` } as CSSProperties : { '--win-warmth': `${warmth * 100}%` } as CSSProperties}
      role="status" aria-live="polite" aria-label={active ? "Winning return" : "Table message"}>
      {active ? <CenteredReadout text={formatWinningMessage(value)} /> : message && <TableMessage text={message} />}
    </div>
  );
}
