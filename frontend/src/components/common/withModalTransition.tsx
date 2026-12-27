import React, { useEffect, useRef, useState } from 'react';

/** Duration of the modal close animation (keep in sync with the .modal-closing rules in global.css). */
export const MODAL_CLOSE_MS = 180;

/**
 * Adds an Apple-style "pop" animation to a modal that renders nothing while closed:
 * it scales/fades in on open and scales/fades out on close. While closing, the last props the modal
 * was open with are kept, so its content does not blank out or reset during the animation.
 */
export function withModalTransition<P extends { isOpen: boolean }>(Modal: React.ComponentType<P>): React.FC<P> {
  const Wrapped: React.FC<P> = (props) => {
    const [mounted, setMounted] = useState(props.isOpen);
    const lastOpenProps = useRef<P>(props);
    if (props.isOpen) lastOpenProps.current = props;

    useEffect(() => {
      if (props.isOpen) {
        setMounted(true);
        return;
      }
      const timer = setTimeout(() => setMounted(false), MODAL_CLOSE_MS);
      return () => clearTimeout(timer);
    }, [props.isOpen]);

    if (!props.isOpen && !mounted) return null;

    const closing = !props.isOpen;
    const effectiveProps = closing ? { ...lastOpenProps.current, isOpen: true } : props;
    return (
      <div className={closing ? 'modal-closing' : 'modal-opening'} style={{ display: 'contents' }}>
        <Modal {...effectiveProps} />
      </div>
    );
  };
  Wrapped.displayName = `WithModalTransition(${Modal.displayName || Modal.name || 'Modal'})`;
  return Wrapped;
}
