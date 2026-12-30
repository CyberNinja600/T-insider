import React from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { TerminalTheme } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';
import { SearchableSelect } from '../common/SearchableSelect';
import { ThemePreview } from '../common/ThemePreview';
import { APP_VERSION } from '../../data/releaseNotes';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  themes: TerminalTheme[];
  currentTheme: TerminalTheme;
  onSelectTheme: (theme: TerminalTheme) => void;
  gradientsEnabled: boolean;
  onToggleGradients: (enabled: boolean) => void;
  autoEnterSnippet: boolean;
  onToggleAutoEnter: (enabled: boolean) => void;
  onShowWhatsNew: () => void;
}

const SettingsModalBase: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  themes,
  currentTheme,
  onSelectTheme,
  gradientsEnabled,
  onToggleGradients,
  autoEnterSnippet,
  onToggleAutoEnter,
  onShowWhatsNew,
}) => {
  if (!isOpen) return null;

  return (
    <ModalOverlay>
      {/* Wide / tall enough for the theme dropdown (with colour previews) to open inside the modal */}
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ width: 500, minHeight: 380, display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <span style={{ fontSize: 13, fontWeight: 'bold', color: 'var(--text-title)' }}>
            Settings
          </span>
          <button className="title-btn-close" onClick={onClose}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 25px', flex: 1 }}>
          {/* Group 1: Appearance */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 'bold', fontSize: 13, color: 'var(--text-title)' }}>
              Appearance
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', rowGap: 12, columnGap: 15, paddingLeft: 10, alignItems: 'center' }}>
              <label style={{ fontSize: 12, color: 'var(--text-title)' }}>Theme:</label>
              <SearchableSelect
                className="theme-dropdown"
                popupWidth="trigger"
                maxRows={5}
                items={themes.map((th) => ({ value: th.name, label: th.name, adornment: <ThemePreview theme={th} /> }))}
                value={currentTheme.name}
                onChange={(selectedName) => {
                  const found = themes.find((t) => t.name.toLowerCase() === selectedName.toLowerCase());
                  if (found) {
                    onSelectTheme(found);
                  }
                }}
              />

              <label style={{ fontSize: 12, color: 'var(--text-title)' }}>Theme Gradient:</label>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="settings-checkbox"
                  checked={gradientsEnabled}
                  onChange={(e) => onToggleGradients(e.target.checked)}
                  style={{ width: 16, height: 16, cursor: 'pointer' }}
                />
              </label>
            </div>
          </div>

          {/* Group 2: Utility */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 'bold', fontSize: 13, color: 'var(--text-title)' }}>
              Utility
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', rowGap: 12, columnGap: 15, paddingLeft: 10, alignItems: 'center' }}>
              <label style={{ fontSize: 12, color: 'var(--text-title)' }}>Auto-enter snippet:</label>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="settings-checkbox"
                  checked={autoEnterSnippet}
                  onChange={(e) => onToggleAutoEnter(e.target.checked)}
                  style={{ width: 16, height: 16, cursor: 'pointer' }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <span style={{ marginRight: 'auto', alignSelf: 'center', fontSize: 11, color: 'var(--text-secondary)' }}>{APP_VERSION}</span>
          <button type="button" className="button" onClick={onShowWhatsNew}>
            What's New
          </button>
          <button className="button" onClick={onClose} style={{ minWidth: 70 }}>
            Close
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
};



export const SettingsModal = withModalTransition(SettingsModalBase);
