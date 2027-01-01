import { useLayoutEffect, useRef } from 'react';
import { installTouchActivation } from './touchActivation';
import { fitMobileLandscapeDialog, fitPocketDialog } from '../layout/viewport';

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

    const safe = element.querySelector<HTMLElement>('.mobile-safe-area');
    const stable = element.querySelector<HTMLElement>('.mobile-stable-area');
    const pocket = element.querySelector<HTMLDialogElement>('.pocket-dialog');
    let frame = 0;
    const updatePocket = () => {
      if (document.hidden || !pocket?.open || !pocket.offsetWidth || !pocket.offsetHeight) return;
      const layout = document.documentElement;
      const visual = viewport && viewport.width > 0 && viewport.height > 0;
      const bounds = {
        width: visual ? viewport.width : layout.clientWidth,
        height: visual ? viewport.height : layout.clientHeight,
        left: visual ? viewport.offsetLeft : 0,
        top: visual ? viewport.offsetTop : 0,
      };
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const style = safe ? getComputedStyle(safe) : undefined;
      const inset = (side: 'left' | 'right' | 'top' | 'bottom') => parseFloat(style?.[side] ?? '') || 0;
      const fit = fitPocketDialog(bounds, {
        left: inset('left'), right: inset('right'), top: inset('top'), bottom: inset('bottom'),
      }, { width: pocket.offsetWidth, height: pocket.offsetHeight });
      pocket.style.setProperty('--pocket-scale', String(fit.scale));
      pocket.style.setProperty('--pocket-center-x', `${fit.centerX}px`);
      pocket.style.setProperty('--pocket-center-y', `${fit.centerY}px`);
    };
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
      const scale = fitMobileLandscapeDialog(safe?.clientWidth ?? width, safe?.clientHeight ?? height,
        stable ? { width: stable.clientWidth, height: stable.clientHeight } : undefined);
      element.style.setProperty('--dialog-scale', String(scale));
      updatePocket();
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    const observer = new ResizeObserver(update);
    if (safe) observer.observe(safe);
    if (stable) observer.observe(stable);
    // A closed native dialog has no layout box. Measure it on opening and
    // whenever its contents change, before the next paint.
    const pocketObserver = new ResizeObserver(updatePocket);
    const pocketVisibility = new MutationObserver(updatePocket);
    if (pocket) {
      pocketObserver.observe(pocket, { box: 'border-box' });
      pocketVisibility.observe(pocket, { attributes: true, attributeFilter: ['open'] });
    }
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.screen.orientation?.addEventListener('change', schedule);
    document.addEventListener('fullscreenchange', schedule);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('focus', schedule);

    return () => {
      observer.disconnect();
      pocketObserver.disconnect();
      pocketVisibility.disconnect();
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
