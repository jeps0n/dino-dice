/** Cancel native touch activation on game buttons and activate once on release.
 * Mouse, keyboard and pointer-driven history scrubbing keep their usual path. */
export function installTouchActivation(root: HTMLElement) {
  const pressed = new Map<number, HTMLButtonElement>();
  const buttonAt = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLButtonElement>('button') : null;

  function start(event: TouchEvent) {
    // Prevent browser selection, magnification and compatibility mouse events
    // throughout the playing surface, including static labels.
    event.preventDefault();
    if (!event.defaultPrevented) return;
    for (const touch of Array.from(event.changedTouches)) {
      const button = buttonAt(touch.target);
      if (!button || !root.contains(button)) continue;
      if (!button.disabled) pressed.set(touch.identifier, button);
    }
  }

  function end(event: TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) {
      const button = pressed.get(touch.identifier);
      pressed.delete(touch.identifier);
      if (!button) continue;
      event.preventDefault();
      if (root.contains(button) && !button.disabled &&
          buttonAt(document.elementFromPoint(touch.clientX, touch.clientY)) === button) {
        button.click();
      }
    }
  }

  function cancel(event: TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) pressed.delete(touch.identifier);
  }

  root.addEventListener('touchstart', start, { passive: false });
  root.addEventListener('touchend', end, { passive: false });
  root.addEventListener('touchcancel', cancel);
  return () => {
    root.removeEventListener('touchstart', start);
    root.removeEventListener('touchend', end);
    root.removeEventListener('touchcancel', cancel);
    pressed.clear();
  };
}
