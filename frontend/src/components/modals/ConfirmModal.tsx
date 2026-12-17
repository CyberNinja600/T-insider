import React, { useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModalBase: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <ModalOverlay>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ width: 400 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <Codicon name="trash" size={14} color="#ff5555" />
            <span>{title}</span>
          </div>
          <button className="title-btn-close" onClick={onCancel}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <div className="modal-body" style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, height: 96, overflowY: 'auto', overflowWrap: 'anywhere', wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
          {message}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="button"
            autoFocus
            style={{ color: '#ff5555', borderColor: '#ff5555' }}
            onClick={onConfirm}
          >
            <Codicon name="trash" size={14} />
            <span>{confirmLabel}</span>
          </button>
          <button type="button" className="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
};

export const ConfirmModal = withModalTransition(ConfirmModalBase);
