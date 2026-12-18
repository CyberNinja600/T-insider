import React, { useState, useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { HostProfile } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';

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
  // The saved password is never loaded into the form; leaving the field empty keeps it
  const [hasSavedPassword, setHasSavedPassword] = useState(false);
  const [passwordRemoved, setPasswordRemoved] = useState(false);
  const [errors, setErrors] = useState<{ ip?: string; port?: string; username?: string }>({});
  const clearError = (field: 'ip' | 'port' | 'username') => setErrors((prev) => ({ ...prev, [field]: undefined }));

  useEffect(() => {
    if (initialHost) {
      setName(initialHost.name || '');
      setIp(initialHost.url || initialHost.ip || '');
      setPort((initialHost.port && initialHost.port > 0) ? initialHost.port : 22);
      setUsername(initialHost.username || 'root');
      setPassword('');
      setHasSavedPassword(!!initialHost.hasPassword);
      setKeyPath(initialHost.keyPath || '');
    } else {
      setName('');
      setIp('');
      setPort(22);
      setUsername('root');
      setPassword('');
      setKeyPath('');
      setHasSavedPassword(false);
    }
    setPasswordRemoved(false);
    setErrors({});
  }, [initialHost, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const portNumber = Number(port);
    const next = {
      ip: ip.trim() ? undefined : 'Host / IP address cannot be blank.',
      port:
        Number.isInteger(portNumber) && portNumber >= 1 && portNumber <= 65535
          ? undefined
          : 'Port must be a number between 1 and 65535.',
      username: username.trim() ? undefined : 'Username cannot be blank.',
    };
    setErrors(next);
    if (next.ip || next.port || next.username) return;

    onSave({
      id: initialHost?.id || '',
      name: name.trim() || `${username.trim()}@${ip.trim()}`,
      url: ip.trim(),
      ip: ip.trim(),
      port: portNumber,
      username: username.trim(),
      password: password || undefined,
      clearPassword: passwordRemoved && !password ? true : undefined,
      keyPath: keyPath.trim() || undefined,
    });
    onClose();
  };

  return (
    <ModalOverlay>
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
                  placeholder="192.168.1.100 or domain.com"
                  value={ip}
                  onChange={(e) => {
                    setIp(e.target.value);
                    clearError('ip');
                  }}
                />
                {errors.ip && <div className="field-error">{errors.ip}</div>}
              </div>
              <div className="form-group">
                <label>Port</label>
                <input
                  type="number"
                  value={port}
                  onChange={(e) => {
                    setPort(Number(e.target.value));
                    clearError('port');
                  }}
                />
                {errors.port && <div className="field-error">{errors.port}</div>}
              </div>
            </div>

            <div className="form-group">
              <label>Username *</label>
              <input
                type="text"
                placeholder="root, ubuntu, admin"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearError('username');
                }}
              />
              {errors.username && <div className="field-error">{errors.username}</div>}
            </div>

            <div className="form-group">
              <label>Password Authentication</label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  hasSavedPassword && !passwordRemoved
                    ? 'Password saved - type to replace it'
                    : 'Password (optional if using key)'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {hasSavedPassword && !passwordRemoved && (
                <button
                  type="button"
                  className="button"
                  style={{ marginTop: 6, padding: '2px 8px', fontSize: 11 }}
                  onClick={() => setPasswordRemoved(true)}
                >
                  Remove saved password
                </button>
              )}
              {passwordRemoved && (
                <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-secondary)' }}>
                  The saved password will be removed when you save.
                </div>
              )}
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
    </ModalOverlay>
  );
};


export const HostModal = withModalTransition(HostModalBase);
