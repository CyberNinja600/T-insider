import React, { useState } from 'react';
import { HostProfile, ShellInfo } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface ConnectionsViewProps {
  hosts: HostProfile[];
  shells: ShellInfo[];
  onConnectHost: (host: HostProfile) => void;
  onLaunchShell: (shellName: string) => void;
}

export const ConnectionsView: React.FC<ConnectionsViewProps> = ({
  hosts,
  shells,
  onConnectHost,
  onLaunchShell,
}) => {
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<{ type: 'shell' | 'host'; data: any } | null>(null);

  const q = search.toLowerCase().trim();

  const filteredShells = shells.filter((s) => !q || s.name.toLowerCase().includes(q));
  const filteredHosts = hosts.filter(
    (h) =>
      !q ||
      h.name.toLowerCase().includes(q) ||
      (h.username && h.username.toLowerCase().includes(q)) ||
      (h.url && h.url.toLowerCase().includes(q)) ||
      (h.ip && h.ip.toLowerCase().includes(q))
  );

  const handleConnectSelected = () => {
    if (!selectedItem) return;
    if (selectedItem.type === 'shell') {
      onLaunchShell(selectedItem.data.name);
    } else {
      onConnectHost(selectedItem.data);
    }
  };

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflowY: 'auto' }}>
      {/* Title */}
      <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
        Quick Connections
      </div>

      {/* Search Bar */}
      <input
        type="text"
        placeholder="🔍 Search hosts or local terminals..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Local Terminals Section */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Codicon name="terminal" size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>
              Local Terminals
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
            {filteredShells.map((s) => {
              const isSelected = selectedItem?.type === 'shell' && selectedItem.data.id === s.id;
              return (
                <div
                  key={s.id}
                  className={`host-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedItem({ type: 'shell', data: s })}
                  onDoubleClick={() => onLaunchShell(s.name)}
                >
                  <div className="host-badge">
                    <Codicon name="terminal" size={14} color="#ffffff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="host-name">{s.name}</div>
                    <div className="host-username">{s.path || 'Local System Shell'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Remote Connections Section */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Codicon name="remote" size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>
              Remote Connections
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
            {filteredHosts.map((h) => {
              const isSelected = selectedItem?.type === 'host' && selectedItem.data.id === h.id;
              const firstLetter = (h.name ? h.name[0] : '?').toUpperCase();
              const targetAddr = h.url || h.ip || 'localhost';
              return (
                <div
                  key={h.id}
                  className={`host-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedItem({ type: 'host', data: h })}
                  onDoubleClick={() => onConnectHost(h)}
                >
                  <div className="host-badge">{firstLetter}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="host-name">{h.name}</div>
                    <div className="host-username">
                      {h.username}@{targetAddr}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Button */}
      <div style={{ display: 'flex', gap: 10, paddingTop: 10 }}>
        <button
          className="button"
          onClick={handleConnectSelected}
          disabled={!selectedItem}
        >
          <Codicon name="connect" size={12} color="var(--accent-cyan)" />
          <span>Connect</span>
        </button>
      </div>
    </div>
  );
};

