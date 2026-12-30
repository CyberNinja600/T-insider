import React, { useState } from 'react';
import { WordHighlight, HighlightPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { HoldToConfirmButton } from '../common/HoldToConfirmButton';
import { EditableName } from '../common/EditableName';
import { useSortableList, DropSide } from '../common/useSortableList';
import { isDefaultHighlight, isDefaultPackage } from '../../utils/defaults';
import { useContextMenu } from '../common/ContextMenu';
import { keyActivate } from '../../utils/keyboard';

interface HighlightsViewProps {
  highlights: WordHighlight[];
  packages: HighlightPackage[];
  onAddHighlight: () => void;
  onEditHighlight: (h: WordHighlight) => void;
  onDeleteHighlight: (id: string) => void;
  onCopyHighlight: (h: WordHighlight) => void;
  onAddPackage: () => void;
  onDeletePackage: (id: string) => void;
  onRenamePackage: (id: string, name: string) => void;
  onReorderPackages: (draggedId: string, targetId: string, side: DropSide) => void;
}

export const HighlightsView: React.FC<HighlightsViewProps> = ({
  highlights,
  packages,
  onAddHighlight,
  onEditHighlight,
  onDeleteHighlight,
  onCopyHighlight,
  onAddPackage,
  onDeletePackage,
  onRenamePackage,
  onReorderPackages,
}) => {
  const [search, setSearch] = useState('');
  const [selectedHighlightId, setSelectedHighlightId] = useState<string | null>(null);
  const ctx = useContextMenu();
  // Drag packages by their grip to set a custom order (saved with the user data); Default stays first
  const sortable = useSortableList(onReorderPackages);

  const q = search.toLowerCase().trim();

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflow: 'hidden' }}>
      {/* Title */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
          Word Highlights Management
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="button button-outlined" onClick={onAddHighlight}>
            <Codicon name="add" size={12} />
            <span>Add Highlight</span>
          </button>
          <button className="button button-outlined" onClick={onAddPackage}>
            <Codicon name="add" size={12} />
            <span>Add Package</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <input
        type="text"
        placeholder="Search highlights by word or packages by name..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* 1. Grouped Packages */}
        {packages.map((pkg) => {
          const pkgMatches = pkg.name && pkg.name.toLowerCase().includes(q);
          const pkgHighlights = highlights.filter((h) => {
            if (h.packageId !== pkg.id) return false;
            if (!q) return true;
            return (
              h.word.toLowerCase().includes(q) ||
              (h.name && h.name.toLowerCase().includes(q)) ||
              pkgMatches
            );
          });

          if (q && !pkgMatches && pkgHighlights.length === 0) return null;

          return (
            <div key={pkg.id} className="dashboard-package-section sortable-item" {...sortable.itemProps(pkg.id, isDefaultPackage(pkg))}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span {...sortable.handleProps(pkg.id, isDefaultPackage(pkg))}>
                  <Codicon name="gripper" size={14} color="inherit" />
                </span>
                <Codicon name="folder" size={16} color="var(--accent-cyan)" />
                <EditableName
                  value={pkg.name}
                  disabled={isDefaultPackage(pkg)}
                  onRename={(name) => onRenamePackage(pkg.id, name)}
                  style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                />
                {!isDefaultPackage(pkg) && (
                  <HoldToConfirmButton
                    style={{ padding: '2px 8px', height: 20, fontSize: 10, marginLeft: 8, flexShrink: 0 }}
                    title="Delete Package"
                    onConfirm={() => onDeletePackage(pkg.id)}
                  >
                    <Codicon name="trash" size={10} color="inherit" className="hold-confirm-icon" />
                    <span>Delete</span>
                  </HoldToConfirmButton>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
                {pkgHighlights.map((h) => {
                  const isSelected = selectedHighlightId === h.id;
                  const displayName = h.name && h.name.trim() !== '' ? h.name : h.word;
                  return (
                    <div
                      key={h.id}
                      className={`highlight-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedHighlightId(h.id)}
                      {...keyActivate(
                        () => !isDefaultHighlight(h.id) && onEditHighlight(h),
                        () => setSelectedHighlightId(h.id)
                      )}
                      onDoubleClick={() => !isDefaultHighlight(h.id) && onEditHighlight(h)}
                      onContextMenu={(e) => {
                setSelectedHighlightId(h.id);
                ctx.open(
                  e,
                  [
                    { label: 'Edit', icon: 'edit', disabled: isDefaultHighlight(h.id), onClick: () => onEditHighlight(h) },
                    { label: 'Make a Copy', icon: 'copy', onClick: () => onCopyHighlight(h) },
                    { label: 'Delete', icon: 'trash', disabled: isDefaultHighlight(h.id), onClick: () => onDeleteHighlight(h.id) },
                  ],
                  () => setSelectedHighlightId(null)
                );
              }}
                      style={{ position: 'relative' }}
                    >
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          minWidth: 20,
                          minHeight: 20,
                          borderRadius: 10,
                          backgroundColor: h.colorHex,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="host-name">{displayName}</div>
                        {h.name && h.name.trim() !== '' && (
                          <div style={{ fontSize: 10, fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                            {h.word}
                          </div>
                        )}
                        <div className="host-username">{h.colorHex}</div>
                      </div>
                    </div>
                  );
                })}

                {pkgHighlights.length === 0 && (
                  <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-primary)' }}>
                    No highlights in this package
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* 2. Standalone Highlights */}
        {(() => {
          const standalone = highlights.filter((h) => {
            if (h.packageId && h.packageId.trim() !== '') return false;
            if (!q) return true;
            return h.word.toLowerCase().includes(q) || (h.name && h.name.toLowerCase().includes(q));
          });

          if (standalone.length === 0 && q) return null;

          return (
            <div className="dashboard-package-section">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Codicon name="file" size={16} color="var(--text-secondary)" />
                <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>
                  Standalone Highlights (No Package)
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
                {standalone.map((h) => {
                  const isSelected = selectedHighlightId === h.id;
                  const displayName = h.name && h.name.trim() !== '' ? h.name : h.word;
                  return (
                    <div
                      key={h.id}
                      className={`highlight-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedHighlightId(h.id)}
                      {...keyActivate(
                        () => !isDefaultHighlight(h.id) && onEditHighlight(h),
                        () => setSelectedHighlightId(h.id)
                      )}
                      onDoubleClick={() => !isDefaultHighlight(h.id) && onEditHighlight(h)}
                      onContextMenu={(e) => {
                setSelectedHighlightId(h.id);
                ctx.open(
                  e,
                  [
                    { label: 'Edit', icon: 'edit', disabled: isDefaultHighlight(h.id), onClick: () => onEditHighlight(h) },
                    { label: 'Make a Copy', icon: 'copy', onClick: () => onCopyHighlight(h) },
                    { label: 'Delete', icon: 'trash', disabled: isDefaultHighlight(h.id), onClick: () => onDeleteHighlight(h.id) },
                  ],
                  () => setSelectedHighlightId(null)
                );
              }}
                      style={{ position: 'relative' }}
                    >
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          minWidth: 20,
                          minHeight: 20,
                          borderRadius: 10,
                          backgroundColor: h.colorHex,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="host-name">{displayName}</div>
                        {h.name && h.name.trim() !== '' && (
                          <div style={{ fontSize: 10, fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                            {h.word}
                          </div>
                        )}
                        <div className="host-username">{h.colorHex}</div>
                      </div>
                    </div>
                  );
                })}

                {standalone.length === 0 && (
                  <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-primary)' }}>
                    No standalone highlights
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {ctx.menu}
    </div>
  );
};

