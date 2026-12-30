import type React from 'react';

/**
 * Makes a clickable non-button element reachable with Tab and usable from the keyboard.
 * `onEnter` is the element's main action; `onSpace` defaults to the same (cards pass "select" instead).
 * Keys pressed on a control inside the element (e.g. a card's Connect button) are left to that control.
 */
export function keyActivate(onEnter: () => void, onSpace: () => void = onEnter) {
  return {
    tabIndex: 0,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'Enter') onEnter();
      else onSpace();
    },
  };
}
