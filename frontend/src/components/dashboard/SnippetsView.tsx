import React, { useState } from 'react';
import { Snippet, SnippetPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface SnippetsViewProps {
  snippets: Snippet[];
  packages: SnippetPackage[];
  onRunSnippet: (code: string) => void;
  onAddSnippet: () => void;
  onEditSnippet: (snippet: Snippet) => void;
  onDeleteSnippet: (id: string) => void;
  onAddPackage: () => void;
  onDeletePackage: (id: string) => void;
}

export const SnippetsView: React.FC<SnippetsViewProps> = ({
  snippets,
  packages,
  onRunSnippet,
  onAddSnippet,
  onEditSnippet,
  onDeleteSnippet,
  onAddPackage,
  onDeletePackage,
}) => {
  const [search, setSearch] = useState('');
  const [selectedSnippetId, setSelectedSnippetId] = useState<string | null>(null);

  const q = search.toLowerCase().trim();

  return (
    <div style={{ padding: 25, height: '100%', display: 'flex', flexDirection: 'column', gap: 15, overflowY: 'auto' }}>
      {/* Title */}
      <div style={{ fontSize: 18, fontWeight: 'bold', color: 'var(--text-title)' }}>
        Code Snippets
      </div>

      {/* Search Bar */}
      <input
        type="text"
        placeholder="🔍 Search snippets by title/code or packages by name..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />

      {/* Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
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
            <div key={pkg.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Codicon name="folder" size={16} color="var(--accent-cyan)" />
                <span style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text-title)' }}>
                  {pkg.name}
                </span>
                <button
                  className="button"
                  style={{ padding: '2px 5px', height: 20, fontSize: 10, marginLeft: 8 }}
                  title="Delete Package"
                  onClick={() => onDeletePackage(pkg.id)}
                >
                  <Codicon name="trash" size={10} color="var(--accent-red)" />
                </button>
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
                      onDoubleClick={() => onEditSnippet(s)}
                    >
                      <div className="snippet-badge">&gt;_</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="snippet-title">{title}</div>
                        <div className="snippet-preview">{code.replace(/\n/g, ' ')}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="button"
                          style={{ padding: '3px 6px', height: 24 }}
                          title="Run in Terminal"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRunSnippet(code);
                          }}
                        >
                          <Codicon name="play" size={11} color="var(--accent-cyan)" />
                        </button>
                        <button
                          className="button"
                          style={{ padding: '3px 6px', height: 24 }}
                          title="Edit"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditSnippet(s);
                          }}
                        >
                          <Codicon name="edit" size={11} />
                        </button>
                        <button
                          className="button"
                          style={{ padding: '3px 6px', height: 24 }}
                          title="Delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSnippet(s.id);
                          }}
                        >
                          <Codicon name="trash" size={11} color="var(--accent-red)" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {pkgSnippets.length === 0 && (
                  <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-muted)' }}>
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
            <div>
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
                      onDoubleClick={() => onEditSnippet(s)}
                    >
                      <div className="snippet-badge">&gt;_</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="snippet-title">{title}</div>
                        <div className="snippet-preview">{code.replace(/\n/g, ' ')}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="button"
                          style={{ padding: '3px 6px', height: 24 }}
                          title="Run in Terminal"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRunSnippet(code);
                          }}
                        >
                          <Codicon name="play" size={11} color="var(--accent-cyan)" />
                        </button>
                        <button
                          className="button"
                          style={{ padding: '3px 6px', height: 24 }}
                          title="Edit"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditSnippet(s);
                          }}
                        >
                          <Codicon name="edit" size={11} />
                        </button>
                        <button
                          className="button"
                          style={{ padding: '3px 6px', height: 24 }}
                          title="Delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSnippet(s.id);
                          }}
                        >
                          <Codicon name="trash" size={11} color="var(--accent-red)" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {standalone.length === 0 && (
                  <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-muted)' }}>
                    No standalone snippets
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Bottom Buttons Row */}
      <div style={{ display: 'flex', gap: 10, paddingTop: 10 }}>
        <button className="button" onClick={onAddSnippet}>
          <Codicon name="add" size={12} />
          <span>Add Snippet</span>
        </button>
        <button className="button" onClick={onAddPackage}>
          <Codicon name="add" size={12} />
          <span>Add Package</span>
        </button>
      </div>
    </div>
  );
};

