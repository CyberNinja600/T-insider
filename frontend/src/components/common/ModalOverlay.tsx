import React, { useRef } from 'react';

/**
 * The dark backdrop behind a dialog.
 *
 * Clicking the backdrop never closes the dialog: the dialog gives a short bounce instead, so a stray click
 * cannot throw away what the user typed. A drag that starts inside the dialog (for example selecting the
 * text of an input) and is released outside is not a click on the backdrop at all, and is ignored.
 * Dialogs are closed with their own buttons.
 */
export const ModalOverlay: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pressStartedOnBackdrop = useRef(false);

  const bounce = () => {
    const dialog = overlayRef.current?.querySelector<HTMLElement>('.modal-content');
    if (!dialog || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    dialog.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.035)', offset: 0.3 },
        { transform: 'scale(0.988)', offset: 0.6 },
        { transform: 'scale(1.008)', offset: 0.82 },
        { transform: 'scale(1)' },
      ],
      { duration: 320, easing: 'ease-out' }
    );
  };

  return (
    <div
      ref={overlayRef}
      className="modal-overlay"
      onMouseDown={(e) => {
        pressStartedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const realBackdropClick = e.target === e.currentTarget && pressStartedOnBackdrop.current;
        pressStartedOnBackdrop.current = false;
        if (realBackdropClick) bounce();
      }}
    >
      {children}
    </div>
  );
};
