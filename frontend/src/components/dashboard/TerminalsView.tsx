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
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflowY: 'auto' }}>
      {/* Title */}
      <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
        Active Sessions
      </div>

      {tabs.length === 0 ? (
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', padding: '20px 0' }}>
          No active terminals. Click a host to connect.
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 15, alignContent: 'flex-start' }}>
          {tabs.map((tab) => {
            const isSelected = selectedTabId === tab.id;
            return (
              <div
                key={tab.id}
                className={`session-cell ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedTabId(tab.id)}
                onDoubleClick={() => onOpenSession(tab.id)}
                style={{ position: 'relative' }}
              >
                <div className="host-badge">S</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="host-name">{tab.title}</div>
                  <div className="host-username" style={{ color: 'var(--accent-cyan)' }}>
                    ● Running
                  </div>
                </div>
                <button
                  className="button"
                  style={{ padding: '3px 6px', height: 24 }}
                  title="Close Session"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseSession(tab.id);
                  }}
                >
                  <Codicon name="trash" size={11} color="var(--accent-red)" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

