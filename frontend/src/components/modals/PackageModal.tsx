import React, { useState } from 'react';
import { Codicon } from '../common/Codicon';

interface PackageModalProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

export const PackageModal: React.FC<PackageModalProps> = ({
  isOpen,
  title,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(name.trim());
    setName('');
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ width: 380 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <Codicon name="folder" size={14} color="var(--accent-cyan)" />
            <span>{title}</span>
          </div>
          <button className="title-btn-close" onClick={onClose} style={{ width: 28, height: 28 }}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Package Name *</label>
              <input
                type="text"
                autoFocus
                required
                placeholder="e.g. Production, Docker, Utility"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
