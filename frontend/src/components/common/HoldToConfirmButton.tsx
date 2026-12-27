import React, { useEffect, useRef, useState } from 'react';

/** How long the solid red "confirmed" state shows before the action runs. */
const CONFIRM_FLASH_MS = 200;

interface HoldToConfirmButtonProps {
  /** Runs once the button has been held for `holdMs`. */
  onConfirm: () => void;
  /** How long the button must be held (ms). */
  holdMs?: number;
  /** Tooltip; the "hold to confirm" hint is appended. */
  title: string;
  /** Short hint shown after a plain click (not held long enough). */
  hint?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Destructive action that needs no confirmation dialog: press and hold until the fill completes.
 * Releasing early (or moving off the button) drains the fill and cancels. Space / Enter work the same way.
 */
export const HoldToConfirmButton: React.FC<HoldToConfirmButtonProps> = ({
  onConfirm,
  holdMs = 1200,
  title,
  hint = 'Hold to delete',
  className = 'button',
  style,
  children,
}) => {
  const [holding, setHolding] = useState(false);
  /** Hold reached 100%: the button turns solid red / white text for a moment, then the action runs. */
  const [confirmed, setConfirmed] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(0);
  const confirmRef = useRef(onConfirm);
  confirmRef.current = onConfirm;

  const clearTimers = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const start = () => {
    if (timer.current || confirmed) return;
    startedAt.current = Date.now();
    setShowHint(false);
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      setConfirmed(true);
      confirmTimer.current = setTimeout(() => {
        confirmTimer.current = null;
        setConfirmed(false);
        confirmRef.current();
      }, CONFIRM_FLASH_MS);
    }, holdMs);
  };

  const cancel = () => {
    if (!timer.current) return;
    clearTimers();
    setHolding(false);
    // A quick tap: tell the user this button has to be held
    if (Date.now() - startedAt.current < holdMs * 0.5) {
      setShowHint(true);
      if (hintTimer.current) clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setShowHint(false), 1600);
    }
  };

  useEffect(
    () => () => {
      clearTimers();
      if (hintTimer.current) clearTimeout(hintTimer.current);
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
    },
    []
  );

  return (
    <button
      type="button"
      className={`${className} hold-confirm-btn${holding ? ' holding' : ''}${confirmed ? ' confirmed' : ''}`}
      style={{ ...style, ['--hold-ms' as string]: `${holdMs}ms` }}
      title={`${title} (hold to confirm)`}
      aria-label={`${title} (press and hold to confirm)`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        start();
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') cancel();
      }}
      onBlur={cancel}
      onClick={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="hold-confirm-fill" aria-hidden="true" />
      <span className="hold-confirm-content">{children}</span>
      {showHint && (
        <span className="hold-confirm-hint" role="status">
          {hint}
        </span>
      )}
    </button>
  );
};
