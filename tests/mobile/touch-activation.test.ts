import { afterEach, describe, expect, it, vi } from 'vitest';
import { installTouchActivation } from '../../src/mobile/touchActivation';

class MockButton extends EventTarget {
  disabled = false;
  click = vi.fn();
  closest() { return this; }
}

function fixture() {
  const root = new EventTarget() as EventTarget & { contains: (node: unknown) => boolean };
  const button = new MockButton();
  const other = new MockButton();
  root.contains = node => node === button || node === other;
  let hit: MockButton | null = button;
  vi.stubGlobal('Element', MockButton);
  vi.stubGlobal('document', { elementFromPoint: () => hit });
  const dispose = installTouchActivation(root as unknown as HTMLElement);

  function send(type: string, identifier = 1, target = button, cancelable = true) {
    const event = new Event(type, { cancelable });
    Object.defineProperty(event, 'changedTouches', {
      value: [{ identifier, target, clientX: 5, clientY: 5 }],
    });
    root.dispatchEvent(event);
    return event;
  }
  return { root, button, other, send, dispose, hit: (node: MockButton | null) => { hit = node; } };
}

afterEach(() => vi.unstubAllGlobals());

describe('Mobile touch activation', () => {
  it('consumes native activation and performs every rapid valid tap once', () => {
    const { button, send, dispose } = fixture();
    for (let i = 0; i < 100; i++) {
      expect(send('touchstart').defaultPrevented).toBe(true);
      expect(send('touchend').defaultPrevented).toBe(true);
      send('touchend');
    }
    expect(button.click).toHaveBeenCalledTimes(100);
    dispose();
  });

  it('does not activate canceled, released-outside or disabled touches', () => {
    const { button, other, send, hit, dispose } = fixture();
    send('touchstart');
    send('touchcancel');
    send('touchend');
    send('touchstart');
    hit(other);
    send('touchend');
    hit(button);
    send('touchstart');
    button.disabled = true;
    send('touchend');
    send('touchstart');
    send('touchend');
    expect(button.click).not.toHaveBeenCalled();
    dispose();
  });

  it('leaves noncancelable native activation and removed handlers alone', () => {
    const { button, send, dispose } = fixture();
    send('touchstart', 1, button, false);
    send('touchend');
    dispose();
    send('touchstart');
    send('touchend');
    expect(button.click).not.toHaveBeenCalled();
  });
});

describe('Touch ownership and containment', () => {
  it('cancels only the specified touch while another finger can complete its own tap', () => {
    const { button, other, send, hit, dispose } = fixture();
    send('touchstart', 1, button);
    send('touchstart', 2, other);
    send('touchcancel', 1, button);
    hit(other);
    send('touchend', 2, other);
    hit(button);
    send('touchend', 1, button);
    expect(button.click).not.toHaveBeenCalled();
    expect(other.click).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('does not activate a button removed from the playing surface during a touch', () => {
    const { root, button, other, send, dispose } = fixture();
    send('touchstart');
    root.contains = node => node === other;
    send('touchend');
    expect(button.click).not.toHaveBeenCalled();
    dispose();
  });
});
