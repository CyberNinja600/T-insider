import React, { useState, useRef, useEffect, useCallback, useContext, createContext, useLayoutEffect } from 'react';
import { TerminalTheme, WordHighlight } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { beginSplitAnimation } from '../../utils/splitAnimation';
import { useContextMenu } from '../common/ContextMenu';

export type SplitDirection = 'horizontal' | 'vertical';

export type DropPosition = 'left' | 'right' | 'top' | 'bottom';

export interface TerminalPaneItem {
  id: string;
  title: string;
  type: 'local' | 'ssh' | 'empty';
  shell?: string;
  hostId?: string;
  /** Name the terminal was opened with; "Reset to Original Name" restores it after a temporary rename. */
  originalTitle?: string;
  /** For 'empty' placeholder panes: the session that "Duplicate Session" opens (the pane it was split from). */
  template?: { type: 'local' | 'ssh'; shell?: string; hostId?: string; title: string };
}

export type LayoutNode =
  | { type: 'leaf'; pane: TerminalPaneItem }
  | { type: 'split'; direction: SplitDirection; ratio: number; first: LayoutNode; second: LayoutNode };

/**
 * Terminals (xterm + websocket) live outside of the layout tree so they survive
 * splits, tab switches and drag & drop moves. Each leaf only renders an empty
 * "slot" element; the workspace physically moves the terminal into it.
 */
interface PaneSlotContextValue {
  registerSlot: (paneId: string, el: HTMLElement | null) => void;
  /** True while a tab is dragged and may be dropped onto a pane edge. */
  tabDropEnabled: boolean;
  onDropTabOnPane: (paneId: string, position: DropPosition | 'center') => void;
  /** Turn an empty placeholder pane into a copy of the pane it was split from. */
  onDuplicateEmptyPane: (paneId: string) => void;
}

export const PaneSlotContext = createContext<PaneSlotContextValue>({
  registerSlot: () => {},
  tabDropEnabled: false,
  onDropTabOnPane: () => {},
  onDuplicateEmptyPane: () => {},
});

/** Closest-edge drop zone (VS Code style). */
export function calculateDropPosition(x: number, y: number, w: number, h: number): DropPosition {
  const distLeft = x;
  const distRight = w - x;
  const distTop = y;
  const distBottom = h - y;
  const min = Math.min(distLeft, distRight, distTop, distBottom);
  if (min === distLeft) return 'left';
  if (min === distRight) return 'right';
  if (min === distTop) return 'top';
  return 'bottom';
}

interface SplitPaneViewProps {
  node: LayoutNode;
  activePaneId: string;
  onFocusPane: (id: string) => void;
  onSplitPane: (paneId: string, direction: SplitDirection) => void;
  onClosePane: (paneId: string) => void;
  onTitleChange: (paneId: string, newTitle: string) => void;
  /** User renamed the pane (temporary name, only shown in the pane header). */
  onRenamePane?: (paneId: string, newTitle: string) => void;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  zoomLevel?: number;
  /** Panes that are being closed: their split animates shut before they are removed. */
  closingPaneIds?: Set<string>;
}

const overlayRect = (pos: DropPosition | 'center'): React.CSSProperties => {
  switch (pos) {
    case 'center':
      return { left: 0, top: 0, width: '100%', height: '100%' };
    case 'left':
      return { left: 0, top: 0, width: '50%', height: '100%' };
    case 'right':
      return { left: '50%', top: 0, width: '50%', height: '100%' };
    case 'top':
      return { left: 0, top: 0, width: '100%', height: '50%' };
    default:
      return { left: 0, top: '50%', width: '100%', height: '50%' };
  }
};

