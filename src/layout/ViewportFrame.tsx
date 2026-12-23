import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fitViewport, fitMobileViewport, MOBILE_EXIT, landscapeDimensions, mobileScreenEnvelope, commonMobileEnvelope, mobileCabinetOffset } from './viewport';

function currentViewport() {
  return typeof window === 'undefined' ? fitViewport(1440, 900) :
    fitViewport(document.documentElement.clientWidth, document.documentElement.clientHeight);
}

/** Frame is sized once per viewport change, independent of game state. The
 * dialogs are siblings of the transformed stage, so their top layer is independent. */
export function ViewportFrame({ children, overlays, embedded = false }: { children: ReactNode; overlays: ReactNode; embedded?: boolean }) {
  const [fit, setFit] = useState(currentViewport);
  const [pocketScale, setPocketScale] = useState(fit.modalScale);
  const [mobileOffset, setMobileOffset] = useState({ x: 0, y: 0 });
  const environment = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = environment.current;
    const safeArea = embedded ? element?.closest<HTMLElement>('.mobile-safe-area') : null;
    let common: ReturnType<typeof mobileScreenEnvelope> | undefined;
    let screenKey = '';
    let frame = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const resize = () => {
      if (!embedded || !element) {
        setFit(currentViewport());
        return;
      }
      // Measure the physical safe area, independent of the cabinet transform.
      const width = safeArea?.clientWidth ?? element.clientWidth;
      const height = safeArea?.clientHeight ?? element.clientHeight;
      const screenSize = landscapeDimensions(window.screen.width || width, window.screen.height || height);
      const standalone = window.matchMedia('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      const phoneBrowser = /iPhone|iPod/i.test(navigator.userAgent)
        && !standalone && !document.fullscreenElement;
      const key = `${screenSize.width}:${screenSize.height}:${phoneBrowser}:${Boolean(document.fullscreenElement)}`;
      if (screenKey !== key || !common) {
        screenKey = key;
        common = mobileScreenEnvelope(screenSize.width, screenSize.height, phoneBrowser);
      }
      // Contain the current viewport immediately. Only retain settled geometry,
      // so an intermediate resize during rotation cannot permanently shrink it.
      const applyFit = () => {
        const next = fitMobileViewport(width, height, common);
        const outer = element.closest('.mobile-experience')?.getBoundingClientRect();
        const safe = safeArea?.getBoundingClientRect();
        setFit(next);
        setMobileOffset(mobileCabinetOffset(
          screenSize,
          {
            width, height,
            centerX: outer && safe ? (safe.left + safe.right - outer.left - outer.right) / 2 : 0,
            centerY: outer && safe ? (safe.top + safe.bottom - outer.top - outer.bottom) / 2 : 0,
          },
          next,
          window.matchMedia('(orientation: portrait)').matches,
          phoneBrowser,
        ));
      };
      applyFit();
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (!common) return;
        common = commonMobileEnvelope(common, width, height);
        applyFit();
      }, 180);
      setPocketScale(fitViewport(width, height).modalScale);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(resize);
    };
    const observer = embedded && element ? new ResizeObserver(schedule) : null;
    if (observer) observer.observe(safeArea ?? element!);
    resize();
    window.addEventListener('resize', schedule);
    document.addEventListener('fullscreenchange', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      document.removeEventListener('fullscreenchange', schedule);
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      observer?.disconnect();
    };
  }, [embedded]);
  const style = {
    '--frame-width': `${fit.logicalWidth}px`,
    '--frame-height': `${fit.logicalHeight}px`,
    '--fit-width': `${fit.renderedWidth}px`,
    '--fit-height': `${fit.renderedHeight}px`,
    '--fit-scale': fit.scale,
    '--unit-x': `${fit.logicalWidth / 100}px`,
    '--unit-y': `${fit.logicalHeight / 100}px`,
    '--dialog-scale': fit.modalScale,
    ...(embedded ? {
      '--pocket-scale': pocketScale,
      '--cabinet-offset-x': `${mobileOffset.x}px`,
      '--cabinet-offset-y': `${mobileOffset.y}px`,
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
