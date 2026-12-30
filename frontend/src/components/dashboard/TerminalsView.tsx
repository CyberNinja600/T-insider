import React, { useState } from 'react';
import { TerminalTab, collectPanes } from '../terminal/TerminalWorkspace';
import { combineStatuses, SessionStatus, useSessionStatusVersion } from '../../utils/sessionStatus';
import { Codicon } from '../common/Codicon';
import { keyActivate } from '../../utils/keyboard';

interface TerminalsViewProps {
  tabs: TerminalTab[];
  onOpenSession: (tabId: string) => void;
  onCloseSession: (tabId: string) => void;
}

const STATUS_LOOK: Record<SessionStatus, { label: string; color: string }> = {
  connected: { label: 'Connected', color: '#22c55e' },
  connecting: { label: 'Connecting...', color: '#f59e0b' },
  failed: { label: 'Connection failed', color: 'var(--accent-red)' },
  disconnected: { label: 'Disconnected', color: 'var(--text-muted)' },
};

export const TerminalsView: React.FC<TerminalsViewProps> = ({
  tabs,
  onOpenSession,
  onCloseSession,
}) => {
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  useSessionStatusVersion(); // re-render when a session connects, fails or ends

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflow: 'hidden' }}>
      {/* Title */}
      <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
        Sessions
      </div>

      {tabs.length === 0 ? (
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', padding: '20px 0' }}>
          No sessions yet. Connect to a host or open a local terminal to start one.
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10, display: 'flex', flexWrap: 'wrap', gap: 15, alignContent: 'flex-start' }}>
          {tabs.map((tab) => {
            const isSelected = selectedTabId === tab.id;
            const status = combineStatuses(collectPanes(tab.root).filter((p) => p.type !== 'empty').map((p) => p.id));
            const look = STATUS_LOOK[status];
            return (
              <div
                key={tab.id}
                className={`session-cell ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedTabId(tab.id)}
                {...keyActivate(() => onOpenSession(tab.id), () => setSelectedTabId(tab.id))}
                onDoubleClick={() => onOpenSession(tab.id)}
                style={{ position: 'relative', flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="snippet-badge" style={{ position: 'relative' }}>S</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="snippet-title">{tab.title}</div>
                    {/* overflow visible: the dot's glow would be clipped by the preview's ellipsis box */}
                    <div className="snippet-preview" style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'visible' }}>
                      <span
                        title={look.label}
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: look.color,
                          boxShadow: status === 'disconnected' ? undefined : `0 0 6px ${look.color}`,
                          flexShrink: 0,
                        }}
                      />
                      {look.label}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="button"
                    style={{ flex: 1, padding: '3px 6px', fontSize: 11, justifyContent: 'center' }}
                    onClick={(e) => { e.stopPropagation(); onOpenSession(tab.id); }}
                  >
                    <Codicon name="terminal" size={11} color="var(--accent-cyan)" />
                    <span>Open</span>
                  </button>
                  <button
                    className="button"
                    style={{ flex: 1, padding: '3px 6px', fontSize: 11, justifyContent: 'center' }}
                    onClick={(e) => { e.stopPropagation(); onCloseSession(tab.id); }}
                  >
                    <Codicon name="close" size={11} color="var(--accent-red)" />
                    <span>Disconnect</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

