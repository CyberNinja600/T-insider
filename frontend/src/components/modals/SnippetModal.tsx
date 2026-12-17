import React, { useState, useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { Snippet, SnippetPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';
import { SearchableSelect } from '../common/SearchableSelect';

interface SnippetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (snippet: Snippet) => void;
  packages: SnippetPackage[];
  initialSnippet?: Snippet | null;
}

const SnippetModalBase: React.FC<SnippetModalProps> = ({
  isOpen,
  onClose,
  onSave,
  packages,
  initialSnippet,
}) => {
  const [name, setName] = useState('');
  const [command, setCommand] = useState('');
  const [packageId, setPackageId] = useState('');
  const [nameError, setNameError] = useState('');
  const [commandError, setCommandError] = useState('');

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
    setNameError('');
    setCommandError('');
  }, [initialSnippet, isOpen, packages]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const blankName = !name.trim();
    const blankCommand = !command.trim();
    setNameError(blankName ? 'Snippet name cannot be blank.' : '');
    setCommandError(blankCommand ? 'Command script cannot be blank.' : '');
    if (blankName || blankCommand) return;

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
    <ModalOverlay>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <span>{initialSnippet ? 'Edit Snippet' : 'New Command Snippet'}</span>
          </div>
          <button className="title-btn-close" onClick={onClose}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Snippet Name *</label>
              <input
                type="text"
                placeholder="e.g. Docker Status, Git Pull All"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError('');
                }}
              />
              {nameError && <div className="field-error">{nameError}</div>}
            </div>

            <div className="form-group">
              <label>Package / Group</label>
              <SearchableSelect
                className="theme-dropdown"
                items={[{ value: '', label: '(None)' }, ...packages.map((pkg) => ({ value: pkg.id, label: pkg.name }))]}
                value={packageId}
                onChange={setPackageId}
              />
            </div>

            <div className="form-group">
              <label>Command Script *</label>
              <textarea
                rows={4}
                style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}
                placeholder="docker ps -a || git status"
                value={command}
                onChange={(e) => {
                  setCommand(e.target.value);
                  setCommandError('');
                }}
              />
              {commandError && <div className="field-error">{commandError}</div>}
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


export const SnippetModal = withModalTransition(SnippetModalBase);
