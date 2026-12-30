import React, { useState, useEffect } from 'react';
import { withModalTransition } from '../common/withModalTransition';
import { WordHighlight, HighlightPackage } from '../../types/models';
import { isDefaultPackage } from '../../utils/defaults';
import { Codicon } from '../common/Codicon';
import { ModalOverlay } from '../common/ModalOverlay';
import { SearchableSelect } from '../common/SearchableSelect';
import { ColorPicker } from '../common/ColorPicker';
import { keyActivate } from '../../utils/keyboard';

interface HighlightModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (highlight: WordHighlight) => void;
  packages: HighlightPackage[];
  initialHighlight?: WordHighlight | null;
}

const PRESET_COLORS = [
  '#E64D4D', // Red / Error
  '#FFFF00', // Yellow / Warn
  '#00FF00', // Green / Success
  '#00ADB5', // Cyan / Accent
  '#61AFEF', // Blue / Debug
  '#C678DD', // Purple / Trace
  '#FFB366', // Orange
  '#E5C07B', // Gold
];

const HighlightModalBase: React.FC<HighlightModalProps> = ({
  isOpen,
  onClose,
  onSave,
  packages,
  initialHighlight,
}) => {
  const [name, setName] = useState('');
  const [word, setWord] = useState('');
  const [colorHex, setColorHex] = useState('#E64D4D');
  const [regex, setRegex] = useState(false);
  const [caseInsensitive, setCaseInsensitive] = useState(true);
  const [packageId, setPackageId] = useState('');
  const [wordError, setWordError] = useState('');
  // The built-in Default package only holds the built-in highlights; users can't assign to it
  const assignablePackages = packages.filter((p) => !isDefaultPackage(p));

  useEffect(() => {
    if (initialHighlight) {
      setName(initialHighlight.name || '');
      setWord(initialHighlight.word || '');
      setColorHex(initialHighlight.colorHex || '#E64D4D');
      setRegex(initialHighlight.regex || false);
      setCaseInsensitive(initialHighlight.caseInsensitive ?? true);
      setPackageId(assignablePackages.some((p) => p.id === initialHighlight.packageId) ? initialHighlight.packageId || '' : '');
    } else {
      setName('');
      setWord('');
      setColorHex('#E64D4D');
      setRegex(false);
      setCaseInsensitive(true);
      setPackageId(assignablePackages[0]?.id || '');
    }
    setWordError('');
  }, [initialHighlight, isOpen, packages]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim()) {
      setWordError('Match pattern cannot be blank.');
      return;
    }

    onSave({
      id: initialHighlight?.id || '',
      name: name.trim() || undefined,
      word: word.trim(),
      colorHex: colorHex.toUpperCase(),
      regex,
      caseInsensitive,
      packageId: packageId || undefined,
    });
    onClose();
  };

  return (
    <ModalOverlay>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 'bold' }}>
            <span>{initialHighlight ? 'Edit Highlight Rule' : 'New Highlight Rule'}</span>
          </div>
          <button className="title-btn-close" onClick={onClose}>
            <Codicon name="close" size={12} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Rule Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Error logs, IP addresses"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Match Pattern / Word *</label>
              <input
                type="text"
                style={{ fontFamily: 'var(--font-mono)' }}
                placeholder="e.g. ERROR or \d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}"
                value={word}
                onChange={(e) => {
                  setWord(e.target.value);
                  setWordError('');
                }}
              />
              {wordError && <div className="field-error">{wordError}</div>}
            </div>

            <div className="form-group">
              <label>Highlight Color</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ColorPicker value={colorHex} onChange={setColorHex} />
                <input
                  type="text"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  style={{ width: 100, fontFamily: 'var(--font-mono)' }}
                />
                <div style={{ display: 'flex', gap: 4 }}>
                  {PRESET_COLORS.map((c) => (
                    <span
                      key={c}
                      onClick={() => setColorHex(c)}
                      role="button"
                      aria-label={`Colour ${c}`}
                      aria-pressed={colorHex.toUpperCase() === c}
                      {...keyActivate(() => setColorHex(c))}
                      className={`color-picker-preset${colorHex.toUpperCase() === c ? ' selected' : ''}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 20, margin: '14px 0' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12 }}>
                <input type="checkbox" checked={regex} onChange={(e) => setRegex(e.target.checked)} />
                <span>Regular Expression (Regex)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={caseInsensitive}
                  onChange={(e) => setCaseInsensitive(e.target.checked)}
                />
                <span>Case-Insensitive</span>
              </label>
            </div>

            <div className="form-group">
              <label>Highlight Package</label>
              <SearchableSelect
                className="theme-dropdown"
                items={[{ value: '', label: '(None)' }, ...assignablePackages.map((pkg) => ({ value: pkg.id, label: pkg.name }))]}
                value={packageId}
                onChange={setPackageId}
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


export const HighlightModal = withModalTransition(HighlightModalBase);
