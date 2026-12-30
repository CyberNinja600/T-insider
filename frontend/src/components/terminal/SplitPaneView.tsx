import React, { useState, useRef, useEffect, useCallback, useContext, createContext, useLayoutEffect } from 'react';
import { TerminalTheme, WordHighlight } from '../../types/models';
import { Codicon } from '../common/Codicon';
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
  // A tab dropped onto an empty placeholder takes its place: fade / scale the adopted pane in once
  useLayoutEffect(() => {
    if (!freshPaneIds.has(pane.id)) return;
    freshPaneIds.delete(pane.id);
    const el = leafRef.current;
    if (!el || typeof el.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.animate(
      [
        { opacity: 0, transform: 'scale(0.97)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 240, easing: SPLIT_EASING }
    );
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
      data-pane-id={pane.id}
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
              className="tab-drop-overlay"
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

/**
 * Split nodes that were just created (split action or a tab dropped onto a pane edge), mapped to the side
 * that holds the new content. They animate open once (see SplitView).
 */
export const freshSplits = new WeakMap<object, 'first' | 'second'>();
/** Pane ids that just appeared in place (tab dropped onto an empty placeholder): they fade in once. */
export const freshPaneIds = new Set<string>();
export const SPLIT_ANIMATION_MS = 400;
const SPLIT_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

const SplitView: React.FC<SplitPaneViewProps & { node: Extract<LayoutNode, { type: 'split' }> }> = (props) => {
  const { node } = props;
  /** Side holding the newly opened content, or null when this split did not just open. */
  const freshSide = useRef<'first' | 'second' | null>(freshSplits.get(node) ?? null);
  const [ratio, setRatio] = useState(
    freshSide.current === 'second' ? 1 : freshSide.current === 'first' ? 0 : node.ratio || 0.5
  );
  const [animating, setAnimating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  /*
   * Open / close animation: each side's content gets a fixed pixel size and only its outer box animates,
   * clipping it. The growing side gets its FINAL size right away (one refit; it is revealed as it grows),
   * the shrinking side keeps its CURRENT size (it is covered as it shrinks, refits once at the end).
   * Content stays anchored to the outer edges, so the divider sweeps across with no gaps and no per-frame
   * terminal refits.
   */
  const [frozen, setFrozen] = useState<{ first: number; second: number } | null>(null);
  const axisSize = (el: Element | undefined | null) =>
    el ? (node.direction === 'horizontal' ? (el as HTMLElement).clientWidth : (el as HTMLElement).clientHeight) : 0;

  // A pane being closed shrinks away while its sibling grows to fill the space
  const closingSide: 'first' | 'second' | null =
    node.first.type === 'leaf' && props.closingPaneIds?.has(node.first.pane.id)
      ? 'first'
      : node.second.type === 'leaf' && props.closingPaneIds?.has(node.second.pane.id)
        ? 'second'
        : null;
  useLayoutEffect(() => {
    if (!closingSide) return;
    const el = containerRef.current;
    if (!el) return;
    const full = axisSize(el);
    const closing = axisSize(el.children[closingSide === 'first' ? 0 : 2]);
    setFrozen(closingSide === 'first' ? { first: closing, second: full } : { first: full, second: closing });
    return () => setFrozen(null);
  }, [closingSide, node.direction]);
  useEffect(() => {
    if (!closingSide) return;
    // Next frame, so the frozen sizes are committed before the outer boxes start moving
    const raf = requestAnimationFrame(() => {
      setAnimating(true);
      setRatio(closingSide === 'first' ? 0 : 1);
    });
    return () => cancelAnimationFrame(raf);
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

  // A newly opened split: the new content grows in while the existing pane shrinks (and is covered)
  useLayoutEffect(() => {
    const side = freshSide.current;
    if (!side) return;
    freshSplits.delete(node);
    const el = containerRef.current;
    const full = axisSize(el);
    const r = node.ratio || 0.5;
    // Before the first paint: existing side keeps the full size, new side gets its final size
    setFrozen(side === 'second' ? { first: full, second: (1 - r) * full } : { first: r * full, second: full });
    let raf2 = 0;
    let timer: ReturnType<typeof setTimeout>;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setAnimating(true);
        setRatio(r);
        timer = setTimeout(() => {
          setAnimating(false);
          setFrozen(null); // back to fluid sizes: the existing pane refits to its new size once
        }, SPLIT_ANIMATION_MS + 40);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timer);
    };
  }, []);

  const isHorizontal = node.direction === 'horizontal';
  const sizeProp = isHorizontal ? 'width' : 'height';
  const crossProp = isHorizontal ? 'height' : 'width';

  /** Outer box of a side: animates its size and clips its content. */
  const outerBox = (side: 'first' | 'second'): React.CSSProperties => ({
    overflow: 'hidden',
    display: 'flex',
    flexDirection: isHorizontal ? 'row' : 'column',
    // content stays anchored to the container's outer edge, so it doesn't slide while the box resizes
    justifyContent: side === 'first' ? 'flex-start' : 'flex-end',
  });

  /** Inner box: full size normally; a frozen pixel size while a pane closes. */
  const innerBox = (side: 'first' | 'second'): React.CSSProperties => {
    const px = frozen ? frozen[side] : null;
    return {
      [sizeProp]: px !== null ? `${px}px` : '100%',
      [crossProp]: '100%',
      flexShrink: 0,
      position: 'relative',
    };
  };

  /** Newly opened side, before its grow animation starts: kept invisible (it fades in while growing). */
  const hiddenNew = (side: 'first' | 'second') =>
    freshSide.current === side && !animating && !closingSide && ratio === (side === 'second' ? 1 : 0);

  /** The closing pane fades only at the very end, so it visibly shrinks rather than vanishing first. */
  const sideTransition = (side: 'first' | 'second'): string => {
    const size = `${sizeProp} ${SPLIT_ANIMATION_MS}ms ${SPLIT_EASING}`;
    if (side === closingSide) return `${size}, opacity 150ms ease ${SPLIT_ANIMATION_MS - 150}ms`;
    return `${size}, opacity ${SPLIT_ANIMATION_MS}ms ease-out`;
  };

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
      <div
        style={{
          [isHorizontal ? 'width' : 'height']: `${ratio * 100}%`,
          ...outerBox('first'),
          opacity: (closingSide === 'first' && animating) || hiddenNew('first') ? 0 : 1,
          transition: animating ? sideTransition('first') : undefined,
        }}
      >
        <div style={innerBox('first')}>
          <SplitPaneView {...props} node={node.first} />
        </div>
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
          ...outerBox('second'),
          opacity: (closingSide === 'second' && animating) || hiddenNew('second') ? 0 : 1,
          transition: animating ? sideTransition('second') : undefined,
        }}
      >
        <div style={innerBox('second')}>
          <SplitPaneView {...props} node={node.second} />
        </div>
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
