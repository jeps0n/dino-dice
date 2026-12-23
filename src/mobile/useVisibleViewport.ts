import { useLayoutEffect, useRef } from 'react';

/** Keep the mobile surface within the visible browser area, including when
 * Safari's address bar changes size independently of the layout viewport. */
export function useVisibleViewport() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const viewport = window.visualViewport;

    const update = () => {
      const width = viewport?.width ?? document.documentElement.clientWidth;
      const height = viewport?.height ?? document.documentElement.clientHeight;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      element.style.setProperty('--mobile-visible-width', `${width}px`);
      element.style.setProperty('--mobile-visible-height', `${height}px`);
      element.style.setProperty('--mobile-visible-left', `${left}px`);
      element.style.setProperty('--mobile-visible-top', `${top}px`);
    };

    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('fullscreenchange', update);

    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('fullscreenchange', update);
    };
  }, []);

  return root;
}
