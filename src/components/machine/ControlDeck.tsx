import { TooltipButton } from './TooltipButton';
import { PreviousRollMetrics } from './PreviousRollMetrics';
import { TokenMeter } from './TokenMeter';
import { TableLimitSummary } from './TableLimitSummary';
import { HOUSE_RULES } from '../../game/gameConfig';
import type { Action, GameState } from '../../game/state';
import { validateRoll } from '../../game/rules';
import { displayedWorking } from '../../game/workingState';
import { clearingAction } from '../../game/wagerRemoval';

const WORKING_TOOLTIP = 'Applies to Place, Buy, Lay, Hardways, and Odds bets.';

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
          <TooltipButton
            tooltip={WORKING_TOOLTIP}
            className="working-toggle"
            data-working={working}
            aria-label={`Turn ${working ? 'off' : 'on'} bets`}
            disabled={busy}
            onClick={() => dispatch({ type: 'toggleWorking' })}
          >
            Turn {working ? 'Off' : 'On'} Bets
          </TooltipButton>
        </div>
        <TokenMeter
          label="Total Wager"
          amount={workingTotal}
          className={`total-wager ${status}`}
        />
        <PreviousRollMetrics metrics={state.lastRoll} />
      </div>
      {showLimits && <TableLimitSummary />}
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
          aria-description={!valid ? message : undefined}
          aria-disabled={!valid || busy}
          disabled={busy}
          onClick={onRoll}
        >{rolling ? 'Rolling…' : busy ? 'Paying…' : 'Roll'}</button>
      </div>
    </footer>
  );
}
