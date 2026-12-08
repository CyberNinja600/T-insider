import React, { useState } from 'react';
import { HostProfile, ShellInfo, TerminalTheme } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { SearchableSelect, SelectItem } from '../common/SearchableSelect';

export type AppMode = 'DASHBOARD' | 'TERMINAL';

interface TopToolbarProps {
  mode: AppMode;
  onSwitchMode: (mode: AppMode) => void;
  hosts: HostProfile[];
  shells: ShellInfo[];
  themes: TerminalTheme[];
  currentTheme: TerminalTheme;
  onSelectTheme: (theme: TerminalTheme) => void;
  selectedShellOrHost: string;
  onSelectShellOrHost: (value: string) => void;
  onConnectHost: (host: HostProfile) => void;
  onLaunchShell: (shellName: string) => void;
  isSidebarVisible: boolean;
  onToggleSidebar: () => void;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onOpenSettings: () => void;
  onToggleFullScreen: () => void;
  hasActiveSessions: boolean;
}

const useIsFullscreen = () => {
  const [fs, setFs] = React.useState(!!document.fullscreenElement);
  React.useEffect(() => {
    const h = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  return fs;
};

export const TopToolbar: React.FC<TopToolbarProps> = ({
  mode,
  onSwitchMode,
  hosts,
  shells,
  themes,
  currentTheme,
  onSelectTheme,
  selectedShellOrHost,
  onSelectShellOrHost,
  onConnectHost,
  onLaunchShell,
  isSidebarVisible,
  onToggleSidebar,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onOpenSettings,
  onToggleFullScreen,
  hasActiveSessions,
}) => {
  const isFullscreen = useIsFullscreen();
  // Selecting only records the choice; the (+) tab button opens it (JavaFX behaviour)
  const handleDropdownChange = (val: string) => {
    onSelectShellOrHost(val);
  };

  const selectItems: SelectItem[] = [
    ...shells.map((sh) => ({ value: `shell:${sh.name}`, label: sh.name })),
    ...hosts.map((h) => ({
      value: `host:${h.id}`,
      label: h.name,
      searchText: `${h.ip || ''} ${h.username || ''} ${h.url || ''}`,
    })),
  ];

  return (
    <div className="top-bar">
      {/* Shell / Host searchable dropdown (visible in terminal mode only, like the JavaFX toolbar) */}
      {mode === 'TERMINAL' && (
        <>
          <span className="tb-label">Shell / Host:</span>
          <SearchableSelect
            className="shell-dropdown"
            items={selectItems}
            value={selectedShellOrHost}
            onChange={handleDropdownChange}
          />
        </>
      )}

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {mode === 'TERMINAL' ? (
        <>
          <button
            className="tb-btn tb-toggle"
            onClick={onToggleSidebar}
            title={isSidebarVisible ? 'Hide Sidebar' : 'Show Sidebar'}
          >
            <Codicon name={isSidebarVisible ? 'sidebarHide' : 'sidebar'} size={14} color="inherit" />
          </button>

          <span className="tb-label">Zoom:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <button className="tb-btn tb-zoom tb-icon" onClick={onZoomOut} title="Zoom Out (Ctrl -)">
              <Codicon name="zoomOut" size={11} color="inherit" />
            </button>
            <button className="tb-btn tb-zoom tb-zoom-reset" onClick={onZoomReset} title="Reset Zoom (Ctrl 0)">
              {Math.round(zoomLevel)}%
            </button>
            <button className="tb-btn tb-zoom tb-icon" onClick={onZoomIn} title="Zoom In (Ctrl +)">
              <Codicon name="zoomIn" size={11} color="inherit" />
            </button>
          </div>

          <button className="tb-btn tb-home" onClick={() => onSwitchMode('DASHBOARD')} title="Return to Dashboard">
            <Codicon name="home" size={14} color="inherit" />
          </button>
        </>
      ) : (
        hasActiveSessions && (
          <button className="tb-btn tb-home" onClick={() => onSwitchMode('TERMINAL')} title="Switch to Active Terminal">
            <Codicon name="terminal" size={14} color="inherit" />
          </button>
        )
      )}

      <button className="tb-btn tb-settings" onClick={onOpenSettings} title="Settings">
        <Codicon name="settings" size={14} color="inherit" />
      </button>

      <button className="tb-btn tb-toggle" onClick={onToggleFullScreen} title="Toggle Fullscreen">
        <Codicon name={isFullscreen ? 'fullscreenExit' : 'fullscreen'} size={14} color="inherit" />
      </button>
    </div>
  );
};
