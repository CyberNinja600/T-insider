import React from 'react';
import {
  SplitPaneView,
  LayoutNode,
  TerminalPaneItem,
  SplitDirection,
} from './SplitPaneView';
import { TerminalTheme, WordHighlight } from '../../types/models';
import { Codicon } from '../common/Codicon';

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
  onUpdateTabs: (tabs: TerminalTab[]) => void;
  activePaneId: string;
  onSetActivePaneId: (id: string) => void;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  zoomLevel?: number;
}

export const TerminalWorkspace: React.FC<TerminalWorkspaceProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onUpdateTabs,
  activePaneId,
  onSetActivePaneId,
  theme,
  highlights,
  zoomLevel = 100,
}) => {
  const currentTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const handleSplitPane = (paneId: string, direction: SplitDirection) => {
    if (!currentTab) return;

    const newPaneId = 'term_' + Math.random().toString(36).substring(2, 9);
    const targetPane = findPane(currentTab.root, paneId);
    const newPaneItem: TerminalPaneItem = {
      id: newPaneId,
      title: targetPane ? targetPane.title : 'Terminal',
      type: targetPane ? targetPane.type : 'local',
      shell: targetPane?.shell,
      hostId: targetPane?.hostId,
    };

    const newRoot = splitInTree(currentTab.root, paneId, direction, newPaneItem);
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
  };

  const handleClosePane = (paneId: string) => {
    if (!currentTab) return;

    const newRoot = removeFromTree(currentTab.root, paneId);
    if (!newRoot) {
      // Last pane in tab closed -> close tab
      onCloseTab(currentTab.id);
    } else {
      const remainingPane = findFirstPane(newRoot);
      const updatedTabs = tabs.map((t) => {
        if (t.id === currentTab.id) {
          return {
            ...t,
            root: newRoot,
            activePaneId: remainingPane ? remainingPane.id : '',
          };
        }
        return t;
      });
      onUpdateTabs(updatedTabs);
      if (remainingPane) {
        onSetActivePaneId(remainingPane.id);
      }
    }
  };

  const handleTitleChange = (paneId: string, newTitle: string) => {
    if (!currentTab) return;

    const updateTitle = (node: LayoutNode): LayoutNode => {
      if (node.type === 'leaf') {
        if (node.pane.id === paneId) {
          return { ...node, pane: { ...node.pane, title: newTitle } };
        }
        return node;
      }
      return {
        ...node,
        first: updateTitle(node.first),
        second: updateTitle(node.second),
      };
    };

    const newRoot = updateTitle(currentTab.root);
    const updatedTabs = tabs.map((t) => {
      if (t.id === currentTab.id) {
        const isTabMainPane = currentTab.root.type === 'leaf' && currentTab.root.pane.id === paneId;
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
      {/* Workspace Tab Bar matching JavaFX TabHeader */}
      <div
        style={{
          height: 28,
          backgroundColor: '#11172a',
          borderBottom: '1px solid #161B30',
          display: 'flex',
          alignItems: 'flex-end',
          padding: '4px 20px 0 6px',
          gap: 2,
          overflowX: 'auto',
          userSelect: 'none',
        }}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => {
                onSelectTab(tab.id);
                onSetActivePaneId(tab.activePaneId);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                padding: '3px 10px',
                height: 24,
                maxWidth: 180,
                minWidth: 80,
                borderRadius: '4px 4px 0 0',
                backgroundColor: isActive ? '#090F22' : 'transparent',
                borderTop: isActive ? '2px solid #00adb5' : '2px solid transparent',
                color: isActive ? '#00adb5' : '#94a3b8',
                fontSize: 11,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'background-color 0.12s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.backgroundColor = '#161B30';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, overflow: 'hidden' }}>
                <Codicon name="terminal" size={11} color={isActive ? '#00adb5' : '#94a3b8'} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tab.title}</span>
              </div>
              <button
                className="button"
                style={{
                  padding: 1,
                  width: 14,
                  height: 14,
                  border: 'none',
                  background: 'transparent',
                  color: 'inherit',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
              >
                <Codicon name="close" size={10} />
              </button>
            </div>
          );
        })}

        {/* Add Tab (+) Button */}
        <button
          className="button"
          title="New Terminal"
          style={{
            width: 24,
            height: 24,
            padding: 0,
            backgroundColor: '#161B30',
            borderColor: '#2a3356',
            color: '#00adb5',
            fontWeight: 'bold',
            fontSize: 14,
            borderRadius: '4px 4px 0 0',
            marginLeft: 2,
          }}
          onClick={() => onNewTab('local', 'PowerShell')}
        >
          +
        </button>
      </div>

      {/* Workspace Active Split Root */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden', padding: 2 }}>
        <SplitPaneView
          node={currentTab.root}
          activePaneId={activePaneId}
          onFocusPane={onSetActivePaneId}
          onSplitPane={handleSplitPane}
          onClosePane={handleClosePane}
          onTitleChange={handleTitleChange}
          theme={theme}
          highlights={highlights}
          zoomLevel={zoomLevel}
        />
      </div>
    </div>
  );
};

// Tree Helper Functions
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

function splitInTree(
  node: LayoutNode,
  targetId: string,
  direction: SplitDirection,
  newPane: TerminalPaneItem
): LayoutNode {
  if (node.type === 'leaf') {
    if (node.pane.id === targetId) {
      return {
        type: 'split',
        direction,
        ratio: 0.5,
        first: node,
        second: { type: 'leaf', pane: newPane },
      };
    }
    return node;
  }
  return {
    ...node,
    first: splitInTree(node.first, targetId, direction, newPane),
    second: splitInTree(node.second, targetId, direction, newPane),
  };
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
