import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isAttractState } from './game/rollMetrics';
import { AttractScreen } from './components/machine/AttractScreen';
import { BettingSurface } from './components/table/BettingSurface';
import type { SpecialtyTab } from './components/table/SpecialtyRail';
import { PocketDialog } from './components/dialogs/PocketDialog';
import { DemBonezBonus } from './components/upperDeck/DemBonezBonus';
import { Dice } from './components/upperDeck/Dice';
import { RollHistory } from './components/upperDeck/RollHistory';
import { OddsDialog } from './components/dialogs/OddsDialog';
import { ControlDeck } from './components/machine/ControlDeck';
import { MachineHeader } from './components/machine/MachineHeader';
import { rollAnnouncement } from './game/history';
import { createNextRoll } from './dev/nextRoll';
import type { DicePair } from './game/dice';
import { DevErrorBoundary } from './dev/DevErrorBoundary';
import { ViewportFrame } from './layout/ViewportFrame';
import { useGameSession } from './session/useGameSession';
import { useSessionExhaustion } from './session/useSessionExhaustion';
import { PayoutTokens } from './presentation/PayoutTokens';
import { displayedBalance } from './presentation/rollPresentation';
import { MobileExit } from './mobile/MobileExit';

const noSubscription = () => () => {};
const emptySnapshot = () => null;
const DevDialog = import.meta.env.DEV ? lazy(() => import('./dev/DevDialog')) : null;

export function App({ active = true, embedded = false }: { active?: boolean; embedded?: boolean } = {}) {
  const [oddsSuggestions, setOddsSuggestions] = useState(true);
  const [specialtyTab, setSpecialtyTab] = useState<SpecialtyTab>('classic');
  const { state, oddsPending, offer, choices, finishOdds, feedback, dispatch, rolling, busy, startRoll, presentation, elapsed, reducedMotion, resetPreferences } = useGameSession(oddsSuggestions);
  const [showLimits, setShowLimits] = useState(false);
  // Keep limits available while wagering. Only an accepted roll closes them.
  useLayoutEffect(() => {
    if (rolling) setShowLimits(false);
  }, [rolling]);
  const [pocketOpen, setPocketOpen] = useState(false);
  const devBusy = useRef(false);
  const [devOpen, setDevOpen] = useState(false);
  const [nextRoll] = useState(() => import.meta.env.DEV ? createNextRoll() : null);
  const armed = useSyncExternalStore(
    nextRoll?.subscribe ?? noSubscription,
    nextRoll?.getSnapshot ?? emptySnapshot,
    emptySnapshot,
  );

  const { attract, countdown, closed } = useSessionExhaustion(isAttractState(state), busy, !active);
  useLayoutEffect(() => {
    if (!closed) return;
    setShowLimits(false);
    setOddsSuggestions(true);
    setSpecialtyTab('classic');
    resetPreferences();
  }, [closed, resetPreferences]);
  const gameTokens = presentation && !reducedMotion ? displayedBalance(presentation, elapsed) : state.credits;

  useEffect(() => {
    if (!import.meta.env.DEV || !active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.code === 'KeyD' &&
          !event.repeat && !busy && !pocketOpen && !oddsPending && !attract && !devBusy.current) {
        event.preventDefault();
        setDevOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, busy, pocketOpen, oddsPending, attract]);

  const needsTokens = attract && !pocketOpen && state.pocket > 0;

  const closeDeveloper = useCallback(() => setDevOpen(false), []);
  const commitDeveloper = useCallback((pair: DicePair | null) => {
    if (!busy) nextRoll?.arm(pair);
  }, [busy, nextRoll]);

  function openPocket() {
    if (busy) return;
    if (oddsPending) finishOdds(undefined, true);
    setPocketOpen(true);
  }

  return (
    <ViewportFrame embedded={embedded} overlays={
      <>
        {import.meta.env.DEV && DevDialog && devOpen && (
          <DevErrorBoundary onFailure={() => {
            setDevOpen(false);
          }}>
            <Suspense fallback={null}>
            <DevDialog
              armed={armed}
              active={active}
              onClose={closeDeveloper}
              onBusyChange={busy => { devBusy.current = busy; }}
              onCommit={commitDeveloper}
            />
            </Suspense>
          </DevErrorBoundary>
        )}
        {offer && !pocketOpen && <OddsDialog active={active} offer={offer} choices={choices} onFinish={finishOdds} />}
        <PocketDialog
          state={state}
          open={pocketOpen}
          active={active}
          onInsert={amounts => dispatch({ type: 'insert-staged', amounts })}
          onPocket={() => dispatch({ type: 'pocket' })}
          onClose={() => setPocketOpen(false)}
        />
      </>
    }>
      <div className="outer-header">
        <span className="virtual-note">Virtual tokens only</span>
        <div className="outer-header-actions">
          <button
            className={`pocket-access ${needsTokens ? 'needs-tokens' : ''}`}
            disabled={busy}
            onClick={openPocket}
          >
            My Pocket
          </button>
          {embedded && !pocketOpen && <MobileExit />}
        </div>
      </div>
      <div className="machine">
        <div className="machine-content" inert={attract || oddsPending}>
          <MachineHeader
            state={state}
            oddsSuggestions={oddsSuggestions}
            onToggleOddsSuggestions={() => setOddsSuggestions(enabled => !enabled)}
            showLimits={showLimits}
            rolling={rolling}
            busy={busy}
            gameTokens={gameTokens}
            winElapsed={presentation && !reducedMotion ? elapsed : null}
            showWin={!!presentation}
            feedback={countdown ? { text: countdown, tone: 'countdown' } : busy ? undefined : feedback}
            onPocketAll={() => {
              dispatch({ type: 'pocket' });
              setPocketOpen(true);
            }}
          />
          <div className="upper-deck">
            <Dice dice={state.dice} rolling={rolling} announcement={rollAnnouncement(state.history[0])} />
            <RollHistory history={state.history} />
            <DemBonezBonus showLimits={showLimits} state={state} locked={busy} onPlace={id => dispatch({ type: 'place', id })} />
          </div>
          <BettingSurface
            state={state}
            specialtyTab={specialtyTab}
            onSpecialtyTabChange={setSpecialtyTab}
            rolling={busy}
            showLimits={showLimits}
            onToggleLimits={() => setShowLimits(visible => !visible)}
            onResetPoint={() => dispatch({ type: 'reset-point' })}
            onPlace={id => dispatch({ type: 'place', id })}
          />
          <ControlDeck
            showLimits={showLimits}
            state={state}
            dispatch={dispatch}
            rolling={rolling}
            busy={busy}
            onRoll={() => startRoll(import.meta.env.DEV ? nextRoll?.consume : undefined)}
            devArmed={import.meta.env.DEV && !!armed}
          />
        </div>
        {attract && <AttractScreen />}
        {offer && !pocketOpen && <div className="odds-veil" aria-hidden="true" onClick={() => finishOdds()} />}
        {active && presentation && !reducedMotion && <PayoutTokens presentation={presentation} elapsed={elapsed} />}
      </div>
    </ViewportFrame>
  );
}
