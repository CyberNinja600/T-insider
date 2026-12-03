import React, { useState, useEffect } from 'react';
import { Snippet, SnippetPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface SnippetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (snippet: Snippet) => void;
  packages: SnippetPackage[];
  initialSnippet?: Snippet | null;
}

export const SnippetModal: React.FC<SnippetModalProps> = ({
  isOpen,
  onClose,
  onSave,
  packages,
  initialSnippet,
}) => {
  const [name, setName] = useState('');
  const [command, setCommand] = useState('');
  const [packageId, setPackageId] = useState('');

  useEffect(() => {
    if (initialSnippet) {
      setName(initialSnippet.title || initialSnippet.name || '');
      setCommand(initialSnippet.code || initialSnippet.command || '');
      setPackageId(initialSnippet.packageId || '');
    } else {
      setName('');
      setCommand('');
      setPackageId(packages[0]?.id || '');
    }
  }, [initialSnippet, isOpen, packages]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !command.trim()) return;

    onSave({
      id: initialSnippet?.id || '',
      title: name.trim(),
      code: command.trim(),
      name: name.trim(),
      command: command.trim(),
      packageId: packageId || undefined,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <Codicon name="file" size={15} color="var(--accent-cyan)" />
            <span>{initialSnippet ? 'Edit Snippet' : 'New Command Snippet'}</span>
          </div>
          <button className="title-btn-close" onClick={onClose} style={{ width: 28, height: 28 }}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Snippet Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Docker Status, Git Pull All"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Package / Group</label>
              <select value={packageId} onChange={(e) => setPackageId(e.target.value)}>
                <option value="">General (Default)</option>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Command Script *</label>
              <textarea
                required
                rows={4}
                style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}
                placeholder="docker ps -a || git status"
                value={command}
                onChange={(e) => setCommand(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button btn-primary">
              Save Snippet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

