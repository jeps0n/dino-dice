import { HARDWAY_IDS, ONE_ROLL_IDS, type BetId } from '../../game/bets';
import { HOP_IDS, HOP_ROWS, hopId, hopPayout } from '../../game/hops';
import { workingWagerTotal } from '../../game/workingState';
import { formatTokenAmount } from '../../game/tokens';
import { CenteredReadout } from '../machine/CenteredReadout';
import { type BetZoneProps } from './BetZone';
import { MarkedRegion } from './SpecialtyRegion';
import { Propositions } from './Propositions';

const SPECIALTY_TABS = [
  { id: 'classic', label: 'HARDWAYS & PROPS', wagers: [...HARDWAY_IDS, ...ONE_ROLL_IDS] },
  { id: 'hop', label: 'HOP BETS', wagers: HOP_IDS },
] as const satisfies readonly { id: string; label: string; wagers: readonly BetId[] }[];

function HopBets(zone: BetZoneProps) {
  return (
    <section className="hop-panel collection-frame" aria-label="Hop wagers">
      <div className="prop-heading">HOP BETS</div>
      {HOP_ROWS.map((row, index) => (
        <div key={index} className={`hop-row${index === 0 ? ' hop-sevens' : ''}`}>
          {row.map((faces, column) => (
            <MarkedRegion
              key={hopId(faces)}
              {...zone}
              id={hopId(faces)}
              faces={faces}
              total={faces[0] + faces[1]}
              multiplier={hopPayout(faces)}
              side={index === 0 ? 'center' : column === 0 ? 'left' : 'right'}
            />
          ))}
        </div>
      ))}
    </section>
  );
}

export type SpecialtyTab = typeof SPECIALTY_TABS[number]['id'];

export function SpecialtyRail({ activeTab, onTabChange, ...zone }: BetZoneProps & { activeTab: SpecialtyTab; onTabChange?: (tab: SpecialtyTab) => void }) {
  return (
    <aside className="propositions" aria-label="Specialty wagers">
      <div className="specialty-tabs" role="tablist" aria-label="Specialty wager views">
        {SPECIALTY_TABS.map(tab => (
          <button
            key={tab.id}
            id={`specialty-tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            disabled={zone.locked}
            aria-controls="specialty-panel"
            onClick={() => onTabChange?.(tab.id)}
          >
            <strong className="specialty-tab-count"><CenteredReadout text={formatTokenAmount(workingWagerTotal(zone.state, tab.wagers))} /></strong>
            <span>{tab.id === 'classic' ? <>HARDWAYS <span className="specialty-connector">&amp;</span> PROPS</> : tab.label}</span>
          </button>
        ))}
      </div>
      <div id="specialty-panel" role="tabpanel" aria-labelledby={`specialty-tab-${activeTab}`} className="specialty-panel">
        {activeTab === 'classic' ? <Propositions {...zone} /> : <HopBets {...zone} />}
      </div>
    </aside>
  );
}
