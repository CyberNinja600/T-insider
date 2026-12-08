import React, { useState } from 'react';
import { TerminalTab } from '../terminal/TerminalWorkspace';
import { Codicon } from '../common/Codicon';

interface TerminalsViewProps {
  tabs: TerminalTab[];
  onOpenSession: (tabId: string) => void;
  onCloseSession: (tabId: string) => void;
}

export const TerminalsView: React.FC<TerminalsViewProps> = ({
  tabs,
  onOpenSession,
  onCloseSession,
}) => {
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflow: 'hidden' }}>
      {/* Title */}
      <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
        Active Sessions
      </div>

      {tabs.length === 0 ? (
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', padding: '20px 0' }}>
          No active terminals. Click a host to connect.
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10, display: 'flex', flexWrap: 'wrap', gap: 15, alignContent: 'flex-start' }}>
          {tabs.map((tab) => {
            const isSelected = selectedTabId === tab.id;
            return (
              <div
                key={tab.id}
                className={`session-cell ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedTabId(tab.id)}
                onDoubleClick={() => onOpenSession(tab.id)}
                style={{ position: 'relative', flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="snippet-badge" style={{ position: 'relative' }}>S</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="snippet-title">{tab.title}</div>
                    <div className="snippet-preview" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        title="Connected"
                        style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#22c55e', boxShadow: '0 0 6px #22c55e', flexShrink: 0 }}
                      />
                      Connected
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

