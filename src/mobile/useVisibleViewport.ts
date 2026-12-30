import { useLayoutEffect, useRef } from 'react';

/** Read the current visible rectangle; never retain a historical minimum. */
export function useVisibleViewport() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const viewport = window.visualViewport;
    const preventGesture = (event: Event) => event.preventDefault();
    const gestureEvents = ['selectstart', 'gesturestart', 'gesturechange', 'gestureend'];
    for (const event of gestureEvents) element.addEventListener(event, preventGesture, { passive: false });

    let frame = 0;
    let settleTimers: number[] = [];
    const update = () => {
      if (document.hidden) return;
      const layout = document.documentElement;
      // A stale pinch-scale report must not strand the cabinet at an old size.
      // Use layout viewport dimensions until the visual viewport returns to 1.
      const useVisual = viewport && Math.abs(viewport.scale - 1) <= .001
        && viewport.width > 0 && viewport.height > 0;
      const width = useVisual ? viewport.width : layout.clientWidth;
      const height = useVisual ? viewport.height : layout.clientHeight;
      if (width <= 0 || height <= 0) return;
      element.style.setProperty('--mobile-visible-width', `${width}px`);
      element.style.setProperty('--mobile-visible-height', `${height}px`);
      element.style.setProperty('--mobile-visible-left', `${useVisual ? viewport.offsetLeft : 0}px`);
      element.style.setProperty('--mobile-visible-top', `${useVisual ? viewport.offsetTop : 0}px`);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const recover = () => {
      schedule();
      settleTimers.forEach(window.clearTimeout);
      // Mobile chrome and orientation can settle after the lifecycle event.
      settleTimers = [100, 300, 700].map(delay => window.setTimeout(schedule, delay));
    };

    update();
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', recover);
    window.screen.orientation?.addEventListener('change', recover);
    document.addEventListener('fullscreenchange', recover);
    document.addEventListener('visibilitychange', recover);
    window.addEventListener('pageshow', recover);
    window.addEventListener('focus', recover);

    return () => {
      cancelAnimationFrame(frame);
      settleTimers.forEach(window.clearTimeout);
      for (const event of gestureEvents) element.removeEventListener(event, preventGesture);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', recover);
      window.screen.orientation?.removeEventListener('change', recover);
      document.removeEventListener('fullscreenchange', recover);
      document.removeEventListener('visibilitychange', recover);
      window.removeEventListener('pageshow', recover);
      window.removeEventListener('focus', recover);
    };
  }, []);

  return root;
}
