import React, { useState } from 'react';
import { HostProfile, ShellInfo } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { useContextMenu } from '../common/ContextMenu';
import { keyActivate } from '../../utils/keyboard';

interface ConnectionsViewProps {
  hosts: HostProfile[];
  shells: ShellInfo[];
  onConnectHost: (host: HostProfile) => void;
  onLaunchShell: (shellName: string) => void;
  onAddHost: () => void;
  onEditHost: (host: HostProfile) => void;
  onDeleteHost: (id: string) => void;
}

export const ConnectionsView: React.FC<ConnectionsViewProps> = ({
  hosts,
  shells,
  onConnectHost,
  onLaunchShell,
  onAddHost,
  onEditHost,
  onDeleteHost,
}) => {
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<{ type: 'shell' | 'host'; id: string } | null>(null);
  const ctx = useContextMenu();

  const q = search.toLowerCase().trim();

  const filteredShells = shells.filter((s) => !q || s.name.toLowerCase().includes(q));
  const filteredHosts = hosts.filter(
    (h) =>
      !q ||
      (h.name && h.name.toLowerCase().includes(q)) ||
      (h.username && h.username.toLowerCase().includes(q)) ||
      (h.url && h.url.toLowerCase().includes(q)) ||
      (h.ip && h.ip.toLowerCase().includes(q))
  );

  const connectButton = (onClick: () => void) => (
    <button
      className="button"
      style={{ padding: '3px 6px', fontSize: 11, justifyContent: 'center' }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <Codicon name="connect" size={11} color="var(--accent-cyan)" />
      <span>Connect</span>
    </button>
  );

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflow: 'hidden' }}>
      {/* Title + Add */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
          Access Points Management
        </div>
        <button className="button button-outlined" onClick={onAddHost}>
          <Codicon name="add" size={12} />
          <span>Add</span>
        </button>
      </div>

      {/* Search Bar */}
      <input
        type="text"
        placeholder="Search local terminals or hosts by name, IP, or username..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Local Terminals Section */}
        <div className="dashboard-package-section">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Codicon name="terminal" size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>Local Terminals</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
            {filteredShells.map((s) => {
              const isSelected = selectedItem?.type === 'shell' && selectedItem.id === s.id;
              return (
                <div
                  key={s.id}
                  className={`snippet-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedItem({ type: 'shell', id: s.id })}
                  {...keyActivate(() => onLaunchShell(s.name), () => setSelectedItem({ type: 'shell', id: s.id }))}
                  onDoubleClick={() => onLaunchShell(s.name)}
                  onContextMenu={(e) => {
                    setSelectedItem({ type: 'shell', id: s.id });
                    // Local shells can't be edited or deleted: same menu as hosts, but disabled
                    ctx.open(
                      e,
                      [
                        { label: 'Edit', icon: 'edit', disabled: true, onClick: () => {} },
                        { label: 'Delete', icon: 'trash', disabled: true, onClick: () => {} },
                      ],
                      () => setSelectedItem(null)
                    );
                  }}
                  style={{ position: 'relative', flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="snippet-badge">
                      <Codicon name="terminal" size={14} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="snippet-title">{s.name}</div>
                      <div className="snippet-preview">{s.path || 'Local System Shell'}</div>
                    </div>
                  </div>
                  {connectButton(() => onLaunchShell(s.name))}
                </div>
              );
            })}

            {filteredShells.length === 0 && (
              <div style={{ color: 'var(--text-primary)', fontStyle: 'italic', padding: 20 }}>
                No matching local terminals found.
              </div>
            )}
          </div>
        </div>

        {/* Remote Connections Section */}
        <div className="dashboard-package-section">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Codicon name="remote" size={15} color="var(--accent-cyan)" />
            <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>Remote Connections</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
            {filteredHosts.map((h) => {
              const isSelected = selectedItem?.type === 'host' && selectedItem.id === h.id;
              const firstLetter = (h.name ? h.name[0] : '?').toUpperCase();
              const targetAddr = h.url || h.ip || 'localhost';
              return (
                <div
                  key={h.id}
                  className={`snippet-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedItem({ type: 'host', id: h.id })}
                  {...keyActivate(() => onEditHost(h), () => setSelectedItem({ type: 'host', id: h.id }))}
                  onDoubleClick={() => onEditHost(h)}
                  onContextMenu={(e) => {
                    setSelectedItem({ type: 'host', id: h.id });
                    ctx.open(
                      e,
                      [
                        { label: 'Edit', icon: 'edit', onClick: () => onEditHost(h) },
                        { label: 'Delete', icon: 'trash', onClick: () => onDeleteHost(h.id) },
                      ],
                      () => setSelectedItem(null)
                    );
                  }}
                  style={{ position: 'relative', flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="snippet-badge">{firstLetter}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="snippet-title">{h.name}</div>
                      <div className="snippet-preview">
                        {h.username}@{targetAddr}
                      </div>
                    </div>
                  </div>
                  {connectButton(() => onConnectHost(h))}
                </div>
              );
            })}

            {filteredHosts.length === 0 && (
              <div style={{ color: 'var(--text-primary)', fontStyle: 'italic', padding: 20 }}>
                {hosts.length === 0 ? 'No hosts yet. Click Add to create one.' : 'No matching hosts found.'}
              </div>
            )}
          </div>
        </div>
      </div>
      {ctx.menu}
    </div>
  );
};
