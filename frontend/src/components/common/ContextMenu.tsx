import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Codicon, CodiconName } from './Codicon';

export interface ContextMenuItem {
  label: string;
  icon?: CodiconName;
  /** Right-aligned keyboard shortcut hint (e.g. "Ctrl+F"). */
  shortcut?: string;
  /** Draw a divider line below this item. */
  separatorAfter?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

interface MenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onHide?: () => void;
  /** Opened with the Menu key / Shift+F10: focus moves into the menu. */
  fromKeyboard: boolean;
}

const ContextMenuView: React.FC<{ state: MenuState; onClose: () => void }> = ({ state, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: state.x, top: state.y });

  // keep the menu inside the window
  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setPos({
      left: Math.max(0, Math.min(state.x, window.innerWidth - r.width - 2)),
      top: Math.max(0, Math.min(state.y, window.innerHeight - r.height - 2)),
    });
  }, [state.x, state.y]);

  // Keyboard open: focus the first item, and give focus back to where it was when the menu goes away
  useEffect(() => {
    if (!state.fromKeyboard) return;
    const previous = document.activeElement as HTMLElement | null;
    const menu = ref.current;
    (menu?.querySelector<HTMLElement>('.menu-item:not(.disabled)') ?? menu)?.focus();
    return () => previous?.focus();
  }, [state]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Tab') e.preventDefault();
        onClose();
        return;
      }
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('.menu-item:not(.disabled)') ?? []);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (step) {
        e.preventDefault();
        const next = current < 0 ? (step > 0 ? 0 : items.length - 1) : (current + step + items.length) % items.length;
        items[next]?.focus();
      } else if ((e.key === 'Enter' || e.key === ' ') && current >= 0) {
        e.preventDefault();
        items[current].click();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', onClose);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      className="context-menu"
      role="menu"
      tabIndex={-1}
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {state.items.map((item) => (
        <React.Fragment key={item.label}>
          <div
            className={`menu-item${item.disabled ? ' disabled' : ''}`}
            role="menuitem"
            tabIndex={-1}
            aria-disabled={item.disabled}
            onClick={() => {
              if (item.disabled) return;
              onClose();
              setTimeout(item.onClick, 0);
            }}
          >
            {item.icon && <Codicon name={item.icon} size={12} color="inherit" />}
            <span className="menu-item-label">{item.label}</span>
            {item.shortcut && <span className="menu-item-shortcut">{item.shortcut}</span>}
          </div>
          {item.separatorAfter && <div className="menu-separator" />}
        </React.Fragment>
      ))}
    </div>,
    document.body
  );
};

/** Right-click context menu (host / snippet / highlight cards, terminal). */
export function useContextMenu() {
  const [state, setState] = useState<MenuState | null>(null);

  const close = useCallback(() => {
    setState((prev) => {
      prev?.onHide?.();
      return null;
    });
  }, []);

  const open = useCallback(
    (e: React.MouseEvent, items: ContextMenuItem[], onHide?: () => void) => {
      e.preventDefault();
      e.stopPropagation();
      const fromKeyboard = e.button !== 2;
      setState((prev) => {
        prev?.onHide?.();
        return { x: e.clientX, y: e.clientY, items, onHide, fromKeyboard };
      });
    },
    []
  );

  const menu = state ? <ContextMenuView state={state} onClose={close} /> : null;
  return { open, menu };
}
