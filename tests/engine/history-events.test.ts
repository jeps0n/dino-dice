import { describe, expect, it } from 'vitest';
import { HOUSE_RULES, POINTS } from '../../src/game/gameConfig';
import { initialState, transition } from '../../src/game/state';
import { newOddsOffers } from '../../src/game/oddsOffers';
import { bonusEffects, emptyBonusEffects } from '../../src/presentation/bonusEffects';
import { appendPointReset, appendRoll, isRollRecord, rollAnnouncement, rollTone } from '../../src/game/history';

describe('History events', () => {
  it.each([null, ...POINTS])('classifies every dice total with point %s', pointBefore => {
    for (let total = 2; total <= 12; total++) {
      const expected = pointBefore === null
        ? [2, 3, 7, 11, 12].includes(total) ? 'blue' : 'neutral'
        : total === 7 ? 'red' : total === pointBefore ? 'blue' : 'neutral';
      expect(rollTone({ total, pointBefore })).toBe(expected);
    }
  });
  it('does not trigger odds offers or bonus effects for a manual point reset', () => {
    const before = { ...initialState(), point: 8 as const, rollSequence: 7 };
    const after = transition(before, { type: 'reset-point' }).state;
    expect(newOddsOffers(before, after)).toEqual([]);
    expect(bonusEffects(before, after)).toEqual(emptyBonusEffects());
    expect(after.lastRoll).toBe(before.lastRoll);
    expect(after.lastWin).toBe(before.lastWin);
  });
  it('stores a distinct event without a dice total and shares the history capacity', () => {
    const rolls = Array.from({ length: HOUSE_RULES.history.capacity }, () => ({ total: 8, pointBefore: null }));
    const history = appendPointReset(rolls, 8);
    expect(history).toHaveLength(HOUSE_RULES.history.capacity);
    expect(isRollRecord(history[0])).toBe(false);
    expect(rollTone(history[0])).toBe('reset');
    expect(rollAnnouncement(history[0])).toBeNull();
    expect(history[1]).toEqual(rolls[0]);
    const next = appendRoll(history, 12, null);
    expect(next[0]).toEqual({ total: 12, pointBefore: null });
    expect(next[1]).toEqual(history[0]);
  });
});
