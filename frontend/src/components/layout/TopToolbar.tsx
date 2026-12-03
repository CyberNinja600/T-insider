import React, { useState } from 'react';
import { HostProfile, ShellInfo, TerminalTheme } from '../../types/models';
import { Codicon } from '../common/Codicon';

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
  const handleDropdownChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    onSelectShellOrHost(val);

    // If host profile selected, initiate connection immediately
    if (val.startsWith('host:')) {
      const hostId = val.substring(5);
      const host = hosts.find((h) => h.id === hostId);
      if (host) {
        onConnectHost(host);
      }
    } else if (val.startsWith('shell:')) {
      const shellName = val.substring(6);
      onLaunchShell(shellName);
    }
  };

  return (
    <div className="top-bar">
      {/* Left: Shell / Host Label and Searchable Dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, color: 'var(--text-title)', whiteSpace: 'nowrap' }}>
          Shell / Host:
        </span>

        <select
          value={selectedShellOrHost}
          onChange={handleDropdownChange}
          style={{
            width: 140,
            height: 28,
            backgroundColor: 'var(--bg-card)',
            color: '#ffffff',
            border: '1px solid var(--border-card)',
            borderRadius: 4,
            fontSize: 12,
            padding: '2px 8px',
          }}
        >
          <optgroup label="Local Terminals">
            {shells.map((s) => (
              <option key={s.id} value={`shell:${s.name}`}>
                {s.name}
              </option>
            ))}
          </optgroup>
          {hosts.length > 0 && (
            <optgroup label="Remote Hosts">
              {hosts.map((h) => (
                <option key={h.id} value={`host:${h.id}`}>
                  {h.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* Left-Middle: Theme Options Dropdown directly on Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 12 }}>
        <span style={{ fontSize: 12, color: 'var(--text-title)', whiteSpace: 'nowrap' }}>
          Theme:
        </span>
        <select
          value={currentTheme.name}
          onChange={(e) => {
            const found = themes.find((t) => t.name.toLowerCase() === e.target.value.toLowerCase());
            if (found) onSelectTheme(found);
          }}
          style={{
            width: 175,
            height: 28,
            backgroundColor: 'var(--bg-card)',
            color: '#ffffff',
            border: '1px solid var(--border-card)',
            borderRadius: 4,
            fontSize: 12,
            padding: '2px 8px',
          }}
        >
          {themes.map((t) => (
            <option key={t.name} value={t.name}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {/* Center Spacer */}
      <div style={{ flex: 1 }} />

      {/* Right Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {mode === 'TERMINAL' ? (
          <>
            {/* Sidebar Visibility Toggle Button */}
            <button
              className="button"
              onClick={onToggleSidebar}
              title={isSidebarVisible ? 'Hide Sidebar' : 'Show Sidebar'}
              style={{ width: 34, height: 28, padding: 0 }}
            >
              <Codicon name="sidebar" size={13} color="var(--text-secondary)" />
            </button>

            {/* Zoom Controls */}
            <span style={{ fontSize: 12, color: 'var(--text-title)', marginLeft: 6 }}>
              Zoom:
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                className="button"
                onClick={onZoomOut}
                title="Zoom Out (Ctrl -)"
                style={{ width: 28, height: 28, padding: 0 }}
              >
                <Codicon name="zoomOut" size={12} color="var(--text-secondary)" />
              </button>
              <button
                className="button"
                onClick={onZoomReset}
                title="Reset Zoom (Ctrl 0)"
                style={{ height: 28, padding: '0 8px', fontSize: 11, minWidth: 46 }}
              >
                {Math.round(zoomLevel)}%
              </button>
              <button
                className="button"
                onClick={onZoomIn}
                title="Zoom In (Ctrl +)"
                style={{ width: 28, height: 28, padding: 0 }}
              >
                <Codicon name="zoomIn" size={12} color="var(--text-secondary)" />
              </button>
            </div>

            {/* Back to Dashboard Button */}
            <button
              className="button"
              onClick={() => onSwitchMode('DASHBOARD')}
              title="Return to Dashboard"
              style={{ width: 34, height: 28, padding: 0, marginLeft: 4 }}
            >
              <Codicon name="home" size={14} color="var(--accent-cyan)" />
            </button>
          </>
        ) : (
          <>
            {/* Return to Terminal Button (if sessions exist) */}
            {hasActiveSessions && (
              <button
                className="button"
                onClick={() => onSwitchMode('TERMINAL')}
                title="Switch to Active Terminal"
                style={{ width: 34, height: 28, padding: 0 }}
              >
                <Codicon name="terminal" size={14} color="var(--accent-cyan)" />
              </button>
            )}
          </>
        )}

        {/* Settings Button */}
        <button
          className="button"
          onClick={onOpenSettings}
          title="Settings"
          style={{ width: 34, height: 28, padding: 0 }}
        >
          <Codicon name="settings" size={14} color="var(--text-secondary)" />
        </button>

        {/* Fullscreen Button */}
        <button
          className="button"
          onClick={onToggleFullScreen}
          title="Toggle Fullscreen"
          style={{ width: 34, height: 28, padding: 0 }}
        >
          <Codicon name="fullscreen" size={13} color="var(--text-secondary)" />
        </button>
      </div>
    </div>
  );
};

