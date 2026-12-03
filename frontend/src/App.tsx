import React, { useState, useEffect } from 'react';
import { TitleBar } from './components/layout/TitleBar';
import { TopToolbar, AppMode } from './components/layout/TopToolbar';
import { SlimNavRail, DashboardTab } from './components/layout/SlimNavRail';
import { TerminalSidebar } from './components/layout/TerminalSidebar';
import { DashboardContainer } from './components/dashboard/DashboardContainer';
import { TerminalWorkspace, TerminalTab } from './components/terminal/TerminalWorkspace';
import { HostModal } from './components/modals/HostModal';
import { SnippetModal } from './components/modals/SnippetModal';
import { HighlightModal } from './components/modals/HighlightModal';
import { PackageModal } from './components/modals/PackageModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { api } from './api/client';
import { applyTheme } from './utils/themeApplicator';
import {
  HostProfile,
  Snippet,
  SnippetPackage,
  WordHighlight,
  HighlightPackage,
  TerminalTheme,
  ShellInfo,
  BackendStatus,
} from './types/models';

export const App: React.FC = () => {
  // Application Mode: DASHBOARD vs TERMINAL
  const [mode, setMode] = useState<AppMode>('DASHBOARD');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('connections');
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);

  // Zoom Level (100% default, min 50%, max 250%)
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  // Backend Data
  const [status, setStatus] = useState<BackendStatus | null>(null);
  const [hosts, setHosts] = useState<HostProfile[]>([]);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [packages, setPackages] = useState<SnippetPackage[]>([]);
  const [highlights, setHighlights] = useState<WordHighlight[]>([]);
  const [highlightPackages, setHighlightPackages] = useState<HighlightPackage[]>([]);
  const [shells, setShells] = useState<ShellInfo[]>([]);

  // Selected Shell / Host in Top Dropdown
  const [selectedShellOrHost, setSelectedShellOrHost] = useState<string>('shell:PowerShell');

  // Themes & Settings
  const [gradientsEnabled, setGradientsEnabled] = useState<boolean>(false);
  const [autoEnterSnippet, setAutoEnterSnippet] = useState<boolean>(true);

  const [themes, setThemes] = useState<TerminalTheme[]>([
    {
      name: 'Default Space Blue',
      background: '#090F22',
      foreground: '#e2e8f0',
      cursor: '#00adb5',
      selection: '#161B30',
    },
  ]);
  const [currentTheme, setCurrentTheme] = useState<TerminalTheme>({
    name: 'Default Space Blue',
    background: '#090F22',
    foreground: '#e2e8f0',
    cursor: '#00adb5',
    selection: '#161B30',
  });

  // Terminal Tabs & Workspace Layout
  const [tabs, setTabs] = useState<TerminalTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('');
  const [activePaneId, setActivePaneId] = useState<string>('');

  // Modals State
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [editingHost, setEditingHost] = useState<HostProfile | null>(null);

  const [isSnippetModalOpen, setIsSnippetModalOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null);

  const [isHighlightModalOpen, setIsHighlightModalOpen] = useState(false);
  const [editingHighlight, setEditingHighlight] = useState<WordHighlight | null>(null);

  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);
  const [packageModalType, setPackageModalType] = useState<'snippet' | 'highlight'>('snippet');

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Load Initial Data
  const loadInitialData = async () => {
    try {
      const [s, h, sn, pk, hl, hp, sh, th, setts] = await Promise.all([
        api.getStatus().catch(() => null),
        api.getHosts().catch(() => []),
        api.getSnippets().catch(() => []),
        api.getPackages().catch(() => []),
        api.getHighlights().catch(() => []),
        api.getHighlightPackages().catch(() => []),
        api.getShells().catch(() => []),
        api.getThemes().catch(() => []),
        api.getSettings().catch(() => ({}) as Record<string, string>),
      ]);

      if (s) setStatus(s);
      setHosts(h);
      setSnippets(sn);
      setPackages(pk);
      setHighlights(hl);
      setHighlightPackages(hp);
      setShells(sh);

      const isGrad = setts?.gradientEnabled === 'true';
      const isAuto = setts?.autoEnterSnippet !== 'false';
      setGradientsEnabled(isGrad);
      setAutoEnterSnippet(isAuto);

      if (th && th.length > 0) {
        setThemes(th);
        const savedThemeName = setts?.theme || 'Forest-night-tinsider';
        const found =
          th.find((t) => t.name.toLowerCase() === savedThemeName.toLowerCase()) ||
          th[0];
        setCurrentTheme(found);
        applyTheme(found, isGrad);
      }

      if (sh.length > 0) {
        setSelectedShellOrHost(`shell:${sh[0].name}`);
      }
    } catch (e) {
      console.error('Error loading initial data:', e);
    }
  };

  const handleSelectTheme = (newTheme: TerminalTheme) => {
    setCurrentTheme(newTheme);
    applyTheme(newTheme, gradientsEnabled);
    api
      .getSettings()
      .then((existing) => {
        api.saveSettings({ ...existing, theme: newTheme.name });
      })
      .catch(() => {
        api.saveSettings({ theme: newTheme.name });
      });
  };

  const handleToggleGradients = (enabled: boolean) => {
    setGradientsEnabled(enabled);
    applyTheme(currentTheme, enabled);
    api
      .getSettings()
      .then((existing) => {
        api.saveSettings({ ...existing, gradientEnabled: String(enabled) });
      })
      .catch(() => {
        api.saveSettings({ gradientEnabled: String(enabled) });
      });
  };

  const handleToggleAutoEnter = (enabled: boolean) => {
    setAutoEnterSnippet(enabled);
    api
      .getSettings()
      .then((existing) => {
        api.saveSettings({ ...existing, autoEnterSnippet: String(enabled) });
      })
      .catch(() => {
        api.saveSettings({ autoEnterSnippet: String(enabled) });
      });
  };

  useEffect(() => {
    loadInitialData();
    const interval = setInterval(async () => {
      try {
        const st = await api.getStatus();
        setStatus(st);
      } catch (ignored) {}
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // Global Keyboard Shortcuts (Zoom In, Zoom Out, Reset, Fullscreen)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoomLevel((prev) => Math.min(250, prev + 10));
        } else if (e.key === '-') {
          e.preventDefault();
          setZoomLevel((prev) => Math.max(50, prev - 10));
        } else if (e.key === '0') {
          e.preventDefault();
          setZoomLevel(100);
        }
      } else if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullScreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Launch a new terminal tab
  const handleNewTab = (type: 'local' | 'ssh' = 'local', shell: string = 'PowerShell', hostId?: string, title?: string) => {
    const paneId = 'term_' + Math.random().toString(36).substring(2, 9);
    const tabId = 'tab_' + Math.random().toString(36).substring(2, 9);
    const tabTitle = title || (type === 'ssh' ? 'SSH Session' : shell);

    const newTab: TerminalTab = {
      id: tabId,
      title: tabTitle,
      activePaneId: paneId,
      root: {
        type: 'leaf',
        pane: {
          id: paneId,
          title: tabTitle,
          type,
          shell,
          hostId,
        },
      },
    };

    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(tabId);
    setActivePaneId(paneId);
    setMode('TERMINAL');
  };

  const handleCloseTab = (id: string) => {
    setTabs((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.length > 0 && activeTabId === id) {
        setActiveTabId(remaining[remaining.length - 1].id);
        setActivePaneId(remaining[remaining.length - 1].activePaneId);
      } else if (remaining.length === 0) {
        setActiveTabId('');
        setActivePaneId('');
        setMode('DASHBOARD');
      }
      return remaining;
    });
  };

  // Connect to Host
  const handleConnectHost = (host: HostProfile) => {
    handleNewTab('ssh', undefined, host.id, host.name || `${host.username}@${host.url || host.ip}`);
  };

  // Launch Local Shell
  const handleLaunchShell = (shellName: string) => {
    handleNewTab('local', shellName, undefined, shellName);
  };

  // Run Snippet into Active Terminal
  const handleRunSnippet = (code: string) => {
    if (tabs.length === 0) {
      handleNewTab('local', 'PowerShell');
    }
    setMode('TERMINAL');

    setTimeout(() => {
      const targetSession = activePaneId;
      if (targetSession) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host || 'localhost:8765';
        const ws = new WebSocket(`${protocol}//${host}/ws/terminal/${targetSession}`);
        ws.onopen = () => {
          const toSend = autoEnterSnippet ? code + '\r' : code;
          ws.send(JSON.stringify({ action: 'data', data: toSend }));
          setTimeout(() => ws.close(), 100);
        };
      }
    }, 150);
  };

  // Paste Snippet into Active Terminal (without Enter)
  const handlePasteSnippet = (code: string) => {
    if (tabs.length === 0) {
      handleNewTab('local', 'PowerShell');
    }
    setMode('TERMINAL');

    setTimeout(() => {
      const targetSession = activePaneId;
      if (targetSession) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host || 'localhost:8765';
        const ws = new WebSocket(`${protocol}//${host}/ws/terminal/${targetSession}`);
        ws.onopen = () => {
          ws.send(JSON.stringify({ action: 'data', data: code }));
          setTimeout(() => ws.close(), 100);
        };
      }
    }, 150);
  };

  // Host CRUD
  const handleSaveHost = async (host: HostProfile) => {
    const saved = await api.saveHost(host);
    setHosts((prev) => {
      const filtered = prev.filter((h) => h.id !== saved.id);
      return [...filtered, saved];
    });
  };

  const handleDeleteHost = async (id: string) => {
    if (confirm('Are you sure you want to delete this host profile?')) {
      await api.deleteHost(id);
      setHosts((prev) => prev.filter((h) => h.id !== id));
    }
  };

  // Snippet CRUD
  const handleSaveSnippet = async (snippet: Snippet) => {
    const saved = await api.saveSnippet(snippet);
    setSnippets((prev) => {
      const filtered = prev.filter((s) => s.id !== saved.id);
      return [...filtered, saved];
    });
  };

  const handleDeleteSnippet = async (id: string) => {
    if (confirm('Delete this snippet?')) {
      await api.deleteSnippet(id);
      setSnippets((prev) => prev.filter((s) => s.id !== id));
    }
  };

  // Package CRUD
  const handleSavePackage = async (name: string) => {
    if (packageModalType === 'snippet') {
      const saved = await api.savePackage({ id: '', name });
      setPackages((prev) => [...prev, saved]);
    } else {
      const saved = await api.saveHighlightPackage({ id: '', name });
      setHighlightPackages((prev) => [...prev, saved]);
    }
  };

  const handleDeleteSnippetPackage = async (id: string) => {
    if (confirm('Delete this snippet package? Snippets will become standalone.')) {
      await api.deletePackage(id);
      setPackages((prev) => prev.filter((p) => p.id !== id));
      setSnippets((prev) =>
        prev.map((s) => (s.packageId === id ? { ...s, packageId: undefined } : s))
      );
    }
  };

  const handleDeleteHighlightPackage = async (id: string) => {
    if (confirm('Delete this highlight package?')) {
      await api.deleteHighlightPackage(id);
      setHighlightPackages((prev) => prev.filter((p) => p.id !== id));
    }
  };

  // Highlight CRUD
  const handleSaveHighlight = async (hl: WordHighlight) => {
    const saved = await api.saveHighlight(hl);
    setHighlights((prev) => {
      const filtered = prev.filter((h) => h.id !== saved.id);
      return [...filtered, saved];
    });
  };

  const handleDeleteHighlight = async (id: string) => {
    if (confirm('Delete this highlight rule?')) {
      await api.deleteHighlight(id);
      setHighlights((prev) => prev.filter((h) => h.id !== id));
    }
  };

  // Fullscreen
  const handleToggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-primary)',
        overflow: 'hidden',
      }}
    >
      {/* 1. Window Custom Title Bar */}
      <TitleBar />

      {/* 2. Top Tool Bar */}
      <TopToolbar
        mode={mode}
        onSwitchMode={setMode}
        hosts={hosts}
        shells={shells}
        themes={themes}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        selectedShellOrHost={selectedShellOrHost}
        onSelectShellOrHost={setSelectedShellOrHost}
        onConnectHost={handleConnectHost}
        onLaunchShell={handleLaunchShell}
        isSidebarVisible={isSidebarVisible}
        onToggleSidebar={() => setIsSidebarVisible(!isSidebarVisible)}
        zoomLevel={zoomLevel}
        onZoomIn={() => setZoomLevel((prev) => Math.min(250, prev + 10))}
        onZoomOut={() => setZoomLevel((prev) => Math.max(50, prev - 10))}
        onZoomReset={() => setZoomLevel(100)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onToggleFullScreen={handleToggleFullScreen}
        hasActiveSessions={tabs.length > 0}
      />

      {/* 3. Main Center Workspace: Dashboard Mode vs Terminal Mode */}
      <div style={{ flex: 1, display: 'flex', position: 'relative', overflow: 'hidden' }}>
        {mode === 'DASHBOARD' ? (
          <>
            {/* Left: 120px Slim Navigation Rail */}
            <SlimNavRail
              currentTab={dashboardTab}
              onSelectTab={setDashboardTab}
            />

            {/* Center: Dashboard Views Container */}
            <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
              <DashboardContainer
                currentTab={dashboardTab}
                hosts={hosts}
                snippets={snippets}
                packages={packages}
                highlights={highlights}
                highlightPackages={highlightPackages}
                shells={shells}
                tabs={tabs}
                onConnectHost={handleConnectHost}
                onAddHost={() => {
                  setEditingHost(null);
                  setIsHostModalOpen(true);
                }}
                onEditHost={(h) => {
                  setEditingHost(h);
                  setIsHostModalOpen(true);
                }}
                onDeleteHost={handleDeleteHost}
                onRunSnippet={handleRunSnippet}
                onAddSnippet={() => {
                  setEditingSnippet(null);
                  setIsSnippetModalOpen(true);
                }}
                onEditSnippet={(s) => {
                  setEditingSnippet(s);
                  setIsSnippetModalOpen(true);
                }}
                onDeleteSnippet={handleDeleteSnippet}
                onAddPackage={() => {
                  setPackageModalType('snippet');
                  setIsPackageModalOpen(true);
                }}
                onDeletePackage={handleDeleteSnippetPackage}
                onLaunchShell={handleLaunchShell}
                onAddHighlight={() => {
                  setEditingHighlight(null);
                  setIsHighlightModalOpen(true);
                }}
                onEditHighlight={(hl) => {
                  setEditingHighlight(hl);
                  setIsHighlightModalOpen(true);
                }}
                onDeleteHighlight={handleDeleteHighlight}
                onAddHighlightPackage={() => {
                  setPackageModalType('highlight');
                  setIsPackageModalOpen(true);
                }}
                onDeleteHighlightPackage={handleDeleteHighlightPackage}
                onOpenSession={(tabId) => {
                  setActiveTabId(tabId);
                  const tab = tabs.find((t) => t.id === tabId);
                  if (tab) setActivePaneId(tab.activePaneId);
                  setMode('TERMINAL');
                }}
                onCloseSession={handleCloseTab}
              />
            </div>
          </>
        ) : (
          <>
            {/* Left: 240px Execution Sidebar in Terminal Mode */}
            <TerminalSidebar
              isVisible={isSidebarVisible}
              snippets={snippets}
              packages={packages}
              highlights={highlights}
              highlightPackages={highlightPackages}
              onRunSnippet={handleRunSnippet}
              onPasteSnippet={handlePasteSnippet}
              onAddSnippet={() => {
                setEditingSnippet(null);
                setIsSnippetModalOpen(true);
              }}
              onEditSnippet={(s) => {
                setEditingSnippet(s);
                setIsSnippetModalOpen(true);
              }}
            />

            {/* Center: Terminal Workspace */}
            <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
              <TerminalWorkspace
                tabs={tabs}
                activeTabId={activeTabId}
                onSelectTab={setActiveTabId}
                onCloseTab={handleCloseTab}
                onNewTab={handleNewTab}
                onUpdateTabs={setTabs}
                activePaneId={activePaneId}
                onSetActivePaneId={setActivePaneId}
                theme={currentTheme}
                highlights={highlights}
                zoomLevel={zoomLevel}
              />
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      <HostModal
        isOpen={isHostModalOpen}
        onClose={() => setIsHostModalOpen(false)}
        onSave={handleSaveHost}
        initialHost={editingHost}
      />

      <SnippetModal
        isOpen={isSnippetModalOpen}
        onClose={() => setIsSnippetModalOpen(false)}
        onSave={handleSaveSnippet}
        packages={packages}
        initialSnippet={editingSnippet}
      />

      <HighlightModal
        isOpen={isHighlightModalOpen}
        onClose={() => setIsHighlightModalOpen(false)}
        onSave={handleSaveHighlight}
        packages={highlightPackages}
        initialHighlight={editingHighlight}
      />

      <PackageModal
        isOpen={isPackageModalOpen}
        title={packageModalType === 'snippet' ? 'New Snippet Package' : 'New Highlight Package'}
        onClose={() => setIsPackageModalOpen(false)}
        onSave={handleSavePackage}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        themes={themes}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        gradientsEnabled={gradientsEnabled}
        onToggleGradients={handleToggleGradients}
        autoEnterSnippet={autoEnterSnippet}
        onToggleAutoEnter={handleToggleAutoEnter}
      />
    </div>
  );
};

