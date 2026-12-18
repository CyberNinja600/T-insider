import React, { useState } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';

interface PackageModalProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

const PackageModalBase: React.FC<PackageModalProps> = ({
  isOpen,
  title,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Package name cannot be blank.');
      return;
    }
    onSave(name.trim());
    setName('');
    setError('');
    onClose();
  };

  return (
    <ModalOverlay>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ width: 380 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <span>{title}</span>
          </div>
          <button className="title-btn-close" onClick={onClose}>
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
                placeholder="e.g. Production, Docker, Utility"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
              />
              {error && <div className="field-error">{error}</div>}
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

export const PackageModal = withModalTransition(PackageModalBase);
