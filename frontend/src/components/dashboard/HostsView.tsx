import React, { useState } from 'react';
import { HostProfile } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface HostsViewProps {
  hosts: HostProfile[];
  onConnectHost: (host: HostProfile) => void;
  onAddHost: () => void;
  onEditHost: (host: HostProfile) => void;
  onDeleteHost: (id: string) => void;
}

export const HostsView: React.FC<HostsViewProps> = ({
  hosts,
  onConnectHost,
  onAddHost,
  onEditHost,
  onDeleteHost,
}) => {
  const [search, setSearch] = useState('');
  const [selectedHostId, setSelectedHostId] = useState<string | null>(null);

  const q = search.toLowerCase().trim();

  const filtered = hosts.filter((h) => {
    if (!q) return true;
    return (
      (h.name && h.name.toLowerCase().includes(q)) ||
      (h.ip && h.ip.toLowerCase().includes(q)) ||
      (h.url && h.url.toLowerCase().includes(q)) ||
      (h.username && h.username.toLowerCase().includes(q))
    );
  });

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflowY: 'auto' }}>
      {/* Title */}
      <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
        Hosts Management
      </div>

      {/* Search Bar */}
      <input
        type="text"
        placeholder="🔍 Search hosts by name, IP, or username..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />

      {/* Grid of Cards */}
      <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 15, alignContent: 'flex-start' }}>
        {filtered.map((h) => {
          const isSelected = selectedHostId === h.id;
          const firstLetter = (h.name ? h.name[0] : '?').toUpperCase();
          const targetAddr = h.url || h.ip || 'localhost';

          return (
            <div
              key={h.id}
              className={`host-card ${isSelected ? 'selected' : ''}`}
              onClick={() => setSelectedHostId(h.id)}
              onDoubleClick={() => onEditHost(h)}
              style={{ position: 'relative' }}
            >
              <div className="host-badge">{firstLetter}</div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="host-name">{h.name}</div>
                <div className="host-username">{h.username}@{targetAddr}</div>
              </div>

              {/* Action buttons on card */}
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  className="button"
                  style={{ padding: '3px 6px', height: 24 }}
                  title="Connect"
                  onClick={(e) => {
                    e.stopPropagation();
                    onConnectHost(h);
                  }}
                >
                  <Codicon name="play" size={11} color="var(--accent-cyan)" />
                </button>
                <button
                  className="button"
                  style={{ padding: '3px 6px', height: 24 }}
                  title="Edit"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditHost(h);
                  }}
                >
                  <Codicon name="edit" size={11} />
                </button>
                <button
                  className="button"
                  style={{ padding: '3px 6px', height: 24 }}
                  title="Delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteHost(h.id);
                  }}
                >
                  <Codicon name="trash" size={11} color="var(--accent-red)" />
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: 20 }}>
            No matching hosts found.
          </div>
        )}
      </div>

      {/* Bottom Action Buttons */}
      <div style={{ display: 'flex', gap: 10, paddingTop: 10 }}>
        <button className="button" onClick={onAddHost}>
          <Codicon name="add" size={12} />
          <span>Add</span>
        </button>
      </div>
    </div>
  );
};

