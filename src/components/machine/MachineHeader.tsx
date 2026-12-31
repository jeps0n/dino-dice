import { useLayoutEffect, useRef } from 'react';
import type { PlayerFeedback } from '../../presentation/playerFeedback';
import { DinoEgg } from './DinoEgg';
import { WinDisplay } from './WinDisplay';
import { WagerLimitLegend } from '../table/WagerLimitLegend';
import { PreferenceToggle } from './PreferenceToggle';
import { TokenMeter } from './TokenMeter';
import { pocketableTotal } from '../../game/pocket';
import type { GameState } from '../../game/state';

interface Props {
  state: GameState;
  oddsSuggestions?: boolean;
  onToggleOddsSuggestions?: () => void;
  rolling: boolean;
  busy?: boolean;
  gameTokens?: number;
  winElapsed?: number | null;
  showWin?: boolean;
  showLimits?: boolean;
  feedback?: PlayerFeedback;
  onPocketAll: () => void;
}

export function MachineHeader({ state, rolling, busy = rolling, gameTokens = state.credits, winElapsed, showWin = true, showLimits = false, oddsSuggestions = true, onToggleOddsSuggestions, feedback, onPocketAll }: Props) {
  const header = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = header.current;
    const title = element?.querySelector<HTMLElement>('.brand h1');
    const brand = element?.querySelector<HTMLElement>('.brand');
    const message = element?.querySelector<HTMLElement>('.win-display');
    if (!showLimits || !element || !title || !brand || !message) return;
    function alignLegend() {
      if (!element || !title || !brand || !message) return;
      // Offset geometry stays in cabinet coordinates even when rotated or scaled.
      const titleEnd = brand.offsetLeft + title.offsetLeft + title.offsetWidth;
      const center = (titleEnd + message.offsetLeft) / 2;
      element.style.setProperty('--legend-center', `${center}px`);
    }
    alignLegend();
    const observer = new ResizeObserver(alignLegend);
    [element, title, message].forEach(target => observer.observe(target));
    return () => observer.disconnect();
  }, [showLimits]);

  return (
    <header className="shell-header" ref={header}>
      <div className="brand">
        <h1><DinoEgg />Dino Dice</h1>
      </div>
      <WinDisplay feedback={feedback} amount={showWin ? state.lastRoll.winningReturn : 0} rolling={rolling} elapsed={showWin && winElapsed === null ? undefined : winElapsed} />
      {showLimits && <WagerLimitLegend />}
      {onToggleOddsSuggestions && (
        <PreferenceToggle kind="odds-suggestions" enabled={oddsSuggestions}
          onToggle={onToggleOddsSuggestions} />
      )}
      <div className="header-balances">
        <TokenMeter label="Game Tokens" amount={gameTokens} className="game-tokens" />
        <button
          className="utility-button pocket-all"
          disabled={!pocketableTotal(state) || busy}
          onClick={onPocketAll}
        >
          Pocket All Game Tokens
        </button>
      </div>
    </header>
  );
}