const LeafView: React.FC<SplitPaneViewProps & { node: Extract<LayoutNode, { type: 'leaf' }> }> = ({
  node,
  activePaneId,
  onFocusPane,
  onSplitPane,
  onClosePane,
  onRenamePane,
  theme,
}) => {
  const ctx = useContext(PaneSlotContext);
  const titleMenu = useContextMenu();
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const pane = node.pane;
  const isActive = activePaneId === pane.id;
  const isEmpty = pane.type === 'empty';
  const isRenamed = !!pane.originalTitle && pane.originalTitle !== pane.title;

  const startTitleEditing = () => {
    if (isEmpty) return;
    setTitleDraft(pane.title);
    setEditingTitle(true);
  };
  const commitTitleEdit = () => {
    if (!editingTitle) return;
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== pane.title) onRenamePane?.(pane.id, trimmed);
  };
  const cancelTitleEdit = () => setEditingTitle(false);
  const resetTitle = () => {
    if (pane.originalTitle) onRenamePane?.(pane.id, pane.originalTitle);
  };
  const [hovered, setHovered] = useState(false);
  const leafRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef(onFocusPane);
  focusRef.current = onFocusPane;

  // The terminal lives in a React portal (outside this component's React tree), so React synthetic
  // events from inside the terminal never reach us. Use native DOM listeners on the pane element.
  useEffect(() => {
    const el = leafRef.current;
    if (!el) return;
    const id = pane.id;
    const activate = () => focusRef.current(id);
    const enter = () => setHovered(true);
    const leave = () => setHovered(false);
    el.addEventListener('mousedown', activate, true);
    el.addEventListener('focusin', activate, true);
    el.addEventListener('mouseenter', enter);
    el.addEventListener('mousemove', enter, true);
    el.addEventListener('mouseleave', leave);
    return () => {
      el.removeEventListener('mousedown', activate, true);
      el.removeEventListener('focusin', activate, true);
      el.removeEventListener('mouseenter', enter);
      el.removeEventListener('mousemove', enter, true);
      el.removeEventListener('mouseleave', leave);
    };
  }, [pane.id]);
  const [dropPos, setDropPos] = useState<DropPosition | 'center' | null>(null);

  const { registerSlot } = ctx;
  const setSlot = useCallback((el: HTMLDivElement | null) => registerSlot(pane.id, el), [registerSlot, pane.id]);

  const positionFromEvent = (e: React.DragEvent<HTMLDivElement>): DropPosition => {
    const rect = e.currentTarget.getBoundingClientRect();
    return calculateDropPosition(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
  };
  const dropTarget = (e: React.DragEvent<HTMLDivElement>): DropPosition | 'center' => (isEmpty ? 'center' : positionFromEvent(e));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: theme?.background || 'var(--pane-bg, #090F22)',
        border: isActive ? '1px solid var(--pane-active-border, #00adb5)' : '1px solid var(--pane-border, #242d54)',
        borderRadius: 4,
        overflow: 'hidden',
        position: 'relative',
      }}
      ref={leafRef}
      className={`terminal-leaf${hovered ? ' show-actions' : ''}`}
      onClick={() => onFocusPane(pane.id)}
    >
      {/* Pane Title Bar */}
      <div
        style={{
          height: 28,
          backgroundColor: 'var(--pane-header-bg, #161B30)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 8px',
          borderBottom: '1px solid var(--pane-header-border, #242d54)',
          userSelect: 'none',
        }}
        onContextMenu={(e) => {
          if (isEmpty || editingTitle) return;
          titleMenu.open(e, [
            { label: 'Rename', icon: 'edit', onClick: startTitleEditing },
            { label: 'Reset to Original Name', icon: 'reset', disabled: !isRenamed, onClick: resetTitle },
          ]);
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            flex: 1,
            minWidth: 0,
            color: isActive ? 'var(--pane-active-fg, #00adb5)' : 'var(--pane-header-fg, #94a3b8)',
          }}
        >
          <Codicon
            name="terminal"
            size={12}
            color={isActive ? 'var(--pane-active-fg, #00adb5)' : 'var(--pane-header-fg, #94a3b8)'}
          />
          {editingTitle ? (
            <input
              className="pane-title-input"
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commitTitleEdit();
                else if (e.key === 'Escape') cancelTitleEdit();
              }}
              onBlur={commitTitleEdit}
            />
          ) : (
            <span
              className={isEmpty ? undefined : 'pane-title-text'}
              title={isEmpty ? undefined : 'Double-click to rename title'}
              style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                startTitleEditing();
              }}
            >
              {isEmpty ? 'Drop Tab Here' : pane.title}
            </span>
          )}
        </div>

        <div className="pane-header-actions" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {!isEmpty && (
            <button
              className="button pane-header-btn"
              title="Rename Terminal (or double-click title)"
              style={{ padding: '2px 5px', height: 22 }}
              onClick={(e) => {
                e.stopPropagation();
                startTitleEditing();
              }}
            >
              <Codicon name="edit" size={11} />
            </button>
          )}
          <button
            className="button pane-header-btn"
            title="Split Vertically (Right)"
            style={{ padding: '2px 5px', height: 22 }}
            onClick={(e) => {
              e.stopPropagation();
              onSplitPane(pane.id, 'horizontal');
            }}
          >
            <Codicon name="splitVertical" size={11} />
          </button>
          <button
            className="button pane-header-btn"
            title="Split Horizontally (Bottom)"
            style={{ padding: '2px 5px', height: 22 }}
            onClick={(e) => {
              e.stopPropagation();
              onSplitPane(pane.id, 'vertical');
            }}
          >
            <Codicon name="splitHorizontal" size={11} />
          </button>
          <button
            className="button pane-header-btn"
            title="Close Terminal"
            style={{ padding: '2px 5px', height: 22 }}
            onClick={(e) => {
              e.stopPropagation();
              onClosePane(pane.id);
            }}
          >
            <Codicon name="close" size={11} />
          </button>
        </div>
      </div>

      {isEmpty ? (
        <div
          className="empty-pane-placeholder"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 15,
            padding: 20,
            margin: 20,
            borderRadius: 6,
            backgroundColor: 'var(--empty-pane-bg, #161B30)',
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--empty-pane-title, #00adb5)' }}>Drop Tab Here</div>
          <div style={{ fontSize: 11, color: 'var(--empty-pane-desc, #e2e8f0)' }}>Drag & drop any active tab here to split</div>
          <button
            className="empty-pane-btn"
            onClick={(e) => {
              e.stopPropagation();
              ctx.onDuplicateEmptyPane(pane.id);
            }}
          >
            Duplicate Session ({pane.template?.title || pane.template?.shell || 'Local CMD'})
          </button>
        </div>
      ) : (
        /* Terminal slot: the workspace moves the pane's xterm element in here */
        <div ref={setSlot} style={{ flex: 1, position: 'relative', overflow: 'hidden' }} />
      )}

      {/* Tab drop target overlay (only while a tab is being dragged) */}
      {titleMenu.menu}

      {ctx.tabDropEnabled && (
        <div
          style={{ position: 'absolute', inset: 0, zIndex: 30 }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            setDropPos(dropTarget(e));
          }}
          onDragLeave={() => setDropPos(null)}
          onDrop={(e) => {
            e.preventDefault();
            const pos = dropTarget(e);
            setDropPos(null);
            ctx.onDropTabOnPane(pane.id, pos);
          }}
        >
          {dropPos && (
            <div
              style={{
                position: 'absolute',
                ...overlayRect(dropPos),
                backgroundColor: 'rgba(0, 173, 181, 0.25)',
                border: '2px solid var(--pane-active-border, #00adb5)',
                pointerEvents: 'none',
                boxSizing: 'border-box',
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};

/** Split nodes that were just created by a split action: they animate open once (see SplitView). */
export const freshSplits = new WeakSet<object>();
export const SPLIT_ANIMATION_MS = 400;
const SPLIT_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

const SplitView: React.FC<SplitPaneViewProps & { node: Extract<LayoutNode, { type: 'split' }> }> = (props) => {
  const { node } = props;
  const isFresh = useRef(freshSplits.has(node));
  const [ratio, setRatio] = useState(isFresh.current ? 1 : node.ratio || 0.5);
  const [animating, setAnimating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  // A pane being closed shrinks away while its sibling grows to fill the space
  const closingSide: 'first' | 'second' | null =
    node.first.type === 'leaf' && props.closingPaneIds?.has(node.first.pane.id)
      ? 'first'
      : node.second.type === 'leaf' && props.closingPaneIds?.has(node.second.pane.id)
        ? 'second'
        : null;
  useEffect(() => {
    if (!closingSide) return;
    const endAnimation = beginSplitAnimation(); // terminals do not refit until the animation is over
    setAnimating(true);
    setRatio(closingSide === 'first' ? 0 : 1);
    const timer = setTimeout(endAnimation, SPLIT_ANIMATION_MS + 40);
    return () => {
      clearTimeout(timer);
      endAnimation();
    };
  }, [closingSide]);

  // When the closing pane is finally removed, this component can be reused for the surviving
  // sibling split (e.g. A | (B1/B2) after A closes). Drop the collapsed ratio left over from the
  // closing animation so the new split starts at its own ratio instead of showing B1 at 0%.
  const wasClosing = useRef(false);
  useLayoutEffect(() => {
    if (closingSide) {
      wasClosing.current = true;
    } else if (wasClosing.current) {
      wasClosing.current = false;
      setAnimating(false);
      setRatio(node.ratio || 0.5);
    }
  }, [closingSide, node]);

  // A newly split pane opens smoothly: the existing pane shrinks while the new one grows in
  useEffect(() => {
    if (!isFresh.current) return;
    freshSplits.delete(node);
    const endAnimation = beginSplitAnimation();
    let raf2 = 0;
    let timer: ReturnType<typeof setTimeout>;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setAnimating(true);
        setRatio(node.ratio || 0.5);
        timer = setTimeout(() => {
          setAnimating(false);
          endAnimation();
        }, SPLIT_ANIMATION_MS + 40);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timer);
      endAnimation();
    };
  }, []);

  const isHorizontal = node.direction === 'horizontal';

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      let newRatio: number;
      if (isHorizontal) {
        newRatio = (moveEvent.clientX - rect.left) / rect.width;
      } else {
        newRatio = (moveEvent.clientY - rect.top) / rect.height;
      }
      newRatio = Math.max(0.1, Math.min(0.9, newRatio));
      setRatio(newRatio);
    };

    const onMouseUp = () => {
      isDragging.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isHorizontal ? 'row' : 'column',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ [isHorizontal ? 'width' : 'height']: `${ratio * 100}%`, overflow: 'hidden', opacity: closingSide === 'first' ? 0 : 1, transition: animating ? `${isHorizontal ? 'width' : 'height'} ${SPLIT_ANIMATION_MS}ms ${SPLIT_EASING}, opacity ${SPLIT_ANIMATION_MS}ms ease-out` : undefined }}>
        <SplitPaneView {...props} node={node.first} />
      </div>

      {/* Draggable Divider */}
      <div
        onMouseDown={handleMouseDown}
        style={{
          [isHorizontal ? 'width' : 'height']: 4,
          backgroundColor: 'var(--divider-bg, #242d54)',
          cursor: isHorizontal ? 'col-resize' : 'row-resize',
          zIndex: 10,
          transition: 'background-color 0.15s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--divider-hover, #00adb5)')}
        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--divider-bg, #242d54)')}
      />

      <div
        style={{
          [isHorizontal ? 'width' : 'height']: `${(1 - ratio) * 100}%`,
          overflow: 'hidden',
          opacity: closingSide === 'second' || (isFresh.current && !animating && ratio === 1 && !closingSide) ? 0 : 1,
          transition: animating ? `${isHorizontal ? 'width' : 'height'} ${SPLIT_ANIMATION_MS}ms ${SPLIT_EASING}, opacity ${SPLIT_ANIMATION_MS}ms ease-out` : undefined,
        }}
      >
        <SplitPaneView {...props} node={node.second} />
      </div>
    </div>
  );
};

export const SplitPaneView: React.FC<SplitPaneViewProps> = (props) => {
  const { node } = props;
  if (node.type === 'leaf') {
    return <LeafView {...props} node={node} />;
  }
  return <SplitView {...props} node={node} />;
};
