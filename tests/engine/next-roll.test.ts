import { describe, expect, it } from 'vitest';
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
    expect(DEV_ROLL_TIMING.stepMs).toBe(200);
    expect(DEV_ROLL_TIMING.prePulseMs).toBe(200);
    expect(DEV_ROLL_TIMING.growMs).toBe(250);
    expect(DEV_ROLL_TIMING.settleMs).toBe(350);
    expect(DEV_ROLL_TIMING.holdMs).toBe(400);
  });

  it('holds the confirmation until the configured 2000ms deadline', () => {
    expect(DEV_ROLL_TIMING.registerMs).toBe(800);
    expect(DEV_ROLL_TIMING.registerMs + DEV_ROLL_TIMING.confirmationMs).toBe(2000);
  });
});
