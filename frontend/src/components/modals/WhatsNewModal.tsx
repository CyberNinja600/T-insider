import React, { useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';
import { RELEASE_NOTES } from '../../data/releaseNotes';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const WhatsNewModalBase: React.FC<WhatsNewModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <ModalOverlay>
      <div className="modal-content whats-new" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span style={{ fontSize: 13, fontWeight: 'bold', color: 'var(--text-title)' }}>What's New</span>
          <button className="title-btn-close" aria-label="Close" onClick={onClose}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        {/* Focusable so a long list can be scrolled with the arrow keys */}
        <div className="modal-body whats-new-list" tabIndex={0}>
          {RELEASE_NOTES.map((release) => (
            <section key={release.version}>
              <h4>{release.version}</h4>
              <ul>
                {release.changes.map((change) => (
                  <li key={change}>{change}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="modal-footer">
          <button type="button" className="button" autoFocus onClick={onClose} style={{ minWidth: 70 }}>
            Got it
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
};

export const WhatsNewModal = withModalTransition(WhatsNewModalBase);
