import { type BetId } from '../../game/bets';
import type { GameState } from '../../game/state';
import { BetZone } from './BetZone';
import { SpecialtyRail, type SpecialtyTab } from './SpecialtyRail';
import { FieldNumbers } from './FieldNumbers';
import { NumberBoard } from './NumberBoard';
import { LineWagers } from './LineWagers';
import { useEqualComeArea } from '../../layout/useEqualComeArea';

interface Props {
  state: GameState;
  onPlace: (id: BetId) => void;
  rolling: boolean;
  onResetPoint: () => void;
  specialtyTab?: SpecialtyTab;
  onSpecialtyTabChange?: (tab: SpecialtyTab) => void;
  showLimits?: boolean;
  onToggleLimits?: () => void;
}

export function BettingSurface({ state, onPlace, rolling, onResetPoint, specialtyTab = 'classic', onSpecialtyTabChange, showLimits = false, onToggleLimits }: Props) {
  const table = useEqualComeArea();
  const zone = { state, onPlace, locked: rolling, showLimits };
  return (
    <main className="surface" aria-label="Betting surface">
      <SpecialtyRail {...zone} activeTab={specialtyTab} onTabChange={onSpecialtyTabChange} />
      <section ref={table} className="table-main" aria-label="Standard craps wagers">
        <NumberBoard {...zone} onResetPoint={onResetPoint} onToggleLimits={onToggleLimits} />
        <div className="collection-frame single-wager-frame come-frame">
          <BetZone {...zone} id="come" className="wide-zone come" label="Come">COME</BetZone>
        </div>
        <div className="field-row">
          <div className="collection-frame single-wager-frame field-frame">
            <BetZone {...zone} id="field" className="wide-zone field" label="Field">
              <FieldNumbers />
              <strong>FIELD</strong>
            </BetZone>
          </div>
          <div className="big-pair collection-frame">
            {([6, 8] as const).map(number => (
              <BetZone {...zone} id={`big-${number}`} className="big-number" key={number}>
                <span>BIG</span>
                <strong>{number}</strong>
              </BetZone>
            ))}
          </div>
        </div>
        <LineWagers {...zone} />
      </section>
    </main>
  );
}
