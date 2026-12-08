import React, { useState, useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { HostProfile } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface HostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (host: HostProfile) => void;
  initialHost?: HostProfile | null;
}

const HostModalBase: React.FC<HostModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialHost,
}) => {
  const [name, setName] = useState('');
  const [ip, setIp] = useState('');
  const [port, setPort] = useState(22);
  const [username, setUsername] = useState('root');
  const [password, setPassword] = useState('');
  const [keyPath, setKeyPath] = useState('');
  const [tags, setTags] = useState('');

  useEffect(() => {
    if (initialHost) {
      setName(initialHost.name || '');
      setIp(initialHost.url || initialHost.ip || '');
      setPort((initialHost.port && initialHost.port > 0) ? initialHost.port : 22);
      setUsername(initialHost.username || 'root');
      setPassword(initialHost.password || '');
      setKeyPath(initialHost.keyPath || '');
      setTags(initialHost.tags ? initialHost.tags.join(', ') : '');
    } else {
      setName('');
      setIp('');
      setPort(22);
      setUsername('root');
      setPassword('');
      setKeyPath('');
      setTags('');
    }
  }, [initialHost, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ip.trim() || !username.trim()) return;

    const parsedTags = tags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    onSave({
      id: initialHost?.id || '',
      name: name.trim() || `${username}@${ip}`,
      url: ip.trim(),
      ip: ip.trim(),
      port: Number(port) || 22,
      username: username.trim(),
      password: password || undefined,
      keyPath: keyPath.trim() || undefined,
      tags: parsedTags,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <span>{initialHost ? 'Edit Host Profile' : 'New SSH Host Profile'}</span>
          </div>
          <button className="title-btn-close" onClick={onClose}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Profile Name</label>
              <input
                type="text"
                placeholder="e.g. Production Web Server"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <div className="form-group">
                <label>Host / IP Address *</label>
                <input
                  type="text"
                  required
                  placeholder="192.168.1.100 or domain.com"
                  value={ip}
                  onChange={(e) => setIp(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Port</label>
                <input
                  type="number"
                  value={port}
                  onChange={(e) => setPort(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Username *</label>
              <input
                type="text"
                required
                placeholder="root, ubuntu, admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Password Authentication</label>
              <input
                type="password"
                placeholder="Password (optional if using key)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Private Key Path</label>
              <input
                type="text"
                placeholder="C:\Users\username\.ssh\id_rsa or id_ed25519"
                value={keyPath}
                onChange={(e) => setKeyPath(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Tags (comma-separated)</label>
              <input
                type="text"
                placeholder="prod, aws, web, database"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="submit" className="button">
              <Codicon name="save" size={14} />
              <span>Save</span>
            </button>
            <button type="button" className="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


export const HostModal = withModalTransition(HostModalBase);
