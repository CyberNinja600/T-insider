import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { TerminalSocket, TerminalConnectOptions } from '../../api/terminalSocket';
import { TerminalTheme, WordHighlight } from '../../types/models';
import { TerminalHighlighter } from '../../utils/terminalHighlighter';
import { setSessionStatus, getSessionStatus, clearSessionStatus } from '../../utils/sessionStatus';
import { isSplitAnimating, SPLIT_ANIMATION_END_EVENT } from '../../utils/splitAnimation';
import { useContextMenu } from '../common/ContextMenu';
import { Codicon } from '../common/Codicon';

interface XtermViewProps {
  options: TerminalConnectOptions;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  /** Highlight ids switched on for this terminal (per-terminal, like TerminalPane.activeHighlightIds). */
  activeHighlightIds?: Set<string>;
  caseInsensitiveIds?: Set<string>;
  onTitleChange?: (title: string) => void;
  onClose?: () => void;
  isActive?: boolean;
  zoomLevel?: number;
}

/**
 * Fit only when the container is actually laid out. Fitting a hidden (display:none)
 * container yields bogus tiny dimensions that would shrink the terminal and PTY.
 */
function safeFit(fit: FitAddon | null, el: HTMLElement | null) {
  if (!fit || !el || el.clientWidth === 0 || el.clientHeight === 0) return;
  fit.fit();
}

const EMPTY_SET: Set<string> = new Set();

const liveTerminals = new Map<string, Terminal>();

