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

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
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
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {state.items.map((item) => (
        <React.Fragment key={item.label}>
          <div
            className={`menu-item${item.disabled ? ' disabled' : ''}`}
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

/** Right-click menu like the JavaFX ContextMenu on host / snippet / highlight cards. */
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
      setState((prev) => {
        prev?.onHide?.();
        return { x: e.clientX, y: e.clientY, items, onHide };
      });
    },
    []
  );

  const menu = state ? <ContextMenuView state={state} onClose={close} /> : null;
  return { open, menu };
}
