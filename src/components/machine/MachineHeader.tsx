import type { PlayerFeedback } from '../../presentation/playerFeedback';
import { DinoEgg } from './DinoEgg';
import { WinDisplay } from './WinDisplay';
import { TokenMeter } from './TokenMeter';
import { pocketableTotal } from '../../game/pocket';
import type { GameState } from '../../game/state';

interface Props {
  state: GameState;
  rolling: boolean;
  busy?: boolean;
  gameTokens?: number;
  winElapsed?: number | null;
  showWin?: boolean;
  feedback?: PlayerFeedback;
  onPocketAll: () => void;
}

export function MachineHeader({ state, rolling, busy = rolling, gameTokens = state.credits, winElapsed, showWin = true, feedback, onPocketAll }: Props) {
  return (
    <header className="shell-header">
      <div className="brand">
        <h1><DinoEgg />Dino Dice</h1>
      </div>
      <WinDisplay feedback={feedback} amount={showWin ? state.lastRoll.winningReturn : 0} sequence={state.rollSequence} rolling={rolling} elapsed={showWin && winElapsed === null ? undefined : winElapsed} />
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
