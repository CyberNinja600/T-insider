import React, { useState } from 'react';
import { Snippet, SnippetPackage, WordHighlight, HighlightPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface TerminalSidebarProps {
  isVisible: boolean;
  snippets: Snippet[];
  packages: SnippetPackage[];
  highlights: WordHighlight[];
  highlightPackages: HighlightPackage[];
  onRunSnippet: (code: string) => void;
  onPasteSnippet: (code: string) => void;
  onAddSnippet: () => void;
  onEditSnippet: (snippet: Snippet) => void;
}

export const TerminalSidebar: React.FC<TerminalSidebarProps> = ({
  isVisible,
  snippets,
  packages,
  highlights,
  highlightPackages,
  onRunSnippet,
  onPasteSnippet,
  onAddSnippet,
  onEditSnippet,
}) => {
  const [activeTab, setActiveTab] = useState<'snippets' | 'highlights'>('snippets');
  const [search, setSearch] = useState('');
  const [disabledPackages, setDisabledPackages] = useState<Set<string>>(new Set());

  if (!isVisible) return null;

  const togglePackage = (pkgId: string) => {
    setDisabledPackages((prev) => {
      const next = new Set(prev);
      if (next.has(pkgId)) next.delete(pkgId);
      else next.add(pkgId);
      return next;
    });
  };

  const q = search.toLowerCase().trim();

  return (
    <div className="sidebar">
      {/* Top Segmented Tab Navigation */}
      <div style={{ display: 'flex', gap: 5 }}>
        <button
          className={`sidebar-tab-button ${activeTab === 'snippets' ? 'selected' : ''}`}
          onClick={() => setActiveTab('snippets')}
        >
          Snippets
        </button>
        <button
          className={`sidebar-tab-button ${activeTab === 'highlights' ? 'selected' : ''}`}
          onClick={() => setActiveTab('highlights')}
        >
          Highlights
        </button>
      </div>

      {/* Snippets Tab */}
      {activeTab === 'snippets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflow: 'hidden' }}>
          <input
            type="text"
            placeholder="🔍 Search snippets or packages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%' }}
          />

          <button className="button" style={{ width: '100%', justifyContent: 'center' }} onClick={onAddSnippet}>
            <Codicon name="add" size={12} />
            <span>Add Snippet</span>
          </button>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Packages */}
            {packages.map((pkg) => {
              const pkgSnippets = snippets.filter((s) => {
                if (s.packageId !== pkg.id) return false;
                if (!q) return true;
                const title = (s.title || s.name || '').toLowerCase();
                const code = (s.code || s.command || '').toLowerCase();
                return title.includes(q) || code.includes(q) || pkg.name.toLowerCase().includes(q);
              });

              if (q && pkgSnippets.length === 0 && !pkg.name.toLowerCase().includes(q)) return null;

              return (
                <div key={pkg.id}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: 'var(--text-title)',
                      marginBottom: 6,
                    }}
                  >
                    <Codicon name="folder" size={14} color="var(--accent-cyan)" />
                    <span>{pkg.name}</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 6 }}>
                    {pkgSnippets.map((s) => {
                      const title = s.title || s.name || 'Untitled Snippet';
                      const code = s.code || s.command || '';
                      return (
                        <div
                          key={s.id}
                          className="snippet-card"
                          style={{ width: '100%', position: 'relative' }}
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
                              title="Send & Execute (Run)"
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
                              title="Paste without enter"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPasteSnippet(code);
                              }}
                            >
                              <Codicon name="paste" size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Standalone Snippets */}
            {(() => {
              const standalone = snippets.filter((s) => {
                if (s.packageId && s.packageId.trim() !== '') return false;
                if (!q) return true;
                const title = (s.title || s.name || '').toLowerCase();
                const code = (s.code || s.command || '').toLowerCase();
                return title.includes(q) || code.includes(q);
              });

              if (standalone.length === 0) return null;

              return (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: 'var(--text-title)',
                      marginBottom: 6,
                    }}
                  >
                    <Codicon name="file" size={14} color="var(--text-secondary)" />
                    <span>Standalone Snippets</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 6 }}>
                    {standalone.map((s) => {
                      const title = s.title || s.name || 'Untitled Snippet';
                      const code = s.code || s.command || '';
                      return (
                        <div
                          key={s.id}
                          className="snippet-card"
                          style={{ width: '100%', position: 'relative' }}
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
                              title="Send & Execute (Run)"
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
                              title="Paste without enter"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPasteSnippet(code);
                              }}
                            >
                              <Codicon name="paste" size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Highlights Tab */}
      {activeTab === 'highlights' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflow: 'hidden' }}>
          <input
            type="text"
            placeholder="🔍 Search highlights or packages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%' }}
          />

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {highlightPackages.map((pkg) => {
              const isDisabled = disabledPackages.has(pkg.id);
              const pkgHighlights = highlights.filter((h) => {
                const pId = h.packageId || 'f5e18c03-9b15-4855-b39a-fa8892dad35f';
                if (pId !== pkg.id) return false;
                if (!q) return true;
                return (
                  h.word.toLowerCase().includes(q) ||
                  (h.name && h.name.toLowerCase().includes(q)) ||
                  pkg.name.toLowerCase().includes(q)
                );
              });

              return (
                <div key={pkg.id}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: isDisabled ? 'var(--text-muted)' : 'var(--text-title)',
                      marginBottom: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Codicon name="folder" size={14} color={isDisabled ? 'var(--text-muted)' : 'var(--accent-cyan)'} />
                      <span>{pkg.name}</span>
                    </div>

                    <button
                      className="button"
                      style={{ padding: '2px 6px', height: 22 }}
                      title={isDisabled ? 'Enable Package' : 'Disable Package'}
                      onClick={() => togglePackage(pkg.id)}
                    >
                      <Codicon name={isDisabled ? 'eyeClosed' : 'eye'} size={12} color={isDisabled ? 'var(--text-muted)' : 'var(--accent-cyan)'} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingLeft: 6, opacity: isDisabled ? 0.4 : 1 }}>
                    {pkgHighlights.map((h) => (
                      <div
                        key={h.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '4px 8px',
                          borderRadius: 4,
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-card)',
                        }}
                      >
                        <span
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: 7,
                            backgroundColor: h.colorHex,
                            display: 'inline-block',
                          }}
                        />
                        <span style={{ fontSize: 11, fontWeight: 'bold', color: 'var(--text-title)' }}>
                          {h.name || h.word}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
