import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fitViewport, fitMobileViewport, MOBILE_EXIT, OUTER_HEADER, landscapeDimensions, commonMobileEnvelope } from './viewport';

function currentViewport() {
  return typeof window === 'undefined' ? fitViewport(1440, 900) :
    fitViewport(document.documentElement.clientWidth, document.documentElement.clientHeight);
}

/** Frame is sized once per viewport change, independent of game state. The
 * dialogs are siblings of the transformed stage, so their top layer is independent. */
export function ViewportFrame({ children, overlays, embedded = false }: { children: ReactNode; overlays: ReactNode; embedded?: boolean }) {
  const [fit, setFit] = useState(() => {
    if (!embedded) return currentViewport();
    const viewport = typeof document === 'undefined' ? { clientWidth: 1440, clientHeight: 900 } : document.documentElement;
    return fitMobileViewport(viewport.clientWidth, viewport.clientHeight);
  });
  const environment = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = environment.current;
    const safeArea = embedded ? element?.closest<HTMLElement>('.mobile-safe-area') : null;
    const stableArea = safeArea?.parentElement?.querySelector<HTMLElement>('.mobile-stable-area');
    const measured = new Map<string, { width: number; height: number }>();
    let screenKey = '';
    let frame = 0;
    const resize = () => {
      if (!embedded || !element) {
        setFit(currentViewport());
        return;
      }
      // Measure the physical safe area, independent of the cabinet transform.
      const width = safeArea?.clientWidth ?? element.clientWidth;
      const height = safeArea?.clientHeight ?? element.clientHeight;
      const screenSize = landscapeDimensions(window.screen.width || width, window.screen.height || height);
      const fullscreen = document.fullscreenElement === document.documentElement;
      const key = `${screenSize.width}:${screenSize.height}:${fullscreen}`;
      if (screenKey !== key) {
        measured.clear();
        screenKey = key;
      }
      // Small viewport units describe stable browser chrome bounds, unlike
      // transient visual viewport reports during an app or orientation change.
      const orientation = width < height ? 'portrait' :
        window.screen.orientation?.type === 'landscape-secondary' ? 'landscape-secondary' : 'landscape-primary';
      if (stableArea && stableArea.clientWidth > 0 && stableArea.clientHeight > 0 &&
          (stableArea.clientWidth < stableArea.clientHeight) === (width < height)) {
        measured.set(orientation, { width: stableArea.clientWidth, height: stableArea.clientHeight });
      }
      const envelope = commonMobileEnvelope([...measured.values()]);
      const next = fitMobileViewport(width, height, envelope, fullscreen);
      setFit(next);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resize);
    };
    const observer = embedded && element ? new ResizeObserver(schedule) : null;
    if (observer) {
      observer.observe(safeArea ?? element!);
      if (stableArea) observer.observe(stableArea);
    }
    resize();
    window.addEventListener('resize', schedule);
    document.addEventListener('fullscreenchange', schedule);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('focus', schedule);
    window.screen.orientation?.addEventListener('change', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      document.removeEventListener('fullscreenchange', schedule);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('pageshow', schedule);
      window.removeEventListener('focus', schedule);
      window.screen.orientation?.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [embedded]);
  const style = {
    '--frame-width': `${fit.logicalWidth}px`,
    '--frame-height': `${fit.logicalHeight}px`,
    '--fit-width': `${fit.renderedWidth}px`,
    '--fit-height': `${fit.renderedHeight}px`,
    '--fit-scale': fit.scale,
    '--secondary-control-height': `${OUTER_HEADER.height}px`,
    '--outer-header-gap': `${OUTER_HEADER.total - OUTER_HEADER.height}px`,
    '--unit-x': `${fit.logicalWidth / 100}px`,
    '--unit-y': `${fit.logicalHeight / 100}px`,
    ...('modalScale' in fit ? { '--dialog-scale': fit.modalScale } : {}),
    ...(embedded ? {
      '--exit-size': `${MOBILE_EXIT.size}px`,
      '--exit-gap': `${MOBILE_EXIT.gap}px`,
      '--exit-rise': `${MOBILE_EXIT.rise}px`,
      '--exit-icon': `${MOBILE_EXIT.icon}px`,
    } : {}),
  } as CSSProperties;
  return <div className="environment" ref={environment} style={style} onDragStart={event => event.preventDefault()}>
    <div className="viewport-frame"><div className="app-shell">{children}</div></div>
    {overlays}
  </div>;
}