const URL_PATTERN = /(https?:\/\/|www\.)[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

function normalizeUrl(raw: string): string {
  const url = raw.replace(TRAILING_PUNCTUATION, '');
  return /^www\./i.test(url) ? 'https://' + url : url;
}

/**
 * Work around an xterm.js 5.5 DOM-renderer bug: when the selection is scrolled completely out of view,
 * SelectionRenderModel.update() resets its row fields to 0 before DomRenderer checks them, so the renderer
 * thinks row 0 is selected and draws a stray highlight bar at the top of the terminal. Drop those bars
 * whenever the selection is entirely outside the viewport (before the browser paints).
 */
function installOffscreenSelectionFix(term: Terminal): () => void {
  const container = term.element?.querySelector('.xterm-selection');
  if (!container) return () => {};
  const isOffscreen = () => {
    const pos = term.getSelectionPosition();
    if (!pos) return false;
    const top = term.buffer.active.viewportY;
    return pos.end.y < top || pos.start.y > top + term.rows - 1;
  };
  const observer = new MutationObserver(() => {
    if (container.childElementCount > 0 && isOffscreen()) container.replaceChildren();
  });
  observer.observe(container, { childList: true });
  return () => observer.disconnect();
}

const FIND_DECORATIONS = {
  matchBackground: '#515C6A',
  matchOverviewRuler: '#515C6A',
  activeMatchBackground: '#ffae00',
  activeMatchColorOverviewRuler: '#ffae00',
};

/** Put the keyboard cursor into a terminal (retries briefly in case it was just made visible). */
export function focusTerminal(sessionId: string): void {
  const attempt = () => liveTerminals.get(sessionId)?.focus();
  attempt();
  requestAnimationFrame(attempt);
  setTimeout(attempt, 80);
}

export const XtermView: React.FC<XtermViewProps> = ({
  options,
  theme,
  highlights,
  activeHighlightIds,
  caseInsensitiveIds,
  onTitleChange,
  onClose,
  isActive = true,
  zoomLevel = 100,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const socketRef = useRef<TerminalSocket | null>(null);
  const highlighterRef = useRef<TerminalHighlighter | null>(null);
  const searchRef = useRef<SearchAddon | null>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findCase, setFindCase] = useState(false);
  const [findResults, setFindResults] = useState<{ index: number; count: number } | null>(null);
  const contextMenu = useContextMenu();

  useEffect(() => {
    if (!containerRef.current) return;

    // Build xterm theme object
    const xtermTheme = {
      background: theme?.background || '#090F22',
      foreground: theme?.foreground || '#e2e8f0',
      cursor: theme?.cursor || '#00adb5',
      selectionBackground: theme?.selection || '#161B30',
      cursorAccent: '#090F22',
      black: theme?.ansiColors?.[0] || '#161b30',
      red: theme?.ansiColors?.[1] || '#e66c75',
      green: theme?.ansiColors?.[2] || '#98c379',
      yellow: theme?.ansiColors?.[3] || '#e5c07b',
      blue: theme?.ansiColors?.[4] || '#61afef',
      magenta: theme?.ansiColors?.[5] || '#c678dd',
      cyan: theme?.ansiColors?.[6] || '#56b6c2',
      white: theme?.ansiColors?.[7] || '#abb2bf',
      brightBlack: theme?.ansiColors?.[8] || '#5c6370',
      brightRed: theme?.ansiColors?.[9] || '#e66c75',
      brightGreen: theme?.ansiColors?.[10] || '#98c379',
      brightYellow: theme?.ansiColors?.[11] || '#e5c07b',
      brightBlue: theme?.ansiColors?.[12] || '#61afef',
      brightMagenta: theme?.ansiColors?.[13] || '#c678dd',
      brightCyan: theme?.ansiColors?.[14] || '#56b6c2',
      brightWhite: theme?.ansiColors?.[15] || '#ffffff',
    };

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "'JetBrains Mono', 'Cascadia Code', 'Consolas', monospace",
      theme: xtermTheme,
      allowTransparency: true,
      allowProposedApi: true,
      convertEol: true,
      scrollback: 5000,
    });

    const fitAddon = new FitAddon();
    const searchAddon = new SearchAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(searchAddon);
    searchRef.current = searchAddon;
    const searchDisposable = searchAddon.onDidChangeResults((r) =>
      setFindResults({ index: r.resultIndex, count: r.resultCount })
    );

    // Terminal shortcuts (same set as the context menu)
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true;
      const key = e.key;
      const handled = () => {
        e.preventDefault();
        return false;
      };
      if (e.ctrlKey && !e.shiftKey && !e.altKey && key.toLowerCase() === 'f') {
        setFindOpen(true);
        setTimeout(() => findInputRef.current?.select(), 0);
        return handled();
      }
      if (e.ctrlKey && e.shiftKey && key.toLowerCase() === 'c') {
        const sel = term.getSelection();
        if (sel) navigator.clipboard.writeText(sel).catch(() => {});
        return handled();
      }
      if (e.ctrlKey && e.shiftKey && key.toLowerCase() === 'v') {
        navigator.clipboard.readText().then((t) => t && term.paste(t)).catch(() => {});
        return handled();
      }
      if (e.ctrlKey && !e.shiftKey && !e.altKey && key.toLowerCase() === 'l') {
        term.clear();
        return handled();
      }
      if (e.shiftKey && !e.ctrlKey && key === 'PageUp') {
        term.scrollPages(-1);
        return handled();
      }
      if (e.shiftKey && !e.ctrlKey && key === 'PageDown') {
        term.scrollPages(1);
        return handled();
      }
      if (e.ctrlKey && !e.shiftKey && key === 'ArrowUp') {
        term.scrollLines(-1);
        return handled();
      }
      if (e.ctrlKey && !e.shiftKey && key === 'ArrowDown') {
        term.scrollLines(1);
        return handled();
      }
      return true;
    });

    term.open(containerRef.current);
    safeFit(fitAddon, containerRef.current);
    const removeSelectionFix = installOffscreenSelectionFix(term);

    termRef.current = term;
    liveTerminals.set(options.sessionId, term);
    setSessionStatus(options.sessionId, 'connecting');
    fitAddonRef.current = fitAddon;

    // Connect WebSocket
    const socket = new TerminalSocket(
      {
        ...options,
        cols: term.cols,
        rows: term.rows,
      },
      (data) => {
        term.write(data);
      },
      (title) => {
        if (onTitleChange) onTitleChange(title);
      },
      () => {
        setLoading(false);
        // never reached 'connected' -> the connection itself failed; otherwise it ended normally
        setSessionStatus(options.sessionId, getSessionStatus(options.sessionId) === 'connected' ? 'disconnected' : 'failed');
        term.writeln('\r\n\x1b[90m[Session Disconnected]\x1b[0m');
        if (onClose) onClose();
      },
      (err) => {
        setLoading(false);
        if (getSessionStatus(options.sessionId) !== 'connected') setSessionStatus(options.sessionId, 'failed');
        // The backend sends a plain, user-facing sentence; no log level or exception text
        term.writeln(`\r\n\x1b[31m${err}\x1b[0m`);
      }
    );

    // Resizes sent before the backend spawned the session are dropped, so
    // re-sync the real size once the session is up (fixes small initial local terminals).
    socket.onConnected = () => {
      setLoading(false);
      setSessionStatus(options.sessionId, 'connected');
      try {
        safeFit(fitAddon, containerRef.current);
        if (term.cols && term.rows) socket.resize(term.cols, term.rows);
      } catch (ignored) {}
    };

    // Live highlighting (subscribes to write / scroll / resize / buffer events itself)
    const highlighter = new TerminalHighlighter(term);
    highlighterRef.current = highlighter;

    socket.connect();
    socketRef.current = socket;

    // User input in terminal
    term.onData((data) => {
      socket.sendData(data);
    });

    // Resize handling
    const refit = () => {
      try {
        safeFit(fitAddon, containerRef.current);
        if (term.cols && term.rows) {
          socket.resize(term.cols, term.rows);
        }
      } catch (ignored) {}
    };
    // While a split opens/closes the pane changes size every frame: refit once afterwards, not on every frame
    const resizeObserver = new ResizeObserver(() => {
      if (isSplitAnimating()) return;
      refit();
    });
    window.addEventListener(SPLIT_ANIMATION_END_EVENT, refit);

    resizeObserver.observe(containerRef.current);

    if (isActive) {
      term.focus();
    }

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener(SPLIT_ANIMATION_END_EVENT, refit);
      removeSelectionFix();
      searchDisposable.dispose();
      searchRef.current = null;
      highlighter.dispose();
      highlighterRef.current = null;
      liveTerminals.delete(options.sessionId);
      clearSessionStatus(options.sessionId);
      socket.close();
      term.dispose();
    };
  }, [options.sessionId]);

  // Re-run highlighting whenever rules / active set / case settings change
  useEffect(() => {
    highlighterRef.current?.update(highlights || [], activeHighlightIds || EMPTY_SET, caseInsensitiveIds || EMPTY_SET);
  }, [highlights, activeHighlightIds, caseInsensitiveIds]);

  // Focus terminal when active
  useEffect(() => {
    if (isActive && termRef.current) {
      // Tabbing onto this pane's own buttons activates it too: leave focus where the user put it
      if (!containerRef.current?.closest('.terminal-leaf')?.contains(document.activeElement)) {
        termRef.current.focus();
        focusTerminal(options.sessionId);
      }
      try {
        safeFit(fitAddonRef.current, containerRef.current);
      } catch (ignored) {}
    }
  }, [isActive]);

  // Handle dynamic zoom level
  useEffect(() => {
    if (termRef.current) {
      const newFontSize = Math.max(9, Math.round(13 * (zoomLevel / 100)));
      termRef.current.options.fontSize = newFontSize;
      try {
        safeFit(fitAddonRef.current, containerRef.current);
        if (termRef.current.cols && termRef.current.rows && socketRef.current) {
          socketRef.current.resize(termRef.current.cols, termRef.current.rows);
        }
      } catch (ignored) {}
    }
  }, [zoomLevel]);

  // Handle dynamic theme changes across active terminals
  useEffect(() => {
    if (termRef.current && theme) {
      termRef.current.options.theme = {
        background: theme.background || '#090F22',
        foreground: theme.foreground || '#e2e8f0',
        cursor: theme.cursor || '#00adb5',
        selectionBackground: theme.selection || '#161B30',
        cursorAccent: theme.background || '#090F22',
        black: theme.ansiColors?.[0] || '#161b30',
        red: theme.ansiColors?.[1] || '#e66c75',
        green: theme.ansiColors?.[2] || '#98c379',
        yellow: theme.ansiColors?.[3] || '#e5c07b',
        blue: theme.ansiColors?.[4] || '#61afef',
        magenta: theme.ansiColors?.[5] || '#c678dd',
        cyan: theme.ansiColors?.[6] || '#56b6c2',
        white: theme.ansiColors?.[7] || '#abb2bf',
        brightBlack: theme.ansiColors?.[8] || '#5c6370',
        brightRed: theme.ansiColors?.[9] || '#e66c75',
        brightGreen: theme.ansiColors?.[10] || '#98c379',
        brightYellow: theme.ansiColors?.[11] || '#e5c07b',
        brightBlue: theme.ansiColors?.[12] || '#61afef',
        brightMagenta: theme.ansiColors?.[13] || '#c678dd',
        brightCyan: theme.ansiColors?.[14] || '#56b6c2',
        brightWhite: theme.ansiColors?.[15] || '#ffffff',
      };
    }
  }, [theme]);

  const runFind = (query: string, forward: boolean, caseSensitive = findCase, incremental = false) => {
    const addon = searchRef.current;
    if (!addon) return;
    if (!query) {
      addon.clearDecorations();
      setFindResults(null);
      return;
    }
    const opts = { caseSensitive, incremental, decorations: FIND_DECORATIONS };
    if (forward) addon.findNext(query, opts);
    else addon.findPrevious(query, opts);
  };

  const closeFind = () => {
    searchRef.current?.clearDecorations();
    setFindResults(null);
    setFindOpen(false);
    termRef.current?.focus();
  };

  /** URL under the mouse (or the selected text, if it is a link) for "Open as URL". */
  const urlAtPoint = (clientX: number, clientY: number): string | null => {
    const term = termRef.current;
    if (!term) return null;
    const selection = term.getSelection().trim();
    if (selection && /^(https?:\/\/|www\.)\S+$/i.test(selection)) return normalizeUrl(selection);
    const screen = term.element?.querySelector('.xterm-screen') as HTMLElement | null;
    if (!screen) return null;
    const rect = screen.getBoundingClientRect();
    const col = Math.floor((clientX - rect.left) / (rect.width / term.cols));
    const row = Math.floor((clientY - rect.top) / (rect.height / term.rows));
    if (col < 0 || row < 0 || row >= term.rows) return null;
    const buf = term.buffer.active;
    const text = buf.getLine(buf.viewportY + row)?.translateToString(true) ?? '';
    URL_PATTERN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = URL_PATTERN.exec(text))) {
      const end = m.index + m[0].replace(TRAILING_PUNCTUATION, '').length;
      if (col >= m.index && col < end) return normalizeUrl(m[0]);
    }
    return null;
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    const term = termRef.current;
    if (!term) return;
    const url = urlAtPoint(e.clientX, e.clientY);
    const hasSelection = term.hasSelection();
    contextMenu.open(e, [
      {
        label: 'Find',
        shortcut: 'Ctrl-F',
        separatorAfter: true,
        onClick: () => {
          setFindOpen(true);
          setTimeout(() => findInputRef.current?.select(), 0);
        },
      },
      { label: 'Open as URL', disabled: !url, onClick: () => url && window.open(url, '_blank') },
      {
        label: 'Copy',
        shortcut: 'Ctrl+Shift+C',
        disabled: !hasSelection,
        onClick: () => {
          navigator.clipboard.writeText(term.getSelection()).catch(() => {});
          term.focus();
        },
      },
      {
        label: 'Paste',
        shortcut: 'Ctrl+Shift+V',
        onClick: () => {
          navigator.clipboard.readText().then((t) => t && term.paste(t)).catch(() => {});
          term.focus();
        },
      },
      { label: 'Select All', separatorAfter: true, onClick: () => { term.selectAll(); term.focus(); } },
      { label: 'Clear Buffer', shortcut: 'Ctrl-L', separatorAfter: true, onClick: () => { term.clear(); term.focus(); } },
      { label: 'Page Up', shortcut: 'Shift-Page Up', onClick: () => { term.scrollPages(-1); term.focus(); } },
      { label: 'Page Down', shortcut: 'Shift-Page Down', separatorAfter: true, onClick: () => { term.scrollPages(1); term.focus(); } },
      { label: 'Line Up', shortcut: 'Ctrl-Up', onClick: () => { term.scrollLines(-1); term.focus(); } },
      { label: 'Line Down', shortcut: 'Ctrl-Down', onClick: () => { term.scrollLines(1); term.focus(); } },
    ]);
  };

  return (
    <div
      style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}
      onContextMenu={handleContextMenu}
    >
    {contextMenu.menu}
    {loading && (
      <div className="terminal-loading" aria-label="Connecting">
        <div className="loader-ring" />
      </div>
    )}
    {findOpen && (
      <div className="terminal-find-bar" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={findInputRef}
          autoFocus
          placeholder="Find"
          value={findQuery}
          onChange={(e) => {
            setFindQuery(e.target.value);
            runFind(e.target.value, true, findCase, true);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') runFind(findQuery, !e.shiftKey);
            else if (e.key === 'Escape') closeFind();
          }}
        />
        <span className="find-status">
          {findQuery ? (findResults && findResults.count > 0 ? `${findResults.index + 1}/${findResults.count}` : '0/0') : ''}
        </span>
        <button
          className={`find-case${findCase ? ' on' : ''}`}
          title="Match case"
          onClick={() => {
            setFindCase(!findCase);
            runFind(findQuery, true, !findCase, true);
          }}
        >
          <Codicon name="caseSensitive" size={13} color="inherit" />
        </button>
        <button title="Previous (Shift+Enter)" onClick={() => runFind(findQuery, false)}>
          <Codicon name="chevronUp" size={13} color="inherit" />
        </button>
        <button title="Next (Enter)" onClick={() => runFind(findQuery, true)}>
          <Codicon name="chevronDown" size={13} color="inherit" />
        </button>
        <button title="Close (Esc)" onClick={closeFind}>
          <Codicon name="close" size={13} color="inherit" />
        </button>
      </div>
    )}
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: theme?.background || '#090F22',
      }}
    />
    </div>
  );
};
