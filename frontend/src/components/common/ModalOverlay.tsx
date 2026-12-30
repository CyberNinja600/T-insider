import React, { useEffect, useRef, useState } from 'react';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
/** Popups a dialog opens are rendered into <body>, but count as part of the dialog. */
const DIALOG_POPUPS = '.searchable-combo-popup, .color-picker-popup, .context-menu';

/**
 * The dark backdrop behind a dialog.
 *
 * Clicking the backdrop never closes the dialog: the dialog gives a short bounce instead, so a stray click
 * cannot throw away what the user typed. A drag that starts inside the dialog (for example selecting the
 * text of an input) and is released outside is not a click on the backdrop at all, and is ignored.
 * Dialogs are closed with their own buttons.
 *
 * While the dialog is open the keyboard focus stays in it (Tab wraps around), and on close it goes back to
 * where it was.
 */
export const ModalOverlay: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pressStartedOnBackdrop = useRef(false);
  // Read while first rendering: an autoFocus inside the dialog moves focus before any effect runs
  const [previousFocus] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const overlay = overlayRef.current!;
    const items = () => Array.from(overlay.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
    // Not while closing, and not while another dialog is open on top of this one
    const isActive = () => {
      const open = document.querySelectorAll('.modal-overlay:not(.modal-closing .modal-overlay)');
      return open[open.length - 1] === overlay;
    };
    const belongs = (el: Element | null) => !!el && (overlay.contains(el) || !!el.closest(DIALOG_POPUPS));

    // Start on the first field, or the first action when there is none
    if (!overlay.contains(document.activeElement)) {
      const all = items();
      const first = all.find((el) => el.closest('.modal-body')) ?? all.find((el) => !el.matches('.title-btn-close'));
      (first ?? all[0])?.focus({ preventScroll: true });
    }
    let last = document.activeElement as HTMLElement | null;

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.ctrlKey || e.defaultPrevented || !isActive()) return;
      const current = document.activeElement as HTMLElement | null;
      if (current?.closest(DIALOG_POPUPS)) return; // the popup handles its own Tab
      const all = items();
      if (all.length === 0) return;
      const index = current ? all.indexOf(current) : -1;
      const leaving = e.shiftKey ? index <= 0 : index === -1 || index === all.length - 1;
      if (!leaving) return;
      e.preventDefault();
      all[e.shiftKey ? all.length - 1 : 0].focus();
    };
    // Anything else that would move focus behind the dialog (a terminal grabbing it, for example)
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (!isActive()) return;
      if (belongs(target)) {
        if (overlay.contains(target)) last = target;
      } else {
        (last?.isConnected ? last : items()[0])?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocusIn);
      // Only once the dialog is really gone, and only if nothing else has taken focus meanwhile
      if (!overlay.isConnected && (document.activeElement === document.body || overlay.contains(document.activeElement))) {
        previousFocus?.focus({ preventScroll: true });
      }
    };
  }, [previousFocus]);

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
        if (pressStartedOnBackdrop.current) e.preventDefault(); // keep focus in the dialog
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
