import React, { useState } from 'react';
import { Snippet, WordHighlight } from '../../types/models';
import { Codicon } from '../common/Codicon';

interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: 'snippets' | 'highlights';
  onSelectTab: (tab: 'snippets' | 'highlights') => void;
  snippets: Snippet[];
  highlights: WordHighlight[];
  onRunSnippet: (command: string) => void;
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  snippets,
  highlights,
  onRunSnippet,
}) => {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filteredSnippets = snippets.filter((s) => {
    const q = search.toLowerCase();
    const title = s.title || s.name || '';
    const code = s.code || s.command || '';
    return title.toLowerCase().includes(q) || code.toLowerCase().includes(q);
  });

  const filteredHighlights = highlights.filter((h) => {
    const q = search.toLowerCase();
    return h.word.toLowerCase().includes(q) || (h.name && h.name.toLowerCase().includes(q));
  });

  return (
    <div
      style={{
        width: 'var(--sidebar-width)',
        height: '100%',
        backgroundColor: '#0c1228',
        borderLeft: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none',
        zIndex: 50,
      }}
    >
      {/* Drawer Header */}
      <div
        style={{
          height: 38,
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 10px',
        }}
      >
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            className="btn-secondary"
            style={{
              padding: '3px 8px',
              fontSize: 11,
              backgroundColor: activeTab === 'snippets' ? 'var(--bg-hover)' : 'transparent',
              color: activeTab === 'snippets' ? 'var(--accent-yellow)' : 'var(--text-secondary)',
              border: 'none',
            }}
            onClick={() => onSelectTab('snippets')}
          >
            <Codicon name="file" size={12} /> Snippets
          </button>
          <button
            className="btn-secondary"
            style={{
              padding: '3px 8px',
              fontSize: 11,
              backgroundColor: activeTab === 'highlights' ? 'var(--bg-hover)' : 'transparent',
              color: activeTab === 'highlights' ? 'var(--accent-cyan)' : 'var(--text-secondary)',
              border: 'none',
            }}
            onClick={() => onSelectTab('highlights')}
          >
            <Codicon name="eye" size={12} /> Highlights
          </button>
        </div>

        <button className="button" onClick={onClose} style={{ padding: 3, width: 22, height: 22 }}>
          <Codicon name="close" size={11} color="var(--accent-red)" />
        </button>
      </div>

      {/* Search Input */}
      <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-card)' }}>
        <input
          type="text"
          placeholder={activeTab === 'snippets' ? 'Filter snippets...' : 'Filter highlights...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '100%', height: 26, fontSize: 11 }}
        />
      </div>

      {/* Drawer Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 8px' }}>
        {activeTab === 'snippets' ? (
          filteredSnippets.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 11, marginTop: 20 }}>
              No matching snippets
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredSnippets.map((s) => {
                const title = s.title || s.name || 'Untitled Snippet';
                const code = s.code || s.command || '';
                return (
                  <div
                    key={s.id}
                    style={{
                      padding: 8,
                      borderRadius: 4,
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{title}</span>
                      <button
                        className="btn-primary"
                        style={{ padding: '2px 7px', fontSize: 10 }}
                        onClick={() => onRunSnippet(code)}
                        title="Send to active terminal"
                      >
                        <Codicon name="play" size={10} /> Run
                      </button>
                    </div>
                    <pre
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        color: 'var(--text-secondary)',
                        background: 'var(--bg-secondary)',
                        padding: 4,
                        borderRadius: 2,
                        overflowX: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all',
                      }}
                    >
                      {code}
                    </pre>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          filteredHighlights.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 11, marginTop: 20 }}>
              No matching highlights
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredHighlights.map((h) => (
                <div
                  key={h.id}
                  style={{
                    padding: '6px 8px',
                    borderRadius: 4,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-card)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 2,
                        backgroundColor: h.colorHex,
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {h.name || h.word}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      color: h.colorHex,
                      background: 'var(--bg-secondary)',
                      padding: '1px 5px',
                      borderRadius: 2,
                    }}
                  >
                    {h.word}
                  </span>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
};

