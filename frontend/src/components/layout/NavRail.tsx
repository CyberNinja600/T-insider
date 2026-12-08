import React from 'react';
import { Codicon } from '../common/Codicon';

export type MainViewMode = 'dashboard' | 'terminal';

interface NavRailProps {
  currentMode: MainViewMode;
  onSetMode: (mode: MainViewMode) => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  sidebarTab: 'snippets' | 'highlights';
  onSetSidebarTab: (tab: 'snippets' | 'highlights') => void;
  onOpenSettings: () => void;
}

export const NavRail: React.FC<NavRailProps> = ({
  currentMode,
  onSetMode,
  isSidebarOpen,
  onToggleSidebar,
  sidebarTab,
  onSetSidebarTab,
  onOpenSettings,
}) => {
  return (
    <div
      style={{
        width: 'var(--navrail-width)',
        height: '100%',
        backgroundColor: '#0a0f24',
        borderRight: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 0',
        userSelect: 'none',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
        <button
          className="button"
          title="Dashboard"
          onClick={() => onSetMode('dashboard')}
          style={{
            width: 36,
            height: 36,
            backgroundColor: currentMode === 'dashboard' ? 'var(--bg-hover)' : 'transparent',
            color: currentMode === 'dashboard' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
          }}
        >
          <Codicon name="home" size={18} />
        </button>

        <button
          className="button"
          title="Terminal Workspace"
          onClick={() => onSetMode('terminal')}
          style={{
            width: 36,
            height: 36,
            backgroundColor: currentMode === 'terminal' ? 'var(--bg-hover)' : 'transparent',
            color: currentMode === 'terminal' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
          }}
        >
          <Codicon name="terminal" size={18} />
        </button>

        <div style={{ width: 24, height: 1, backgroundColor: 'var(--border-subtle)', margin: '4px 0' }} />

        <button
          className="button"
          title="Snippets Drawer"
          onClick={() => {
            if (isSidebarOpen && sidebarTab === 'snippets') {
              onToggleSidebar();
            } else {
              onSetSidebarTab('snippets');
              if (!isSidebarOpen) onToggleSidebar();
            }
          }}
          style={{
            width: 36,
            height: 36,
            backgroundColor: isSidebarOpen && sidebarTab === 'snippets' ? 'var(--bg-hover)' : 'transparent',
            color: isSidebarOpen && sidebarTab === 'snippets' ? '#E5C07B' : 'var(--text-secondary)',
          }}
        >
          <Codicon name="file" size={18} />
        </button>

        <button
          className="button"
          title="Highlights Drawer"
          onClick={() => {
            if (isSidebarOpen && sidebarTab === 'highlights') {
              onToggleSidebar();
            } else {
              onSetSidebarTab('highlights');
              if (!isSidebarOpen) onToggleSidebar();
            }
          }}
          style={{
            width: 36,
            height: 36,
            backgroundColor: isSidebarOpen && sidebarTab === 'highlights' ? 'var(--bg-hover)' : 'transparent',
            color: isSidebarOpen && sidebarTab === 'highlights' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
          }}
        >
          <Codicon name="eye" size={18} />
        </button>
      </div>

      <div>
        <button
          className="button"
          title="Settings"
          onClick={onOpenSettings}
          style={{ width: 36, height: 36 }}
        >
          <Codicon name="settings" size={18} />
        </button>
      </div>
    </div>
  );
};

