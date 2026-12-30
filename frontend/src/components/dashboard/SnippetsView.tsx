import React, { useState } from 'react';
import { Snippet, SnippetPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { HoldToConfirmButton } from '../common/HoldToConfirmButton';
import { EditableName } from '../common/EditableName';
import { useSortableList, DropSide } from '../common/useSortableList';
import { useContextMenu } from '../common/ContextMenu';
import { keyActivate } from '../../utils/keyboard';

interface SnippetsViewProps {
  snippets: Snippet[];
  packages: SnippetPackage[];
  onAddSnippet: () => void;
  onEditSnippet: (snippet: Snippet) => void;
  onDeleteSnippet: (id: string) => void;
  onCopySnippet: (snippet: Snippet) => void;
  onAddPackage: () => void;
  onDeletePackage: (id: string) => void;
  onRenamePackage: (id: string, name: string) => void;
  onReorderPackages: (draggedId: string, targetId: string, side: DropSide) => void;
}

export const SnippetsView: React.FC<SnippetsViewProps> = ({
  snippets,
  packages,
  onAddSnippet,
  onEditSnippet,
  onDeleteSnippet,
  onCopySnippet,
  onAddPackage,
  onDeletePackage,
  onRenamePackage,
  onReorderPackages,
}) => {
  const [search, setSearch] = useState('');
  const [selectedSnippetId, setSelectedSnippetId] = useState<string | null>(null);
  const ctx = useContextMenu();
  // Drag packages by their grip to set a custom order (saved with the user data)
  const sortable = useSortableList(onReorderPackages);

  const q = search.toLowerCase().trim();

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflow: 'hidden' }}>
      {/* Title */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
          Code Snippets
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="button button-outlined" onClick={onAddSnippet}>
            <Codicon name="add" size={12} />
            <span>Add Snippet</span>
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
        placeholder="Search snippets by title/code or packages by name..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />

      {/* Content Area */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* 1. Grouped Packages */}
        {packages.map((pkg) => {
          const pkgMatches = pkg.name && pkg.name.toLowerCase().includes(q);
          const pkgSnippets = snippets.filter((s) => {
            if (s.packageId !== pkg.id) return false;
            if (!q) return true;
            const title = (s.title || s.name || '').toLowerCase();
            const code = (s.code || s.command || '').toLowerCase();
            return title.includes(q) || code.includes(q) || pkgMatches;
          });

          if (q && !pkgMatches && pkgSnippets.length === 0) return null;

          return (
            <div key={pkg.id} className="dashboard-package-section sortable-item" {...sortable.itemProps(pkg.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span {...sortable.handleProps(pkg.id)}>
                  <Codicon name="gripper" size={14} color="inherit" />
                </span>
                <Codicon name="folder" size={16} color="var(--accent-cyan)" />
                <EditableName
                  value={pkg.name}
                  onRename={(name) => onRenamePackage(pkg.id, name)}
                  style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                />
                <HoldToConfirmButton
                  style={{ padding: '2px 8px', height: 20, fontSize: 10, marginLeft: 8, flexShrink: 0 }}
                  title="Delete Package"
                  onConfirm={() => onDeletePackage(pkg.id)}
                >
                  <Codicon name="trash" size={10} color="inherit" className="hold-confirm-icon" />
                  <span>Delete</span>
                </HoldToConfirmButton>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
                {pkgSnippets.map((s) => {
                  const isSelected = selectedSnippetId === s.id;
                  const title = s.title || s.name || 'Untitled Snippet';
                  const code = s.code || s.command || '';
                  return (
                    <div
                      key={s.id}
                      className={`snippet-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedSnippetId(s.id)}
                      {...keyActivate(() => onEditSnippet(s), () => setSelectedSnippetId(s.id))}
                      onDoubleClick={() => onEditSnippet(s)}
                      onContextMenu={(e) => {
                setSelectedSnippetId(s.id);
                ctx.open(
                  e,
                  [
                    { label: 'Edit', icon: 'edit', onClick: () => onEditSnippet(s) },
                    { label: 'Make a Copy', icon: 'copy', onClick: () => onCopySnippet(s) },
                    { label: 'Delete', icon: 'trash', onClick: () => onDeleteSnippet(s.id) },
                  ],
                  () => setSelectedSnippetId(null)
                );
              }}
                    >
                      <div className="snippet-badge"><Codicon name="file" size={14} /></div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="snippet-title">{title}</div>
                        <div className="snippet-preview">{code.replace(/\n/g, ' ')}</div>
                      </div>
                    </div>
                  );
                })}

                {pkgSnippets.length === 0 && (
                  <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-primary)' }}>
                    No snippets in this package
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* 2. Standalone Snippets */}
        {(() => {
          const standalone = snippets.filter((s) => {
            if (s.packageId && s.packageId.trim() !== '') return false;
            if (!q) return true;
            const title = (s.title || s.name || '').toLowerCase();
            const code = (s.code || s.command || '').toLowerCase();
            return title.includes(q) || code.includes(q);
          });

          if (standalone.length === 0 && q) return null;

          return (
            <div className="dashboard-package-section">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Codicon name="file" size={16} color="var(--text-secondary)" />
                <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>
                  Standalone Snippets (No Package)
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
                {standalone.map((s) => {
                  const isSelected = selectedSnippetId === s.id;
                  const title = s.title || s.name || 'Untitled Snippet';
                  const code = s.code || s.command || '';
                  return (
                    <div
                      key={s.id}
                      className={`snippet-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedSnippetId(s.id)}
                      {...keyActivate(() => onEditSnippet(s), () => setSelectedSnippetId(s.id))}
                      onDoubleClick={() => onEditSnippet(s)}
                      onContextMenu={(e) => {
                setSelectedSnippetId(s.id);
                ctx.open(
                  e,
                  [
                    { label: 'Edit', icon: 'edit', onClick: () => onEditSnippet(s) },
                    { label: 'Make a Copy', icon: 'copy', onClick: () => onCopySnippet(s) },
                    { label: 'Delete', icon: 'trash', onClick: () => onDeleteSnippet(s.id) },
                  ],
                  () => setSelectedSnippetId(null)
                );
              }}
                    >
                      <div className="snippet-badge"><Codicon name="file" size={14} /></div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="snippet-title">{title}</div>
                        <div className="snippet-preview">{code.replace(/\n/g, ' ')}</div>
                      </div>
                    </div>
                  );
                })}

                {standalone.length === 0 && (
                  <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-primary)' }}>
                    No standalone snippets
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

