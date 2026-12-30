import React, { useEffect, useRef, useState } from 'react';
import { Snippet, SnippetPackage, WordHighlight, HighlightPackage } from '../../types/models';
import { Codicon } from '../common/Codicon';
import { isDefaultHighlight } from '../../utils/defaults';
import { useContextMenu } from '../common/ContextMenu';
import { Collapse } from '../common/Collapse';
import { beginSplitAnimation } from '../../utils/splitAnimation';
import { keyActivate } from '../../utils/keyboard';

/** Show / hide duration of the sidebar (keep in sync with `.sidebar-shell` in global.css). */
const SIDEBAR_ANIMATION_MS = 180;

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
  onCopySnippet?: (snippet: Snippet) => void;
  onEditHighlight?: (highlight: WordHighlight) => void;
  onDeleteHighlight?: (id: string) => void;
  onCopyHighlight?: (highlight: WordHighlight) => void;
  /** Per-terminal highlight state of the active terminal pane. */
  activePaneId?: string;
  activeHighlightIds?: Set<string>;
  caseInsensitiveIds?: Set<string>;
  onToggleHighlights?: (ids: string[], on: boolean) => void;
  onToggleCase?: (highlight: WordHighlight, insensitive: boolean) => void;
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
  onCopySnippet,
  onEditHighlight,
  onDeleteHighlight,
  onCopyHighlight,
  activePaneId,
  activeHighlightIds,
  caseInsensitiveIds,
  onToggleHighlights: onToggleHighlightsProp,
  onToggleCase: onToggleCaseProp,
}) => {
  const [activeTab, setActiveTab] = useState<'snippets' | 'highlights'>('snippets');
  const [search, setSearch] = useState('');
  const switchTab = (tab: 'snippets' | 'highlights') => {
    if (tab !== activeTab) setSearch('');
    setActiveTab(tab);
  };
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  // Snippet packages are open by default; this tracks the ones the user collapsed
  const [collapsedSnippetGroups, setCollapsedSnippetGroups] = useState<Set<string>>(new Set());
  const ctx = useContextMenu();

  // While the sidebar width animates, the terminal area changes size every frame. Register it as a layout
  // animation so terminals skip per-frame refits (and PTY resizes) and refit once when it is over.
  const isFirstRender = useRef(true);
  const endAnimationRef = useRef<(() => void) | null>(null);
  const animationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    // A toggle during a running animation extends it instead of refitting mid-way
    if (!endAnimationRef.current) endAnimationRef.current = beginSplitAnimation();
    if (animationTimerRef.current) clearTimeout(animationTimerRef.current);
    animationTimerRef.current = setTimeout(() => {
      animationTimerRef.current = null;
      endAnimationRef.current?.();
      endAnimationRef.current = null;
    }, SIDEBAR_ANIMATION_MS + 40);
  }, [isVisible]);
  useEffect(
    () => () => {
      if (animationTimerRef.current) clearTimeout(animationTimerRef.current);
      endAnimationRef.current?.();
    },
    []
  );

  const activeIds = activeHighlightIds || new Set<string>();
  const caseIds = caseInsensitiveIds || new Set<string>();
  const onToggleHighlights = (ids: string[], on: boolean) => onToggleHighlightsProp?.(ids, on);
  const onToggleCase = (h: WordHighlight, v: boolean) => onToggleCaseProp?.(h, v);

  const toggleSnippetGroup = (key: string) =>
    setCollapsedSnippetGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const toggleExpanded = (key: string) =>
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const q = search.toLowerCase().trim();

  // Highlight groups: packages (only those with highlights) then standalone "Highlights" (SidebarHighlightsView.rebuild)
  const groups: { key: string; title: string; icon: 'folder' | 'file'; items: WordHighlight[] }[] = [];
  highlightPackages.forEach((pkg) => {
    const pkgMatches = !!pkg.name && pkg.name.toLowerCase().includes(q);
    const items = highlights.filter(
      (h) => h.packageId === pkg.id && (q === '' || pkgMatches || (h.word || '').toLowerCase().includes(q))
    );
    if (items.length > 0) groups.push({ key: pkg.id, title: pkg.name, icon: 'folder', items });
  });
  const standaloneItems = highlights.filter(
    (h) => (!h.packageId || h.packageId === '') && (q === '' || (h.word || '').toLowerCase().includes(q))
  );
  if (standaloneItems.length > 0) groups.push({ key: 'standalone', title: 'Highlights', icon: 'file', items: standaloneItems });

  // Always mounted so hiding / showing can animate: the wrapper animates its width, the sidebar keeps its full width
  return (
    <div aria-hidden={!isVisible} className={`sidebar-shell${isVisible ? ' open' : ''}`}>
    <div className="sidebar" style={{ width: 'var(--sidebar-width)', boxSizing: 'border-box' }}>
      {/* Top Segmented Tab Navigation */}
      <div style={{ display: 'flex', gap: 5 }}>
        <button
          className={`sidebar-tab-button ${activeTab === 'snippets' ? 'selected' : ''}`}
          onClick={() => switchTab('snippets')}
        >
          Snippets
        </button>
        <button
          className={`sidebar-tab-button ${activeTab === 'highlights' ? 'selected' : ''}`}
          onClick={() => switchTab('highlights')}
        >
          Highlights
        </button>
      </div>

      {/* Snippets Tab */}
      {activeTab === 'snippets' && (
        <div key="snippets" className="sidebar-section-enter" style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflow: 'hidden' }}>
          <input
            type="text"
            placeholder="Search snippets or packages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%' }}
          />

          <button className="button" style={{ width: '100%', justifyContent: 'center' }} onClick={onAddSnippet}>
            <Codicon name="add" size={12} />
            <span>Add Snippet</span>
          </button>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: '0 10px 0 0' }}>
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
                <div key={pkg.id} className="sidebar-package-card">
                  <div
                    className="snippet-pkg-header"
                    onClick={() => toggleSnippetGroup('pkg:' + pkg.id)}
                    role="button"
                    aria-expanded={q !== '' || !collapsedSnippetGroups.has('pkg:' + pkg.id)}
                    {...keyActivate(() => toggleSnippetGroup('pkg:' + pkg.id))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: 'var(--text-title)',
                      marginBottom: 0,
                    }}
                  >
                    <span className={`codicon pkg-chevron${q !== '' || !collapsedSnippetGroups.has('pkg:' + pkg.id) ? ' open' : ''}`} style={{ fontSize: 11, color: 'var(--pkg-arrow, var(--text-secondary))' }}>
                      {'\uEAB6'}
                    </span>
                    <Codicon name="folder" size={14} color="var(--accent-cyan)" />
                    <span title={pkg.name} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pkg.name}</span>
                  </div>

                  <Collapse open={q !== '' || !collapsedSnippetGroups.has('pkg:' + pkg.id)}>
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
                          {...keyActivate(() => onEditSnippet(s))}
                          onContextMenu={(e) => ctx.open(e, [
                              { label: 'Edit', icon: 'editAlt', onClick: () => onEditSnippet(s) },
                              { label: 'Make a Copy', icon: 'copy', onClick: () => onCopySnippet?.(s) },
                            ])}
                        >
                          <div className="snippet-badge"><Codicon name="file" size={14} /></div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="snippet-title">{title}</div>
                            <div className="snippet-preview">{code.replace(/\n/g, ' ')}</div>
                          </div>
                          <div className="snippet-hover-actions">
                            <button
                              className="button"
                              style={{ padding: '3px 6px', height: 24 }}
                              title="Send & Execute (Run)"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRunSnippet(code);
                              }}
                            >
                              <Codicon name="play" size={11} />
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
                  </Collapse>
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
                <div className="sidebar-package-card">
                  <div
                    className="snippet-pkg-header"
                    onClick={() => toggleSnippetGroup('standalone')}
                    role="button"
                    aria-expanded={q !== '' || !collapsedSnippetGroups.has('standalone')}
                    {...keyActivate(() => toggleSnippetGroup('standalone'))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 'bold',
                      color: 'var(--text-title)',
                      marginBottom: 0,
                    }}
                  >
                    <span className={`codicon pkg-chevron${q !== '' || !collapsedSnippetGroups.has('standalone') ? ' open' : ''}`} style={{ fontSize: 11, color: 'var(--pkg-arrow, var(--text-secondary))' }}>
                      {'\uEAB6'}
                    </span>
                    <Codicon name="file" size={14} color="var(--text-secondary)" />
                    <span>Standalone Snippets</span>
                  </div>

                  <Collapse open={q !== '' || !collapsedSnippetGroups.has('standalone')}>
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
                          {...keyActivate(() => onEditSnippet(s))}
                          onContextMenu={(e) => ctx.open(e, [
                              { label: 'Edit', icon: 'editAlt', onClick: () => onEditSnippet(s) },
                              { label: 'Make a Copy', icon: 'copy', onClick: () => onCopySnippet?.(s) },
                            ])}
                        >
                          <div className="snippet-badge"><Codicon name="file" size={14} /></div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="snippet-title">{title}</div>
                            <div className="snippet-preview">{code.replace(/\n/g, ' ')}</div>
                          </div>
                          <div className="snippet-hover-actions">
                            <button
                              className="button"
                              style={{ padding: '3px 6px', height: 24 }}
                              title="Send & Execute (Run)"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRunSnippet(code);
                              }}
                            >
                              <Codicon name="play" size={11} />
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
                  </Collapse>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Highlights Tab */}
      {activeTab === 'highlights' && (
        <div key="highlights" className="sidebar-section-enter" style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflow: 'hidden' }}>
          <input
            type="text"
            placeholder="Search highlights or packages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%' }}
          />

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: '5px 10px 5px 0' }}>
            {!activePaneId && (
              <div style={{ fontSize: 11, fontStyle: 'italic', color: 'var(--text-primary)' }}>
                Open a terminal to toggle highlights.
              </div>
            )}
            {activePaneId &&
              groups.map((g) => {
                const activeCount = g.items.filter((h) => activeIds.has(h.id)).length;
                const allActive = activeCount > 0 && activeCount === g.items.length;
                const partial = activeCount > 0 && !allActive;
                const expanded = q !== '' || expandedGroups.has(g.key);
                return (
                  <div key={g.key} className={`package-titled-pane sidebar-package-card ${expanded ? 'expanded' : ''}${allActive ? ' all-active' : partial ? ' partial-active' : ''}`}>
                    <div
                      className="pkg-title"
                      role="button"
                      aria-expanded={expanded}
                      onClick={() => toggleExpanded(g.key)}
                      {...keyActivate(() => toggleExpanded(g.key))}
                    >
                      <span className={`codicon pkg-arrow pkg-chevron${expanded ? ' open' : ''}`}>{'\uEAB6'}</span>
                      <Codicon name={g.icon} size={14} color="inherit" className="package-folder-icon" />
                      <span className="package-title-label">{g.title}</span>
                      <span
                        className={`codicon package-eye-icon ${allActive ? 'active' : partial ? 'partial' : 'inactive'}`}
                        title={
                          allActive
                            ? 'Deactivate Package'
                            : partial
                              ? `${activeCount} of ${g.items.length} active - click to activate all`
                              : 'Activate Package'
                        }
                        role="button"
                        aria-label={allActive ? 'Deactivate Package' : 'Activate Package'}
                        {...keyActivate(() => onToggleHighlights(g.items.map((h) => h.id), !allActive))}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleHighlights(g.items.map((h) => h.id), !allActive);
                        }}
                      >
                        {allActive || partial ? '\uEB79' : '\uEB7A'}
                      </span>
                    </div>

                    <Collapse open={expanded}>
                      <div className="pkg-content">
                        {g.items.map((h) => {
                          const active = activeIds.has(h.id);
                          const insensitive = caseIds.has(h.id);
                          return (
                            <div
                              key={h.id}
                              className={`highlight-sidebar-card ${active ? 'active' : ''}`}
                              title={h.word}
                              onClick={() => onToggleHighlights([h.id], !active)}
                              {...keyActivate(() => onToggleHighlights([h.id], !active))}
                              onContextMenu={(e) =>
                                ctx.open(e, [
                                  { label: 'Edit', icon: 'edit', disabled: isDefaultHighlight(h.id), onClick: () => onEditHighlight?.(h) },
                                  { label: 'Make a Copy', icon: 'copy', onClick: () => onCopyHighlight?.(h) },
                                  { label: 'Delete', icon: 'trash', disabled: isDefaultHighlight(h.id), onClick: () => onDeleteHighlight?.(h.id) },
                                ])
                              }
                            >
                              <span className="hl-indicator" style={{ backgroundColor: h.colorHex }} />
                              <span className="hl-name">{h.name && h.name.trim() !== '' ? h.name : h.word}</span>
                              <button
                                className={`hl-case-btn ${insensitive ? 'on' : ''}`}
                                title="Toggle Case Insensitive Match"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleCase(h, !insensitive);
                                }}
                              >
                                <Codicon name="caseSensitive" size={11} color="inherit" />
                              </button>
                              <span className="codicon toggle-icon">{active ? '\uEB79' : '\uEB7A'}</span>
                            </div>
                          );
                        })}
                      </div>
                    </Collapse>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {ctx.menu}
    </div>
    </div>
  );
};
