import { canResetPoint } from '../../game/pointReset';
import { PointPuck } from './PointPuck';
import { POINTS, type Point } from '../../game/gameConfig';
import { numberBet, travelBet, travelOdds } from '../../game/bets';
import { BetZone, type BetZoneProps } from './BetZone';
import { BarIndicator } from './BarIndicator';

function TravelRow({ wrongSide, point, ...zone }: BetZoneProps & { wrongSide?: boolean; point: Point }) {
  const kind = wrongSide ? 'dont-come' : 'come';
  const label = wrongSide ? 'DC' : 'COME';
  return (
    <div className={`travel-row ${wrongSide ? 'wrong-side' : ''}`}>
      <BetZone
        {...zone}
        id={travelOdds(kind, point)}
        className="travel-zone travel-odds"
        label={`${label} odds ${point}`}
      >ODDS</BetZone>
      <BetZone
        {...zone}
        id={travelBet(kind, point)}
        className="travel-zone travel-contract"
        label={`${label} ${point}`}
      >{label}</BetZone>
    </div>
  );
}

export function NumberBoard({ onResetPoint, onToggleLimits, ...zone }: BetZoneProps & { onResetPoint: () => void; onToggleLimits?: () => void }) {
  const { state } = zone;
  const resetAvailable = !zone.locked && canResetPoint(state);
  return (
    <div className="number-board">
      {POINTS.map(point => (
        <div className="number-column collection-frame" key={point} data-point={point}>
          <span className="puck-anchor" data-puck-anchor={point} aria-hidden="true" />
          <BetZone {...zone} id={numberBet('lay', point)} className="number-bet lay" label={`Lay ${point}`}>LAY</BetZone>
          <TravelRow {...zone} point={point} wrongSide />
          <div className={`number-cell ${state.point === point ? 'marked' : ''}`}><strong>{point}</strong></div>
          <TravelRow {...zone} point={point} />
          <div className="place-buy">
            <BetZone {...zone} id={numberBet('place', point)} className="number-bet" label={`Place ${point}`}>PLACE</BetZone>
            <BetZone {...zone} id={numberBet('buy', point)} className="number-bet buy" label={`Buy ${point}`}>BUY</BetZone>
          </div>
        </div>
      ))}
      <div className="dont-come-column collection-frame">
        <BetZone {...zone} id="dont-come" className="dont-come" label="Don't Come">
          <span className="bar-label dont-come-label">
            <span className="primary-wager-title">DON’T<br />COME</span>
            <BarIndicator />
          </span>
        </BetZone>
        <span className="puck-anchor" data-puck-anchor="off" aria-hidden="true" />
        {resetAvailable && (
          <button className="reset-point" type="button" onClick={onResetPoint}>RESET POINT</button>
        )}
      </div>
      {onToggleLimits && (
        <button type="button" className="wager-limit-toggle" aria-label="Show wager limits"
          title="Wager limits: red minimum, green maximum, gold maximum win (including stake)"
          aria-pressed={!!zone.showLimits} onClick={onToggleLimits} disabled={zone.locked}>?</button>
      )}
      <PointPuck point={state.point} />
    </div>
  );
}
