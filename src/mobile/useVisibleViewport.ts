import { useLayoutEffect, useRef } from 'react';
import { installTouchActivation } from './touchActivation';

/** Read the current visible rectangle; never retain a historical minimum. */
export function useVisibleViewport() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const viewport = window.visualViewport;
    const removeTouchActivation = installTouchActivation(element);
    const preventGesture = (event: Event) => event.preventDefault();
    const gestureEvents = ['selectstart', 'gesturestart', 'gesturechange', 'gestureend'];
    for (const event of gestureEvents) element.addEventListener(event, preventGesture, { passive: false });

    let frame = 0;
    const update = () => {
      if (document.hidden) return;
      const layout = document.documentElement;
      // A stale pinch-scale report must not strand the cabinet at an old size.
      // Use layout viewport dimensions until the visual viewport returns to 1.
      const useVisual = viewport && Math.abs(viewport.scale - 1) <= .001
        && viewport.width > 0 && viewport.height > 0;
      const width = useVisual ? Math.min(viewport.width, layout.clientWidth) : layout.clientWidth;
      const height = useVisual ? Math.min(viewport.height, layout.clientHeight) : layout.clientHeight;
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

    update();
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.screen.orientation?.addEventListener('change', schedule);
    document.addEventListener('fullscreenchange', schedule);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('focus', schedule);

    return () => {
      removeTouchActivation();
      cancelAnimationFrame(frame);
      for (const event of gestureEvents) element.removeEventListener(event, preventGesture);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.screen.orientation?.removeEventListener('change', schedule);
      document.removeEventListener('fullscreenchange', schedule);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('pageshow', schedule);
      window.removeEventListener('focus', schedule);
    };
  }, []);

  return root;
}
