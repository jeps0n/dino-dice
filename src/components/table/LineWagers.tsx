import { BetZone, type BetZoneProps } from './BetZone';
import { BarIndicator } from './BarIndicator';

export function LineWagers(zone: BetZoneProps) {
  return (
    <>
      <div className="line-row collection-frame">
        <BetZone {...zone} id="dont-pass-odds" className="odds-zone wrong-odds" label="Don't Pass odds">ODDS</BetZone>
        <BetZone {...zone} id="dont-pass" className="line-zone" label="Don't Pass">
          <span className="bar-label">
            <span className="primary-wager-title">DON’T PASS</span>
            <BarIndicator />
          </span>
        </BetZone>
      </div>
      <div className="line-row collection-frame">
        <BetZone {...zone} id="pass-odds" className="odds-zone" label="Pass odds">ODDS</BetZone>
        <BetZone {...zone} id="pass" className="line-zone pass" label="Pass Line">PASS LINE</BetZone>
      </div>
    </>
  );
}
