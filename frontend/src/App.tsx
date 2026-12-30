import React, { useState, useEffect, useRef } from 'react';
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
import { ConfirmModal } from './components/modals/ConfirmModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { WhatsNewModal } from './components/modals/WhatsNewModal';
import { RELEASE_NOTES } from './data/releaseNotes';
import { APP_VERSION } from './utils/appVersion';
import { api } from './api/client';
import { TerminalSocket } from './api/terminalSocket';
import { focusTerminal } from './components/terminal/XtermView';
import { applyTheme } from './utils/themeApplicator';
import { isDefaultHighlight, isDefaultPackage } from './utils/defaults';
import { copyName } from './utils/copyName';
import { moveId, DropSide } from './components/common/useSortableList';
import {
  HostProfile,
  Snippet,
  SnippetPackage,
  WordHighlight,
  HighlightPackage,
  TerminalTheme,
  ShellInfo,
} from './types/models';

export const App: React.FC = () => {
  // Application Mode: DASHBOARD vs TERMINAL
  const [mode, setMode] = useState<AppMode>('DASHBOARD');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('connections');
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);

  // Dashboard <-> Terminal switch: the incoming view fades in and slides slightly from the side it
  // "comes from" (terminal from the right, dashboard from the left). Uses the Web Animations API on the
  // workspace container so nothing remounts and terminal sizes are untouched (transform/opacity only).
  const workspaceRef = useRef<HTMLDivElement>(null);
  const prevModeRef = useRef<AppMode>(mode);
  useEffect(() => {
    if (prevModeRef.current === mode) return;
    prevModeRef.current = mode;
    const el = workspaceRef.current;
    if (!el || typeof el.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const dx = mode === 'TERMINAL' ? 14 : -14;
    const anim = el.animate(
      [
        { opacity: 0, transform: `translateX(${dx}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
    );
    return () => anim.cancel();
  }, [mode]);

  // Zoom Level (100% default, min 50%, max 250%)
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  // Backend Data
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
  // Per-terminal highlight state (active ids / case overrides), keyed by terminal pane id
  const [paneHighlights, setPaneHighlights] = useState<Record<string, Set<string>>>({});
  const [paneCase, setPaneCase] = useState<Record<string, Set<string>>>({});
  const [editingHighlight, setEditingHighlight] = useState<WordHighlight | null>(null);

  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);
  const [packageModalType, setPackageModalType] = useState<'snippet' | 'highlight'>('snippet');

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  } | null>(null);
  const requestConfirm = (title: string, message: string, onConfirm: () => void | Promise<void>) =>
    setConfirmState({ title, message, onConfirm });

  // Fade out and remove the loader from index.html once data and theme are in place
  const hideBootLoader = () => {
    const el = document.getElementById('boot-loader');
    if (!el) return;
    // wait for the themed render to be painted before revealing the app
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        el.classList.add('hide');
        setTimeout(() => el.remove(), 300);
      })
    );
  };

  // Load Initial Data
  const loadInitialData = async () => {
    try {
      const [h, sn, pk, hl, hp, sh, th, savedSettings] = await Promise.all([
        api.getHosts().catch(() => []),
        api.getSnippets().catch(() => []),
        api.getPackages().catch(() => []),
        api.getHighlights().catch(() => []),
        api.getHighlightPackages().catch(() => []),
        api.getShells().catch(() => []),
        api.getThemes().catch(() => []),
        api.getSettings().catch(() => null),
      ]);
      const setts: Record<string, string> = savedSettings ?? {};

      // First launch of this version: show its notes once. Skipped when the settings could not be read, so
      // saving cannot overwrite them. Marked as seen right away: closing the app now must not bring it back.
      if (savedSettings && savedSettings.lastSeenVersion !== APP_VERSION && RELEASE_NOTES.length > 0) {
        setIsWhatsNewOpen(true);
        api.saveSettings({ ...savedSettings, lastSeenVersion: APP_VERSION }).catch(() => {});
      }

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
    } finally {
      hideBootLoader();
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

    // Remember the last opened host/shell so the toolbar dropdown (and the (+) tab button) default to it
    if (type === 'ssh' && hostId) setSelectedShellOrHost(`host:${hostId}`);
    else if (type === 'local') setSelectedShellOrHost(`shell:${shell}`);

    const newTab: TerminalTab = {
      id: tabId,
      title: tabTitle,
      activePaneId: paneId,
      root: {
        type: 'leaf',
        pane: {
          id: paneId,
          title: tabTitle,
          originalTitle: tabTitle,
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

  // (+) tab button: open whatever is currently selected in the toolbar dropdown
  const handleAddSelected = () => {
    const val = selectedShellOrHost;
    if (val.startsWith('host:')) {
      const host = hosts.find((h) => h.id === val.substring(5));
      if (host) return handleConnectHost(host);
    }
    const shellName = val.startsWith('shell:') ? val.substring(6) : 'PowerShell';
    handleNewTab('local', shellName, undefined, shellName);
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
      if (activePaneId) {
        TerminalSocket.sendTo(activePaneId, autoEnterSnippet ? code + '\r' : code);
        focusTerminal(activePaneId);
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
      if (activePaneId) {
        TerminalSocket.sendTo(activePaneId, code);
        focusTerminal(activePaneId);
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
    const target = hosts.find((h) => h.id === id);
    requestConfirm('Delete Host', `Delete host profile "${target?.name ?? 'this host'}"? This cannot be undone.`, async () => {
      await api.deleteHost(id);
      setHosts((prev) => prev.filter((h) => h.id !== id));
    });
  };

  // Snippet CRUD
  const handleSaveSnippet = async (snippet: Snippet) => {
    const saved = await api.saveSnippet(snippet);
    setSnippets((prev) => {
      const filtered = prev.filter((s) => s.id !== saved.id);
      return [...filtered, saved];
    });
  };

  /** Context menu "Make a Copy": same code and package, title "<title> (copy)". */
  const handleCopySnippet = async (s: Snippet) => {
    const title = copyName(
      s.title || s.name || 'Untitled Snippet',
      snippets.map((x) => x.title || x.name || '')
    );
    await handleSaveSnippet({ id: '', title, code: s.code || s.command || '', packageId: s.packageId });
  };

  const handleDeleteSnippet = async (id: string) => {
    const target = snippets.find((s) => s.id === id);
    requestConfirm('Delete Snippet', `Delete snippet "${target?.title || target?.name || 'this snippet'}"? This cannot be undone.`, async () => {
      await api.deleteSnippet(id);
      setSnippets((prev) => prev.filter((s) => s.id !== id));
    });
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

  // Rename (double-click on the package name): update right away, roll back if saving fails
  const handleRenameSnippetPackage = async (id: string, name: string) => {
    const target = packages.find((p) => p.id === id);
    if (!target) return;
    setPackages((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
    try {
      await api.savePackage({ ...target, name });
    } catch {
      setPackages((prev) => prev.map((p) => (p.id === id ? { ...p, name: target.name } : p)));
    }
  };

  const handleRenameHighlightPackage = async (id: string, name: string) => {
    const target = highlightPackages.find((p) => p.id === id);
    if (!target || isDefaultPackage(target)) return; // built-in package cannot be renamed
    setHighlightPackages((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
    try {
      await api.saveHighlightPackage({ ...target, name });
    } catch {
      setHighlightPackages((prev) => prev.map((p) => (p.id === id ? { ...p, name: target.name } : p)));
    }
  };

  // Custom package order (drag packages by their grip): update right away, save, roll back if saving fails
  const handleReorderSnippetPackages = async (draggedId: string, targetId: string, side: DropSide) => {
    const before = packages;
    const order = moveId(before.map((p) => p.id), draggedId, targetId, side);
    const byId = new Map(before.map((p) => [p.id, p]));
    setPackages(order.map((id) => byId.get(id)!).filter(Boolean));
    try {
      await api.reorderPackages(order);
    } catch {
      setPackages(before);
    }
  };

  const handleReorderHighlightPackages = async (draggedId: string, targetId: string, side: DropSide) => {
    const before = highlightPackages;
    const dragged = before.find((p) => p.id === draggedId);
    if (!dragged || isDefaultPackage(dragged)) return; // the built-in Default package stays first
    let order = moveId(before.map((p) => p.id), draggedId, targetId, side);
    // Keep Default pinned at the top whatever the drop position
    const defaults = before.filter((p) => isDefaultPackage(p)).map((p) => p.id);
    order = [...defaults, ...order.filter((id) => !defaults.includes(id))];
    const byId = new Map(before.map((p) => [p.id, p]));
    setHighlightPackages(order.map((id) => byId.get(id)!).filter(Boolean));
    try {
      await api.reorderHighlightPackages(order.filter((id) => !defaults.includes(id)));
    } catch {
      setHighlightPackages(before);
    }
  };

  // Package delete buttons are hold-to-confirm (HoldToConfirmButton): the hold is the confirmation, no modal
  const handleDeleteSnippetPackage = async (id: string) => {
    await api.deletePackage(id);
    setPackages((prev) => prev.filter((p) => p.id !== id));
    // Its snippets become standalone
    setSnippets((prev) => prev.map((s) => (s.packageId === id ? { ...s, packageId: undefined } : s)));
  };

  const handleDeleteHighlightPackage = async (id: string) => {
    const target = highlightPackages.find((p) => p.id === id);
    if (target && isDefaultPackage(target)) return; // built-in package cannot be deleted
    await api.deleteHighlightPackage(id);
    setHighlightPackages((prev) => prev.filter((p) => p.id !== id));
  };

  // Highlight CRUD
  const handleSaveHighlight = async (hl: WordHighlight) => {
    const saved = await api.saveHighlight(hl);
    setHighlights((prev) => {
      const filtered = prev.filter((h) => h.id !== saved.id);
      return [...filtered, saved];
    });
  };

  /**
   * Context menu "Make a Copy": same pattern / colour / options, name "<name> (copy)". Copies of the built-in
   * highlights become standalone (user highlights can't live in the Default package) and are editable.
   */
  const handleCopyHighlight = async (h: WordHighlight) => {
    const displayName = (x: WordHighlight) => (x.name && x.name.trim() !== '' ? x.name : x.word);
    const name = copyName(displayName(h), highlights.map(displayName));
    await handleSaveHighlight({
      ...h,
      id: '',
      name,
      packageId: isDefaultHighlight(h.id) ? '' : h.packageId,
    });
  };

  const handleToggleHighlights = (ids: string[], on: boolean) => {
    if (!activePaneId) return;
    setPaneHighlights((prev) => {
      const next = new Set(prev[activePaneId] ?? []);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return { ...prev, [activePaneId]: next };
    });
  };

  const handleToggleCaseInsensitive = async (hl: WordHighlight, insensitive: boolean) => {
    if (!activePaneId) return;
    setPaneCase((prev) => {
      const base = prev[activePaneId] ?? new Set(highlights.filter((h) => h.caseInsensitive).map((h) => h.id));
      const next = new Set(base);
      if (insensitive) next.add(hl.id);
      else next.delete(hl.id);
      return { ...prev, [activePaneId]: next };
    });
    if (!isDefaultHighlight(hl.id)) {
      try {
        const saved = await api.saveHighlight({ ...hl, caseInsensitive: insensitive });
        setHighlights((prev) => prev.map((h) => (h.id === saved.id ? saved : h)));
      } catch (e) {
        console.error('Failed to save highlight', e);
      }
    }
  };

  const handleDeleteHighlight = async (id: string) => {
    if (isDefaultHighlight(id)) return; // built-in highlights cannot be deleted
    const target = highlights.find((h) => h.id === id);
    requestConfirm('Delete Highlight', `Delete highlight rule "${target?.name || target?.word || 'this rule'}"? This cannot be undone.`, async () => {
      await api.deleteHighlight(id);
      setHighlights((prev) => prev.filter((h) => h.id !== id));
    });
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
        selectedShellOrHost={selectedShellOrHost}
        onSelectShellOrHost={setSelectedShellOrHost}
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
      <div ref={workspaceRef} style={{ flex: 1, display: 'flex', position: 'relative', overflow: 'hidden' }}>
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
                onAddSnippet={() => {
                  setEditingSnippet(null);
                  setIsSnippetModalOpen(true);
                }}
                onEditSnippet={(s) => {
                  setEditingSnippet(s);
                  setIsSnippetModalOpen(true);
                }}
                onDeleteSnippet={handleDeleteSnippet}
                onCopySnippet={handleCopySnippet}
                onAddPackage={() => {
                  setPackageModalType('snippet');
                  setIsPackageModalOpen(true);
                }}
                onDeletePackage={handleDeleteSnippetPackage}
                onRenamePackage={handleRenameSnippetPackage}
                onReorderPackages={handleReorderSnippetPackages}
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
                onCopyHighlight={handleCopyHighlight}
                onAddHighlightPackage={() => {
                  setPackageModalType('highlight');
                  setIsPackageModalOpen(true);
                }}
                onDeleteHighlightPackage={handleDeleteHighlightPackage}
                onRenameHighlightPackage={handleRenameHighlightPackage}
                onReorderHighlightPackages={handleReorderHighlightPackages}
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
              onEditHighlight={(hl) => {
                setEditingHighlight(hl);
                setIsHighlightModalOpen(true);
              }}
              onDeleteHighlight={handleDeleteHighlight}
              onCopySnippet={handleCopySnippet}
              onCopyHighlight={handleCopyHighlight}
              activePaneId={activePaneId}
              activeHighlightIds={paneHighlights[activePaneId]}
              caseInsensitiveIds={paneCase[activePaneId] ?? new Set(highlights.filter((h) => h.caseInsensitive).map((h) => h.id))}
              onToggleHighlights={handleToggleHighlights}
              onToggleCase={handleToggleCaseInsensitive}
            />

          </>
        )}
        {/* Terminal workspace stays mounted so sessions survive dashboard navigation */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: mode === 'TERMINAL' ? 'block' : 'none' }}>
          <TerminalWorkspace
            tabs={tabs}
            activeTabId={activeTabId}
            onSelectTab={setActiveTabId}
            onCloseTab={handleCloseTab}
            onNewTab={handleNewTab}
            onAddSelected={handleAddSelected}
            onUpdateTabs={setTabs}
            activePaneId={activePaneId}
            onSetActivePaneId={setActivePaneId}
            theme={currentTheme}
            highlights={highlights}
            zoomLevel={zoomLevel}
            paneHighlights={paneHighlights}
            paneCase={paneCase}
            isVisible={mode === 'TERMINAL'}
          />
        </div>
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

      <ConfirmModal
        isOpen={confirmState !== null}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          const action = confirmState?.onConfirm;
          setConfirmState(null);
          if (action) await action();
        }}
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
        onShowWhatsNew={() => setIsWhatsNewOpen(true)}
      />

      {/* After Settings: it opens on top of it */}
      <WhatsNewModal isOpen={isWhatsNewOpen} onClose={() => setIsWhatsNewOpen(false)} />
    </div>
  );
};

