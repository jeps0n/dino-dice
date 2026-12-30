import { PreviousRollMetrics } from './PreviousRollMetrics';
import { TokenMeter } from './TokenMeter';
import { HOUSE_RULES } from '../../game/gameConfig';
import type { Action, GameState } from '../../game/state';
import { validateRoll } from '../../game/rules';
import { displayedWorking } from '../../game/workingState';
import { clearingAction } from '../../game/wagerRemoval';

interface Props {
  state: GameState;
  dispatch: (action: Action) => void;
  onRoll: () => void;
  rolling: boolean;
  busy?: boolean;
  devArmed?: boolean;
  showLimits?: boolean;
}

export function ControlDeck({ state, dispatch, onRoll, rolling, busy = rolling, devArmed = false, showLimits = false }: Props) {
  const { workingTotal, valid, status, message } = validateRoll(state);
  const working = displayedWorking(state);
  const clear = clearingAction(state);
  return (
    <footer className="control-deck">
      <div className="balance-deck">
        <div className="working-control">
          <div className="working-readout control-label">
            <span>Bets Are:</span>
            <strong className={working ? 'working-on' : ''}>{working ? 'ON' : 'OFF'}</strong>
          </div>
          <button
            className="working-toggle"
            aria-label={`Turn ${working ? 'off' : 'on'} bets`}
            title={state.workingOverride === null
              ? 'Place, Buy and Hardways are off on the come-out. Lay works by default.'
              : 'Applies to Place, Buy, Hardways, Lay and Odds. Line bets always work.'}
            disabled={busy}
            onClick={() => dispatch({ type: 'toggleWorking' })}
          >
            Turn {working ? 'Off' : 'On'} Bets
          </button>
        </div>
        <TokenMeter
          label="Total Wager"
          amount={workingTotal}
          className={`total-wager ${status}`}
        />
        <PreviousRollMetrics metrics={state.lastRoll} />
      </div>
      {showLimits && (
        <div className="table-limit-summary">
          <span className="control-label">TABLE MAX</span>
          <strong className="limit-maximum">{HOUSE_RULES.maximumTotal}</strong>
        </div>
      )}
      <div className="chip-picker" aria-label="Select wager denomination">
        {HOUSE_RULES.chipDenominations.map(amount => (
          <button
            key={amount}
            data-value={amount}
            className={`chip ${state.chip === amount ? 'selected' : ''}`}
            aria-label={`Select ${amount} token denomination`}
            aria-pressed={state.chip === amount}
            disabled={busy}
            onClick={() => dispatch({ type: 'selectChip', amount })}
          >{amount}</button>
        ))}
      </div>
      <div className="deck-actions">
        <button
          className="utility-button clear"
          disabled={clear.kind === 'none' || busy}
          onClick={() => dispatch({ type: 'clear' })}
        >{clear.kind === 'last' ? 'Clear Last Bet' : 'Clear All Bets'}</button>
        <button
          className={`primary-button roll ${busy ? 'rolling-status' : ''} ${import.meta.env.DEV && devArmed ? 'dev-armed' : ''}`}
          title={!valid ? message : undefined}
          disabled={!valid || busy}
          onClick={onRoll}
        >{rolling ? 'Rolling…' : busy ? 'Paying…' : 'Roll'}</button>
      </div>
    </footer>
  );
}
