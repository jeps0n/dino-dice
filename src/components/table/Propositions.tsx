import { BetZone, type BetZoneProps } from './BetZone';
import { MarkedRegion, Strip, type EngravedWager } from './SpecialtyRegion';

// Columns share payout tiers for Hardways; proposition rows group the
// extreme outcomes above the combined three/eleven wagers.
const HARDWAYS: readonly EngravedWager[] = [
  { id: 'hard-6', total: 6, faces: [3, 3] },
  { id: 'hard-10', total: 10, faces: [5, 5] },
  { id: 'hard-8', total: 8, faces: [4, 4] },
  { id: 'hard-4', total: 4, faces: [2, 2] },
];

const HORN_NUMBERS: readonly EngravedWager[] = [
  { id: 'horn-2', total: 2, faces: [1, 1] },
  { id: 'horn-12', total: 12, faces: [6, 6] },
  { id: 'horn-3', total: 3, faces: [1, 2] },
  { id: 'horn-11', total: 11, faces: [5, 6] },
];

export function Propositions(zone: BetZoneProps) {
  return (
    <div className="classic-specialty">
      <section className="prop-group collection-frame">
        <div className="prop-heading">HARDWAYS</div>
        <div className="hardways-grid">
          {HARDWAYS.map((bet, index) => (
            <MarkedRegion key={bet.id} {...zone} {...bet} side={index % 2 === 0 ? 'left' : 'right'} />
          ))}
        </div>
      </section>
      <section className="prop-group collection-frame">
        <div className="prop-section-title">PROPOSITIONS</div>
        <div className="one-roll-grid">
          <Strip {...zone} id="any-seven" name="ANY SEVEN" />
          <div className="horn-grid">
            {HORN_NUMBERS.map((bet, index) => (
              <MarkedRegion
                key={bet.id}
                {...zone}
                {...bet}
                side={index % 2 === 0 ? 'left' : 'right'}
                corner={index < 2 ? 'top' : 'bottom'}
              />
            ))}
            <BetZone {...zone} id="horn" className="prop-cell horn-center" label="Horn">HORN</BetZone>
          </div>
          <Strip {...zone} id="c-and-e" name="C & E" />
          <Strip {...zone} id="any-craps" name="ANY CRAPS" />
        </div>
      </section>
    </div>
  );
}
