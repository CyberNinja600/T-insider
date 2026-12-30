import React, { useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';
import { RELEASE_NOTES } from '../../data/releaseNotes';
import { APP_VERSION } from '../../utils/appVersion';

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
        <div className="whats-new-hero">
          <div className="whats-new-emblem" aria-hidden="true">
            <Codicon name="sparkle" size={26} />
          </div>
          <div>
            <h2>What's New</h2>
            <span className="whats-new-version">{APP_VERSION}</span>
          </div>
          <button className="title-btn-close" aria-label="Close" onClick={onClose}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        {/* Focusable so a long list can be scrolled with the arrow keys */}
        <div className="modal-body whats-new-list" tabIndex={0}>
          {RELEASE_NOTES.map((note, index) => (
            <article key={note.title} className="whats-new-item" style={{ '--i': index } as React.CSSProperties}>
              <div className="whats-new-icon" aria-hidden="true">
                <Codicon name={note.icon} size={18} />
              </div>
              <div>
                <h3>{note.title}</h3>
                <p>{note.description}</p>
                {note.keys && (
                  <div className="whats-new-keys">
                    {note.keys.map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="modal-footer">
          <button type="button" className="button whats-new-cta" autoFocus onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
};

export const WhatsNewModal = withModalTransition(WhatsNewModalBase);
