import { useLayoutEffect, type RefObject } from 'react';

/** Suspending presentation must not dismiss a pending player decision. */
export function useModalVisibility(ref: RefObject<HTMLDialogElement | null>, visible: boolean, identity?: unknown) {
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (visible && !dialog.open) dialog.showModal();
    else if (!visible && dialog.open) dialog.close();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [ref, visible, identity]);
}
