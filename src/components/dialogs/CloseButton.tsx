interface Props {
  label: string;
  onClose: () => void;
  disabled?: boolean;
}

export function CloseButton({ label, onClose, disabled = false }: Props) {
  return (
    <button type="button" className="utility-button close" onClick={onClose} disabled={disabled} aria-label={label}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </button>
  );
}
