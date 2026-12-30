import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  SplitPaneView,
  LayoutNode,
  TerminalPaneItem,
  SplitDirection,
  DropPosition,
  PaneSlotContext,
  freshSplits,
  freshPaneIds,
  SPLIT_ANIMATION_MS,
} from './SplitPaneView';
import { focusTerminal, XtermView } from './XtermView';
import { TerminalTheme, WordHighlight } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { keyActivate } from '../../utils/keyboard';

export interface TerminalTab {
  id: string;
  title: string;
  root: LayoutNode;
  activePaneId: string;
}

interface TerminalWorkspaceProps {
  tabs: TerminalTab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: (type?: 'local' | 'ssh', shell?: string, hostId?: string, title?: string) => void;
  /** Open the shell/host currently selected in the toolbar dropdown (the (+) tab button). */
  onAddSelected?: () => void;
  onUpdateTabs: (tabs: TerminalTab[]) => void;
  activePaneId: string;
  onSetActivePaneId: (id: string) => void;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  zoomLevel?: number;
  /** Per-terminal active highlight ids / case overrides (keyed by pane id). */
  paneHighlights?: Record<string, Set<string>>;
  paneCase?: Record<string, Set<string>>;
  /** False while the dashboard is shown; terminals stay alive but hidden. */
  isVisible?: boolean;
}

/**
 * Renders one terminal into a persistent DOM host element. The host is moved
 * between the pane slot in the active layout and a hidden holder, so the xterm
 * instance and its websocket session are never torn down by layout changes
 * (tab switch, split, drag & drop between tabs).
 */
/** Duration of the tab collapse animation when a tab is closed. */
const TAB_CLOSE_MS = 170;
/** Tabs sliding aside while a tab is dragged over the tab bar. */
const TAB_REORDER_MS = 180;

const PaneTerminal: React.FC<{
  pane: TerminalPaneItem;
  slot: HTMLElement | undefined;
  hiddenEl: HTMLElement;
  isActive: boolean;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  zoomLevel: number;
  activeIds?: Set<string>;
  caseIds?: Set<string>;
  onTitleChange: (paneId: string, title: string) => void;
  onClose: (paneId: string) => void;
}> = ({ pane, slot, hiddenEl, isActive, theme, highlights, zoomLevel, activeIds, caseIds, onTitleChange, onClose }) => {
  const host = useMemo(() => {
    const el = document.createElement('div');
    el.style.width = '100%';
    el.style.height = '100%';
    return el;
  }, []);

  useLayoutEffect(() => {
    const target = slot ?? hiddenEl;
    if (host.parentElement !== target) target.appendChild(host);
  }, [slot, hiddenEl, host]);

  useLayoutEffect(() => () => host.remove(), [host]);

  return createPortal(
    <XtermView
      options={{ sessionId: pane.id, type: pane.type as 'local' | 'ssh', shell: pane.shell, hostId: pane.hostId }}
      theme={theme}
      highlights={highlights}
      activeHighlightIds={activeIds}
      caseInsensitiveIds={caseIds}
      isActive={isActive}
      zoomLevel={zoomLevel}
      onTitleChange={(title) => onTitleChange(pane.id, title)}
      onClose={() => onClose(pane.id)}
    />,
    host
  );
};

