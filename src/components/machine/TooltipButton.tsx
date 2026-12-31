import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  tooltip: string;
}

const HOVER_DELAY = 500;

/** A supplementary description, with no effect on the control's layout. */
export function TooltipButton({ tooltip, children, onClick, disabled, ...props }: Props) {
  const id = useId();
  const timer = useRef<number | null>(null);
  const hovered = useRef(false);
  const keyboardFocus = useRef(false);
  const dismissed = useRef(false);
  const [visible, setVisible] = useState(false);

  function cancelDelay() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }

  function dismiss() {
    cancelDelay();
    dismissed.current = true;
    setVisible(false);
  }

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && (visible || timer.current !== null)) dismiss();
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [visible]);

  useEffect(() => () => cancelDelay(), []);
  useEffect(() => {
    if (disabled) dismiss();
  }, [disabled]);

  return (
    <button {...props} type={props.type ?? 'button'} disabled={disabled}
      aria-describedby={id}
      onPointerEnter={event => {
        if (disabled || event.pointerType !== 'mouse') return;
        hovered.current = true;
        dismissed.current = false;
        cancelDelay();
        timer.current = window.setTimeout(() => {
          timer.current = null;
          if (hovered.current && !dismissed.current) setVisible(true);
        }, HOVER_DELAY);
      }}
      onPointerLeave={() => {
        hovered.current = false;
        cancelDelay();
        if (!keyboardFocus.current) setVisible(false);
      }}
      onFocus={event => {
        keyboardFocus.current = event.currentTarget.matches(':focus-visible');
        if (keyboardFocus.current && !disabled) {
          dismissed.current = false;
          cancelDelay();
          setVisible(true);
        }
      }}
      onBlur={() => {
        keyboardFocus.current = false;
        if (!hovered.current) {
          cancelDelay();
          setVisible(false);
        }
      }}
      onClick={event => {
        // Content itself can be inspected without activating its trigger.
        if ((event.target as Element).closest('[role="tooltip"]')) return;
        dismiss();
        onClick?.(event);
      }}>
      {children}
      <span id={id} role="tooltip" className="control-tooltip" data-visible={visible && !disabled}>
        {tooltip}
      </span>
    </button>
  );
}
