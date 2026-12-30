import React from 'react';
import { DropSide } from '../common/useSortableList';
import { ConnectionsView } from './ConnectionsView';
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

  onAddSnippet: () => void;
  onEditSnippet: (snippet: Snippet) => void;
  onDeleteSnippet: (id: string) => void;
  onCopySnippet: (snippet: Snippet) => void;
  onAddPackage: () => void;
  onDeletePackage: (id: string) => void;
  onRenamePackage: (id: string, name: string) => void;
  onReorderPackages: (draggedId: string, targetId: string, side: DropSide) => void;

  onLaunchShell: (shellName: string) => void;

  onAddHighlight: () => void;
  onEditHighlight: (h: WordHighlight) => void;
  onDeleteHighlight: (id: string) => void;
  onCopyHighlight: (h: WordHighlight) => void;
  onAddHighlightPackage: () => void;
  onDeleteHighlightPackage: (id: string) => void;
  onRenameHighlightPackage: (id: string, name: string) => void;
  onReorderHighlightPackages: (draggedId: string, targetId: string, side: DropSide) => void;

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
  onAddSnippet,
  onEditSnippet,
  onDeleteSnippet,
  onCopySnippet,
  onAddPackage,
  onDeletePackage,
  onRenamePackage,
  onReorderPackages,
  onLaunchShell,
  onAddHighlight,
  onEditHighlight,
  onDeleteHighlight,
  onCopyHighlight,
  onAddHighlightPackage,
  onDeleteHighlightPackage,
  onRenameHighlightPackage,
  onReorderHighlightPackages,
  onOpenSession,
  onCloseSession,
}) => {
  return (
    <div
      data-dashboard-content
      tabIndex={-1}
      style={{ width: '100%', height: '100%', backgroundColor: 'var(--bg-primary)', overflow: 'hidden' }}
    >
      {currentTab === 'connections' && (
        <ConnectionsView
          hosts={hosts}
          shells={shells}
          onConnectHost={onConnectHost}
          onLaunchShell={onLaunchShell}
          onAddHost={onAddHost}
          onEditHost={onEditHost}
          onDeleteHost={onDeleteHost}
        />
      )}
      {currentTab === 'snippets' && (
        <SnippetsView
          snippets={snippets}
          packages={packages}
          onAddSnippet={onAddSnippet}
          onEditSnippet={onEditSnippet}
          onDeleteSnippet={onDeleteSnippet}
          onCopySnippet={onCopySnippet}
          onAddPackage={onAddPackage}
          onDeletePackage={onDeletePackage}
          onRenamePackage={onRenamePackage}
          onReorderPackages={onReorderPackages}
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
          onCopyHighlight={onCopyHighlight}
          onAddPackage={onAddHighlightPackage}
          onDeletePackage={onDeleteHighlightPackage}
          onRenamePackage={onRenameHighlightPackage}
          onReorderPackages={onReorderHighlightPackages}
        />
      )}
    </div>
  );
};

