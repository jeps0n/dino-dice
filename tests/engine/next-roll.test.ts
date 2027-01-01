import { describe, expect, it, vi } from 'vitest';
import { DEV_ROLL_TIMING, confirmationLabel, createNextRoll, nextRollHeading, selectedRollValue, toggleFace } from '../../src/dev/nextRoll';
import type { DicePair } from '../../src/game/dice';

describe('Developer dice selection', () => {
  it('toggles a selected face independently and commits a complete pair only', () => {
    expect(toggleFace(4, 4)).toBeNull();
    expect(toggleFace(4, 6)).toBe(6);
    const slot = createNextRoll();
    slot.arm([4, 6]);
    expect(nextRollHeading(slot.getSnapshot())).toBe('NEXT ROLL: 10');
    expect(slot.consume()).toEqual([4, 6]);
    expect(slot.consume()).toBeNull();
  });

  it.each([[null, 6], [4, null], [null, null]])('rejects incomplete draft %j without overwriting the committed roll', (first, second) => {
    const slot = createNextRoll();
    slot.arm([5, 6]);
    slot.arm([first, second] as unknown as DicePair);
    expect(slot.getSnapshot()).toEqual([5, 6]);
    expect(slot.consume()).toEqual([5, 6]);
  });

  it('distinguishes the unarmed heading and incomplete draft from a complete selection', () => {
    expect(nextRollHeading(null)).toBe('NEXT ROLL: RANDOM');
    expect(selectedRollValue([null, null])).toBe('-');
    expect(selectedRollValue([4, null])).toBe('-');
    expect(selectedRollValue([null, 6])).toBe('-');
    expect(selectedRollValue([4, 6])).toBe('4 + 6 = 10');
  });

  it.each(['arm','disarm'] as const)('renders every %s confirmation beat', operation => {
    const verb = operation.toUpperCase();
    expect(confirmationLabel(operation,'idle')).toBe(verb);
    expect(Array.from({length: DEV_ROLL_TIMING.steps},(_,i) => confirmationLabel(operation,'registering',i)))
      .toEqual([verb+'ING',verb+'ING.',verb+'ING..',verb+'ING...']);
    expect(confirmationLabel(operation,'confirmed')).toBe(verb+'ED');
    expect(DEV_ROLL_TIMING.stepMs).toBe(100);
    expect(DEV_ROLL_TIMING.prePulseMs).toBe(200);
    expect(DEV_ROLL_TIMING.growMs).toBe(200);
    expect(DEV_ROLL_TIMING.settleMs).toBe(300);
    expect(DEV_ROLL_TIMING.holdMs).toBe(400);
  });

  it('holds the confirmation until the configured 1500ms deadline', () => {
    expect(DEV_ROLL_TIMING.registerMs).toBe(400);
    expect(DEV_ROLL_TIMING.registerMs + DEV_ROLL_TIMING.confirmationMs).toBe(1500);
  });
});

describe('Developer roll slot ownership', () => {
  it('copies an armed pair so later draft changes cannot alter the committed dice', () => {
    const slot = createNextRoll();
    const draft: [4 | 6, 5] = [4, 5];
    slot.arm(draft);
    draft[0] = 6;
    expect(slot.getSnapshot()).toEqual([4, 5]);
    expect(slot.consume()).toEqual([4, 5]);
  });

  it('notifies subscribed controls on arm and consumption and detaches on unsubscribe', () => {
    const slot = createNextRoll();
    const listener = vi.fn(() => slot.getSnapshot());
    const unsubscribe = slot.subscribe(listener);
    slot.arm([2, 3]);
    slot.consume();
    expect(listener.mock.results.map(result => result.value)).toEqual([[2, 3], null]);
    unsubscribe();
    slot.arm([5, 6]);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
