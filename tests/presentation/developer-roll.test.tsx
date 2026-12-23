import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DevDialog from '../../src/dev/DevDialog';
import { createNextRoll } from '../../src/dev/nextRoll';
describe('Single-use developer roll slot', () => {
  it('starts empty and consumes a pair exactly once', () => {
    const slot = createNextRoll();
    expect(slot.consume()).toBeNull();
    slot.arm([5,6]);
    expect(slot.consume()).toEqual([5,6]);
    expect(slot.consume()).toBeNull();
  });
  it('replaces or cancels the next roll before consumption', () => {
    const slot = createNextRoll();
    slot.arm([1,1]); slot.arm([6,6]);
    expect(slot.consume()).toEqual([6,6]);
    slot.arm([3,4]); slot.arm(null);
    expect(slot.consume()).toBeNull();
  });
});

describe('Committed developer roll presentation', () => {
  it('shows RANDOM until a roll is committed', () => {
    const markup = renderToStaticMarkup(<DevDialog armed={null} onClose={() => {}} onCommit={() => {}} />);
    expect(markup).toContain('NEXT ROLL: RANDOM');
    expect(markup).not.toContain('DISARM');
    expect(markup).toContain('<strong>-</strong>');
    expect(markup).toMatch(/<button[^>]*class="dev-action dev-arm[^>]*disabled=""[^>]*>ARM/);
  });

  it('reopens showing the committed total and selected faces', () => {
    const markup = renderToStaticMarkup(<DevDialog armed={[6, 5]} onClose={() => {}} onCommit={() => {}} />);
    expect(markup).toContain('NEXT ROLL: 11');
    expect(markup).toContain('6 + 5 = 11');
    expect(markup).toContain('DISARM');
  });

  it('notifies the UI only when the committed slot is changed or consumed', () => {
    const slot = createNextRoll();
    const seen: ReturnType<ReturnType<typeof createNextRoll>["getSnapshot"]>[] = [];
    const unsubscribe = slot.subscribe(() => { seen.push(slot.getSnapshot()); });
    slot.arm([6, 5]);
    // A discarded draft is not a committed change.
    const draft = [2, 2];
    expect(draft).not.toEqual(slot.getSnapshot());
    expect(slot.consume()).toEqual([6, 5]);
    expect(seen).toEqual([[6, 5], null]);
    unsubscribe();
    slot.arm([2, 2]);
    expect(seen).toHaveLength(2);
  });
});