export const TerminalWorkspace: React.FC<TerminalWorkspaceProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onAddSelected,
  onUpdateTabs,
  activePaneId,
  onSetActivePaneId,
  theme,
  highlights,
  zoomLevel = 100,
  paneHighlights,
  paneCase,
  isVisible = true,
}) => {
  const currentTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  // Terminal slots registered by the visible layout leaves
  const [slots, setSlots] = useState<Map<string, HTMLElement>>(new Map());
  const [hiddenEl, setHiddenEl] = useState<HTMLDivElement | null>(null);

  const registerSlot = useCallback((paneId: string, el: HTMLElement | null) => {
    setSlots((prev) => {
      if (el ? prev.get(paneId) === el : !prev.has(paneId)) return prev;
      const next = new Map(prev);
      if (el) next.set(paneId, el);
      else next.delete(paneId);
      return next;
    });
  }, []);

  // Tab drag & drop state
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  /** Final index the dragged tab would get if dropped now (live reorder preview), null = not over the tab bar. */
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  /** Tab slot left edges (tab-bar content coordinates, untransformed), measured when a drag starts. */
  const slotLefts = useRef<number[]>([]);
  const slotWidth = useRef(0);
  const tabEls = useRef(new Map<string, HTMLDivElement>());
  /** One frame without transform transitions right after a drop, so tabs don't slide from their old slot. */
  const [settling, setSettling] = useState(false);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const [tabBarWidth, setTabBarWidth] = useState(0);
  // Tabs being closed: they collapse with a short animation before they are really removed
  const [closingTabs, setClosingTabs] = useState<Set<string>>(new Set());
  const requestCloseTab = (id: string) => {
    if (closingTabs.has(id)) return;
    setClosingTabs((prev) => new Set(prev).add(id));
    setTimeout(() => {
      onCloseTab(id);
      setClosingTabs((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, TAB_CLOSE_MS);
  };
  // Newly added tabs render collapsed for one frame, then expand (open animation)
  const knownTabIdsRef = useRef<Set<string> | null>(null);
  if (knownTabIdsRef.current === null) knownTabIdsRef.current = new Set(tabs.map((t) => t.id));
  const freshTabIds = tabs.filter((t) => !knownTabIdsRef.current!.has(t.id)).map((t) => t.id);
  const [, forceTabRender] = useState(0);
  useEffect(() => {
    if (freshTabIds.length === 0) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        freshTabIds.forEach((id) => knownTabIdsRef.current!.add(id));
        forceTabRender((n) => n + 1);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [freshTabIds.join('|')]);
  // Same width for every tab: max 120px, shrinking as more tabs are opened
  const visibleTabCount = Math.max(1, tabs.length - closingTabs.size);
  const tabWidth = Math.round(Math.min(120, Math.max(40, tabBarWidth > 0 ? (tabBarWidth - 26 - 34) / visibleTabCount : 120)));

  const allPanes = useMemo(() => {
    const result: { pane: TerminalPaneItem; tabId: string }[] = [];
    tabs.forEach((t) =>
      collectPanes(t.root).forEach((pane) => {
        if (pane.type !== 'empty') result.push({ pane, tabId: t.id });
      })
    );
    return result;
  }, [tabs]);

  useEffect(() => {
    const el = tabBarRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTabBarWidth(el.clientWidth));
    ro.observe(el);
    setTabBarWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [tabs.length === 0]);

  /** `before` puts the new pane left of / above the split one. Returns the new pane's id. */
  const handleSplitPane = (paneId: string, direction: SplitDirection, before = false) => {
    if (!currentTab) return;

    const newPaneId = 'term_' + Math.random().toString(36).substring(2, 9);
    const targetPane = findPane(currentTab.root, paneId);
    // The placeholder remembers which session "Duplicate Session" should open
    let template: TerminalPaneItem['template'];
    if (targetPane?.type === 'empty') {
      template = targetPane.template;
    } else if (targetPane) {
      template = { type: targetPane.type as 'local' | 'ssh', shell: targetPane.shell, hostId: targetPane.hostId, title: targetPane.title };
    }
    const newPaneItem: TerminalPaneItem = {
      id: newPaneId,
      title: 'Drop Tab Here',
      type: 'empty',
      template,
    };

    const newRoot = splitInTree(currentTab.root, paneId, direction, newPaneItem, before);
    const updatedTabs = tabs.map((t) => {
      if (t.id === currentTab.id) {
        return {
          ...t,
          root: newRoot,
          activePaneId: newPaneId,
        };
      }
      return t;
    });

    onUpdateTabs(updatedTabs);
    onSetActivePaneId(newPaneId);
    return newPaneId;
  };

  /*
   * Workspace shortcuts. Capture phase on window, so they run before xterm turns the keys into shell input:
   *   Ctrl+Shift+Arrow  split the active pane, the new pane opening on that side
   *   Ctrl+Tab          leave the terminal for the tab bar (Tab alone belongs to the shell), and back again
   */
  const onShortcut = (e: KeyboardEvent) => {
    if (!isVisible || !currentTab || !e.ctrlKey || e.altKey || e.metaKey) return;
    const isTab = e.key === 'Tab';
    const isSplit = e.shiftKey && e.key.startsWith('Arrow');
    if ((!isTab && !isSplit) || document.querySelector('.modal-overlay, .context-menu')) return;
    const target = e.target as HTMLElement;
    // In a text field Ctrl+Shift+Arrow selects words
    if (isSplit && target.matches('input, textarea:not(.xterm-helper-textarea)')) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;

    const pane = findPane(currentTab.root, activePaneId) ?? findFirstPane(currentTab.root);
    if (!pane) return;
    const emptyButton = (id: string) =>
      document.querySelector<HTMLElement>(`.terminal-leaf[data-pane-id="${id}"] .empty-pane-btn`);

    if (isSplit) {
      const direction: SplitDirection = e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? 'horizontal' : 'vertical';
      const newId = handleSplitPane(pane.id, direction, e.key === 'ArrowLeft' || e.key === 'ArrowUp');
      // Land on the new pane's "Duplicate Session" button, so Enter fills it
      if (newId) setTimeout(() => emptyButton(newId)?.focus({ preventScroll: true }), 50);
    } else if (target.closest('.terminal-leaf')) {
      tabBarRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    } else if (pane.type === 'empty') {
      emptyButton(pane.id)?.focus();
    } else {
      focusTerminal(pane.id);
    }
  };
  const shortcutRef = useRef(onShortcut);
  shortcutRef.current = onShortcut;
  useEffect(() => {
    const listener = (e: KeyboardEvent) => shortcutRef.current(e);
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);

  /** "Duplicate Session" on an empty placeholder: start a copy of the pane it was split from. */
  const handleDuplicateEmptyPane = (paneId: string) => {
    const tab = tabs.find((t) => findPane(t.root, paneId));
    if (!tab) return;
    const target = findPane(tab.root, paneId);
    const tpl = target?.template || { type: 'local' as const, shell: 'CMD', title: 'Local CMD' };
    const newRoot = replaceLeaf(tab.root, paneId, () => ({
      type: 'leaf',
      pane: { id: paneId, title: tpl.title, originalTitle: tpl.title, type: tpl.type, shell: tpl.shell, hostId: tpl.hostId },
    }));
    onUpdateTabs(tabs.map((t) => (t.id === tab.id ? { ...t, root: newRoot, activePaneId: paneId } : t)));
    onSetActivePaneId(paneId);
  };

  // Closing one of several panes: it shrinks away (and its sibling grows) before it is really removed
  const [closingPaneIds, setClosingPaneIds] = useState<Set<string>>(new Set());
  const performClosePaneRef = useRef<(paneId: string) => void>(() => {});

  const handleClosePane = (paneId: string) => {
    const tab = tabs.find((t) => findPane(t.root, paneId));
    if (!tab) return;
    if (closingPaneIds.has(paneId)) return;
    if (!removeFromTree(tab.root, paneId) || tab.id !== currentTab?.id) {
      performClosePane(paneId); // last pane (tab close animation) or not visible: no pane animation
      return;
    }
    setClosingPaneIds((prev) => new Set(prev).add(paneId));
    setTimeout(() => {
      performClosePaneRef.current(paneId);
      setClosingPaneIds((prev) => {
        const next = new Set(prev);
        next.delete(paneId);
        return next;
      });
    }, SPLIT_ANIMATION_MS + 20);
  };

  const performClosePane = (paneId: string) => {
    const tab = tabs.find((t) => findPane(t.root, paneId));
    if (!tab) return;

    const newRoot = removeFromTree(tab.root, paneId);
    if (!newRoot) {
      // Last pane in tab closed -> close tab
      requestCloseTab(tab.id);
    } else {
      const remainingPane = findFirstPane(newRoot);
      const updatedTabs = tabs.map((t) => {
        if (t.id === tab.id) {
          return {
            ...t,
            root: newRoot,
            activePaneId: remainingPane ? remainingPane.id : '',
          };
        }
        return t;
      });
      onUpdateTabs(updatedTabs);
      if (remainingPane && tab.id === currentTab?.id) {
        onSetActivePaneId(remainingPane.id);
      }
    }
  };
  performClosePaneRef.current = performClosePane;

  /** Temporary rename done by the user: only the pane header changes. */
  const handleRenamePane = (paneId: string, newTitle: string) => {
    const tab = tabs.find((t) => findPane(t.root, paneId));
    if (!tab) return;
    const rename = (node: LayoutNode): LayoutNode =>
      node.type === 'leaf'
        ? node.pane.id === paneId
          ? { ...node, pane: { ...node.pane, title: newTitle } }
          : node
        : { ...node, first: rename(node.first), second: rename(node.second) };
    onUpdateTabs(tabs.map((t) => (t.id === tab.id ? { ...t, root: rename(t.root) } : t)));
  };

  const handleTitleChange = (paneId: string, newTitle: string) => {
    const tab = tabs.find((t) => findPane(t.root, paneId));
    if (!tab) return;

    const updateTitle = (node: LayoutNode): LayoutNode => {
      if (node.type === 'leaf') {
        if (node.pane.id === paneId) {
          const p = node.pane;
          const wasRenamed = !!p.originalTitle && p.originalTitle !== p.title;
          return { ...node, pane: { ...p, title: wasRenamed ? p.title : newTitle, originalTitle: wasRenamed ? p.originalTitle : newTitle } };
        }
        return node;
      }
      return {
        ...node,
        first: updateTitle(node.first),
        second: updateTitle(node.second),
      };
    };

    const newRoot = updateTitle(tab.root);
    const updatedTabs = tabs.map((t) => {
      if (t.id === tab.id) {
        const isTabMainPane = tab.root.type === 'leaf' && tab.root.pane.id === paneId;
        return {
          ...t,
          title: isTabMainPane ? newTitle : t.title,
          root: newRoot,
        };
      }
      return t;
    });
    onUpdateTabs(updatedTabs);
  };

  // XtermView captures its callbacks once per session, so route them through refs to avoid stale state
  const latestHandlers = useRef({ handleTitleChange, handleClosePane });
  latestHandlers.current = { handleTitleChange, handleClosePane };
  const stableTitleChange = useCallback((id: string, t: string) => latestHandlers.current.handleTitleChange(id, t), []);
  const stableClose = useCallback((id: string) => latestHandlers.current.handleClosePane(id), []);

  // ---- Tab drag & drop -------------------------------------------------

  const clearDrag = () => {
    setDragTabId(null);
    setDropIndex(null);
  };

  /** Pointer x in tab-bar content coordinates (accounts for horizontal scrolling). */
  const barContentX = (clientX: number) => {
    const bar = tabBarRef.current;
    if (!bar) return 0;
    return clientX - bar.getBoundingClientRect().left + bar.scrollLeft;
  };

  const measureSlots = () => {
    const bar = tabBarRef.current;
    if (!bar) return;
    const barLeft = bar.getBoundingClientRect().left - bar.scrollLeft;
    slotLefts.current = tabs.map((t) => {
      const el = tabEls.current.get(t.id);
      return el ? el.getBoundingClientRect().left - barLeft : 0;
    });
    const first = tabs.length ? tabEls.current.get(tabs[0].id) : undefined;
    slotWidth.current = first ? first.getBoundingClientRect().width : 0;
  };

  /** The tab bar decides the drop slot from the pointer: nearest slot center wins. */
  const handleTabBarDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!dragTabId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const lefts = slotLefts.current;
    if (lefts.length === 0) return;
    const x = barContentX(e.clientX);
    const half = slotWidth.current / 2;
    let best = 0;
    for (let k = 1; k < lefts.length; k++) {
      if (Math.abs(x - (lefts[k] + half)) < Math.abs(x - (lefts[best] + half))) best = k;
    }
    setDropIndex((prev) => (prev === best ? prev : best));
  };

  const handleTabBarDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    // Leaving the tab bar (e.g. towards a pane drop zone): tabs slide back to their places
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropIndex(null);
  };

  const handleTabDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragTabId || dropIndex === null) return clearDrag();

    const fromIndex = tabs.findIndex((t) => t.id === dragTabId);
    if (fromIndex !== -1 && fromIndex !== dropIndex) {
      const reordered = [...tabs];
      const [moved] = reordered.splice(fromIndex, 1);
      reordered.splice(dropIndex, 0, moved);
      // The preview already shows the new order: commit it without sliding tabs from their old slots
      setSettling(true);
      onUpdateTabs(reordered);
    }
    clearDrag();
  };

  useEffect(() => {
    if (!settling) return;
    const id = requestAnimationFrame(() => setSettling(false));
    return () => cancelAnimationFrame(id);
  }, [settling]);

  /** Live preview offset of a tab while dragging: where it moves to if the drag is dropped now. */
  const previewOffset = (index: number): number => {
    if (!dragTabId || dropIndex === null) return 0;
    const from = tabs.findIndex((t) => t.id === dragTabId);
    if (from === -1 || from === dropIndex) return 0;
    let target = index;
    if (index === from) target = dropIndex;
    else if (from < dropIndex && index > from && index <= dropIndex) target = index - 1;
    else if (dropIndex < from && index >= dropIndex && index < from) target = index + 1;
    const lefts = slotLefts.current;
    if (lefts[target] === undefined || lefts[index] === undefined) return 0;
    return lefts[target] - lefts[index];
  };

  /** Drop a dragged tab onto an edge of a pane: split that pane and adopt the tab's terminals. */
  const handleDropTabOnPane = (targetPaneId: string, position: DropPosition | 'center') => {
    const dragged = tabs.find((t) => t.id === dragTabId);
    clearDrag();
    if (!dragged || !currentTab || dragged.id === currentTab.id) return;
    if (!findPane(currentTab.root, targetPaneId)) return;

    const targetPane = findPane(currentTab.root, targetPaneId);
    const adoptActive = findPane(dragged.root, dragged.activePaneId)
      ? dragged.activePaneId
      : findFirstPane(dragged.root)?.id || targetPaneId;

    // Dropping onto an empty placeholder adopts the tab in place (replaces the placeholder)
    if (position === 'center' || targetPane?.type === 'empty') {
      if (targetPane?.type !== 'empty') return;
      const adoptedRoot = replaceLeaf(currentTab.root, targetPaneId, () => dragged.root);
      forEachPaneId(dragged.root, (id) => freshPaneIds.add(id)); // adopted panes fade in where they land
      onUpdateTabs(
        tabs
          .filter((t) => t.id !== dragged.id)
          .map((t) => (t.id === currentTab.id ? { ...t, root: adoptedRoot, activePaneId: adoptActive } : t))
      );
      onSelectTab(currentTab.id);
      onSetActivePaneId(adoptActive);
      return;
    }

    const direction: SplitDirection = position === 'left' || position === 'right' ? 'horizontal' : 'vertical';
    const draggedFirst = position === 'left' || position === 'top';

    const newRoot = replaceLeaf(currentTab.root, targetPaneId, (leaf) => {
      const created: LayoutNode = {
        type: 'split',
        direction,
        ratio: 0.5,
        first: draggedFirst ? dragged.root : leaf,
        second: draggedFirst ? leaf : dragged.root,
      };
      // Animate the drop: the dropped tab grows in from the edge it was dropped on
      freshSplits.set(created, draggedFirst ? 'first' : 'second');
      return created;
    });

    const adoptedActivePane = findPane(dragged.root, dragged.activePaneId)
      ? dragged.activePaneId
      : findFirstPane(dragged.root)?.id || targetPaneId;

    const updatedTabs = tabs
      .filter((t) => t.id !== dragged.id)
      .map((t) => (t.id === currentTab.id ? { ...t, root: newRoot, activePaneId: adoptedActivePane } : t));

    onUpdateTabs(updatedTabs);
    onSelectTab(currentTab.id);
    onSetActivePaneId(adoptedActivePane);
  };

  // Abort drag cleanly if the dragged tab disappears
  useEffect(() => {
    if (dragTabId && !tabs.some((t) => t.id === dragTabId)) clearDrag();
  }, [tabs, dragTabId]);

  const slotContext = useMemo(
    () => ({
      registerSlot,
      tabDropEnabled: !!dragTabId && !!currentTab && dragTabId !== currentTab.id,
      onDropTabOnPane: handleDropTabOnPane,
      onDuplicateEmptyPane: handleDuplicateEmptyPane,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [registerSlot, dragTabId, currentTab?.id, tabs]
  );

  const defaultCase = useMemo(
    () => new Set((highlights || []).filter((h) => h.caseInsensitive).map((h) => h.id)),
    [highlights]
  );

  const terminals = hiddenEl
    ? allPanes.map(({ pane, tabId }) => (
        <PaneTerminal
          key={pane.id}
          pane={pane}
          slot={tabId === currentTab?.id ? slots.get(pane.id) : undefined}
          hiddenEl={hiddenEl}
          isActive={isVisible && tabId === currentTab?.id && pane.id === activePaneId}
          theme={theme}
          highlights={highlights}
          zoomLevel={zoomLevel}
          activeIds={paneHighlights?.[pane.id]}
          caseIds={paneCase?.[pane.id] ?? defaultCase}
          onTitleChange={stableTitleChange}
          onClose={stableClose}
        />
      ))
    : null;

  const hiddenHost = <div ref={setHiddenEl} style={{ display: 'none' }} />;

  if (!currentTab || tabs.length === 0) {
    return (
      <div
        style={{
          flex: 1,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          color: 'var(--text-muted)',
          backgroundColor: 'var(--bg-primary)',
        }}
      >
        {hiddenHost}
        <Codicon name="terminal" size={48} color="var(--border-card)" />
        <p style={{ fontSize: 14 }}>No active terminal sessions</p>
        <button className="button" onClick={() => onNewTab('local', 'PowerShell')}>
          <Codicon name="add" size={13} color="var(--accent-cyan)" />
          <span>Open Local Terminal</span>
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-primary)',
      }}
    >
      {hiddenHost}
      {terminals}

      {/* Workspace tab bar */}
      <div
        ref={tabBarRef}
        onDragOver={handleTabBarDragOver}
        onDragLeave={handleTabBarDragLeave}
        onDrop={handleTabDrop}
        style={{
          height: 28,
          backgroundColor: 'var(--tab-header-bg, #11172a)',
          borderBottom: '1px solid var(--tab-header-border, #161B30)',
          display: 'flex',
          alignItems: 'flex-end',
          padding: '4px 20px 0 3px',
          gap: 2,
          overflowX: 'auto',
          userSelect: 'none',
        }}
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTabId;
          const isDragged = tab.id === dragTabId;
          const isClosing = closingTabs.has(tab.id) || freshTabIds.includes(tab.id);
          const offset = previewOffset(index);
          return (
            <div
              key={tab.id}
              ref={(el) => {
                if (el) tabEls.current.set(tab.id, el);
                else tabEls.current.delete(tab.id);
              }}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', tab.id);
                measureSlots();
                setDragTabId(tab.id);
              }}
              onDragEnd={clearDrag}
              role="tab"
              aria-selected={isActive}
              {...keyActivate(() => {
                onSelectTab(tab.id);
                onSetActivePaneId(tab.activePaneId);
              })}
              onClick={() => {
                onSelectTab(tab.id);
                onSetActivePaneId(tab.activePaneId);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                padding: isClosing ? '3px 0' : '3px 10px',
                height: 24,
                width: isClosing ? 0 : tabWidth,
                minWidth: isClosing ? 0 : tabWidth,
                maxWidth: isClosing ? 0 : tabWidth,
                marginRight: isClosing ? -2 : 0,
                overflow: 'hidden',
                pointerEvents: isClosing ? 'none' : undefined,
                boxSizing: 'border-box',
                flexShrink: 0,
                borderRadius: '4px 4px 4px 4px',
                backgroundColor: isActive ? 'var(--tab-active-bg, #090F22)' : 'var(--tab-inactive-bg, transparent)',
                borderTop: isActive ? '2px solid var(--tab-active-border, #00adb5)' : '2px solid transparent',
                // Live reorder preview: tabs slide aside to open the drop slot, the dragged one moves into it
                transform: offset ? `translateX(${offset}px)` : undefined,
                position: 'relative',
                zIndex: isDragged ? 1 : undefined,
                color: isActive ? 'var(--tab-active-fg, #00adb5)' : 'var(--tab-inactive-fg, #94a3b8)',
                fontSize: 11,
                cursor: 'default',
                whiteSpace: 'nowrap',
                opacity: isClosing ? 0 : isDragged ? 0.4 : 1,
                transition: `${settling ? '' : `transform ${TAB_REORDER_MS}ms cubic-bezier(0.2, 0, 0, 1), `}background-color 0.12s ease, width ${TAB_CLOSE_MS}ms ease, min-width ${TAB_CLOSE_MS}ms ease, max-width ${TAB_CLOSE_MS}ms ease, padding ${TAB_CLOSE_MS}ms ease, margin ${TAB_CLOSE_MS}ms ease, opacity ${TAB_CLOSE_MS}ms ease`,
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.backgroundColor = 'var(--tab-hover-bg, #161B30)';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.backgroundColor = 'var(--tab-inactive-bg, transparent)';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, overflow: 'hidden', flex: 1, minWidth: 0 }}>
                <Codicon
                  name="terminal"
                  size={11}
                  color={isActive ? 'var(--tab-active-fg, #00adb5)' : 'var(--tab-inactive-fg, #94a3b8)'}
                />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }} title={tab.title}>{tab.title}</span>
              </div>
              <button
                className={`tab-close-btn ${isActive ? 'active' : ''}`}
                draggable={false}
                style={{ padding: 1, width: 14, height: 14 }}
                onClick={(e) => {
                  e.stopPropagation();
                  requestCloseTab(tab.id);
                }}
              >
                <Codicon name="close" size={10} />
              </button>
            </div>
          );
        })}

        {/* Add Tab (+) Button */}
        <button
          className="tab-plus-btn"
          title="New Terminal"
          style={{
            width: 24,
            height: 24,
            padding: 0,
            fontWeight: 'bold',
            fontSize: 14,
            borderRadius: '4px 4px 0 0',
            marginLeft: 2,
          }}
          onClick={() => (onAddSelected ? onAddSelected() : onNewTab('local', 'PowerShell'))}
        >
          +
        </button>
      </div>

      {/* Workspace Active Split Root */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden', padding: 2, backgroundColor: 'var(--split-pane-bg, #090F22)' }}>
        <PaneSlotContext.Provider value={slotContext}>
          <SplitPaneView
            node={currentTab.root}
            activePaneId={activePaneId}
            onFocusPane={onSetActivePaneId}
            onSplitPane={handleSplitPane}
            onClosePane={handleClosePane}
            closingPaneIds={closingPaneIds}
            onTitleChange={handleTitleChange}
            onRenamePane={handleRenamePane}
            theme={theme}
            highlights={highlights}
            zoomLevel={zoomLevel}
          />
        </PaneSlotContext.Provider>
      </div>
    </div>
  );
};

