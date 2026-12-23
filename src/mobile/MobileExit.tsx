import { createContext, useContext } from 'react';

export const MobileExitContext = createContext<(() => void) | null>(null);

/** Exit mobile play. Developer dialogs may expose this action in the top layer;
 * player dialogs must be closed before exiting through the cabinet. */
export function MobileExit({ inDialog = false }: { inDialog?: boolean }) {
  const exit = useContext(MobileExitContext);
  if (!exit) return null;
  return (
    <button
      type="button"
      className={`mobile-exit${inDialog ? ' mobile-exit-dialog' : ''}`}
      onClick={exit}
      aria-label="Exit game view"
      title="Return to launch screen"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </button>
  );
}
