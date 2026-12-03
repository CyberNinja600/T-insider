import React from 'react';
import { ConnectionsView } from './ConnectionsView';
import { HostsView } from './HostsView';
import { SnippetsView } from './SnippetsView';
import { TerminalsView } from './TerminalsView';
import { HighlightsView } from './HighlightsView';
import { DashboardTab } from '../layout/SlimNavRail';
import {
  HostProfile,
  Snippet,
  SnippetPackage,
  WordHighlight,
  HighlightPackage,
  ShellInfo,
} from '../../types/models';
import { TerminalTab } from '../terminal/TerminalWorkspace';

interface DashboardContainerProps {
  currentTab: DashboardTab;
  hosts: HostProfile[];
  snippets: Snippet[];
  packages: SnippetPackage[];
  highlights: WordHighlight[];
  highlightPackages: HighlightPackage[];
  shells: ShellInfo[];
  tabs: TerminalTab[];

  onConnectHost: (host: HostProfile) => void;
  onAddHost: () => void;
  onEditHost: (host: HostProfile) => void;
  onDeleteHost: (id: string) => void;

  onRunSnippet: (code: string) => void;
  onAddSnippet: () => void;
  onEditSnippet: (snippet: Snippet) => void;
  onDeleteSnippet: (id: string) => void;
  onAddPackage: () => void;
  onDeletePackage: (id: string) => void;

  onLaunchShell: (shellName: string) => void;

  onAddHighlight: () => void;
  onEditHighlight: (h: WordHighlight) => void;
  onDeleteHighlight: (id: string) => void;
  onAddHighlightPackage: () => void;
  onDeleteHighlightPackage: (id: string) => void;

  onOpenSession: (tabId: string) => void;
  onCloseSession: (tabId: string) => void;
}

export const DashboardContainer: React.FC<DashboardContainerProps> = ({
  currentTab,
  hosts,
  snippets,
  packages,
  highlights,
  highlightPackages,
  shells,
  tabs,
  onConnectHost,
  onAddHost,
  onEditHost,
  onDeleteHost,
  onRunSnippet,
  onAddSnippet,
  onEditSnippet,
  onDeleteSnippet,
  onAddPackage,
  onDeletePackage,
  onLaunchShell,
  onAddHighlight,
  onEditHighlight,
  onDeleteHighlight,
  onAddHighlightPackage,
  onDeleteHighlightPackage,
  onOpenSession,
  onCloseSession,
}) => {
  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: 'var(--bg-primary)', overflow: 'hidden' }}>
      {currentTab === 'connections' && (
        <ConnectionsView
          hosts={hosts}
          shells={shells}
          onConnectHost={onConnectHost}
          onLaunchShell={onLaunchShell}
        />
      )}
      {currentTab === 'hosts' && (
        <HostsView
          hosts={hosts}
          onConnectHost={onConnectHost}
          onAddHost={onAddHost}
          onEditHost={onEditHost}
          onDeleteHost={onDeleteHost}
        />
      )}
      {currentTab === 'snippets' && (
        <SnippetsView
          snippets={snippets}
          packages={packages}
          onRunSnippet={onRunSnippet}
          onAddSnippet={onAddSnippet}
          onEditSnippet={onEditSnippet}
          onDeleteSnippet={onDeleteSnippet}
          onAddPackage={onAddPackage}
          onDeletePackage={onDeletePackage}
        />
      )}
      {currentTab === 'terminals' && (
        <TerminalsView
          tabs={tabs}
          onOpenSession={onOpenSession}
          onCloseSession={onCloseSession}
        />
      )}
      {currentTab === 'highlights' && (
        <HighlightsView
          highlights={highlights}
          packages={highlightPackages}
          onAddHighlight={onAddHighlight}
          onEditHighlight={onEditHighlight}
          onDeleteHighlight={onDeleteHighlight}
          onAddPackage={onAddHighlightPackage}
          onDeletePackage={onDeleteHighlightPackage}
        />
      )}
    </div>
  );
};