// Tree Helper Functions
export function collectPanes(node: LayoutNode): TerminalPaneItem[] {
  if (node.type === 'leaf') return [node.pane];
  return [...collectPanes(node.first), ...collectPanes(node.second)];
}

function findPane(node: LayoutNode, id: string): TerminalPaneItem | null {
  if (node.type === 'leaf') {
    return node.pane.id === id ? node.pane : null;
  }
  return findPane(node.first, id) || findPane(node.second, id);
}

function findFirstPane(node: LayoutNode): TerminalPaneItem | null {
  if (node.type === 'leaf') return node.pane;
  return findFirstPane(node.first) || findFirstPane(node.second);
}

function replaceLeaf(
  node: LayoutNode,
  targetId: string,
  replacer: (leaf: LayoutNode) => LayoutNode
): LayoutNode {
  if (node.type === 'leaf') {
    return node.pane.id === targetId ? replacer(node) : node;
  }
  return {
    ...node,
    first: replaceLeaf(node.first, targetId, replacer),
    second: replaceLeaf(node.second, targetId, replacer),
  };
}

function splitInTree(
  node: LayoutNode,
  targetId: string,
  direction: SplitDirection,
  newPane: TerminalPaneItem,
  before = false
): LayoutNode {
  return replaceLeaf(node, targetId, (leaf) => {
    const added: LayoutNode = { type: 'leaf', pane: newPane };
    const created: LayoutNode = {
      type: 'split',
      direction,
      ratio: 0.5,
      first: before ? added : leaf,
      second: before ? leaf : added,
    };
    freshSplits.set(created, before ? 'first' : 'second'); // animate this split open once, from the new pane's side
    return created;
  });
}

function forEachPaneId(node: LayoutNode, fn: (id: string) => void): void {
  if (node.type === 'leaf') fn(node.pane.id);
  else {
    forEachPaneId(node.first, fn);
    forEachPaneId(node.second, fn);
  }
}

function removeFromTree(node: LayoutNode, targetId: string): LayoutNode | null {
  if (node.type === 'leaf') {
    return node.pane.id === targetId ? null : node;
  }

  const newFirst = removeFromTree(node.first, targetId);
  const newSecond = removeFromTree(node.second, targetId);

  if (!newFirst && !newSecond) return null;
  if (!newFirst) return newSecond;
  if (!newSecond) return newFirst;

  return {
    ...node,
    first: newFirst,
    second: newSecond,
  };
}
