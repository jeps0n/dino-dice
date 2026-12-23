import { payoutLabel } from '../../game/payouts';
import { BONUS_GROUPS, bonusPayout } from '../../game/settlement/bonus';
import { useBonusEffects } from '../../presentation/useBonusEffects';
import { BetZone, type BetZoneProps } from '../table/BetZone';

function BoneUnderlay() {
  return (
    <svg className="bonus-bone" viewBox="0 0 160 64" preserveAspectRatio="none" aria-hidden="true">
      <path d="M28 20 C22 2 4 4 3 17 C2 25 7 30 12 32 C1 37 1 51 12 57 C21 62 28 55 30 44 L130 44 C132 55 139 62 148 57 C159 51 159 37 148 32 C153 30 158 25 157 17 C156 4 138 2 132 20 Z" />
    </svg>
  );
}

export function DemBonezBonus({ state, ...zone }: BetZoneProps) {
  const effects = useBonusEffects(state);

  return (
    <section className="marquee" aria-label="Dem Bonez Bonus">
      <div className="ats-label">DEM BONEZ BONUS</div>
      <div className="ats-groups">
        {BONUS_GROUPS.map(({ id, name, numbers }) => {
          const completed = effects.completed.includes(id);
          const collected = numbers.filter(number => state.bonus.seen.includes(number));

          return (
            <div className={`ats-group${completed ? ' bonus-completed' : ''}`} key={id}>
              <div className="ats-title">
                <strong>{name}</strong>
                <span className="payout-label">{payoutLabel(bonusPayout(id))}</span>
              </div>
              <div className="bonus-bone-wrap">
                <BoneUnderlay />
                <BetZone {...zone} state={state} id={id} className="bonus-disc" label={`${name} bonus`}>
                  BET
                </BetZone>
              </div>
              <div className="ats-numbers">
                {numbers.map(number => (
                  <span key={number} className={[
                    collected.includes(number) ? 'achieved' : '',
                    effects.collected.includes(number) ? 'newly-collected' : '',
                  ].filter(Boolean).join(' ')}>
                    {number}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
