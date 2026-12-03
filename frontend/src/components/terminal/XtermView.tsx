import React, { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { TerminalSocket, TerminalConnectOptions } from '../../api/terminalSocket';
import { TerminalTheme, WordHighlight } from '../../types/models';

interface XtermViewProps {
  options: TerminalConnectOptions;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  onTitleChange?: (title: string) => void;
  onClose?: () => void;
  isActive?: boolean;
  zoomLevel?: number;
}

export const XtermView: React.FC<XtermViewProps> = ({
  options,
  theme,
  highlights,
  onTitleChange,
  onClose,
  isActive = true,
  zoomLevel = 100,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const socketRef = useRef<TerminalSocket | null>(null);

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
      convertEol: true,
      scrollback: 5000,
    });

    const fitAddon = new FitAddon();
    const searchAddon = new SearchAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(searchAddon);

    term.open(containerRef.current);
    fitAddon.fit();

    termRef.current = term;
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
        term.writeln('\r\n\x1b[90m[Session Disconnected]\x1b[0m');
        if (onClose) onClose();
      },
      (err) => {
        term.writeln(`\r\n\x1b[31m[Error] ${err}\x1b[0m`);
      }
    );

    socket.connect();
    socketRef.current = socket;

    // User input in terminal
    term.onData((data) => {
      socket.sendData(data);
    });

    // Resize handling
    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        if (term.cols && term.rows) {
          socket.resize(term.cols, term.rows);
        }
      } catch (ignored) {}
    });

    resizeObserver.observe(containerRef.current);

    if (isActive) {
      term.focus();
    }

    return () => {
      resizeObserver.disconnect();
      socket.close();
      term.dispose();
    };
  }, [options.sessionId]);

  // Focus terminal when active
  useEffect(() => {
    if (isActive && termRef.current) {
      termRef.current.focus();
      try {
        fitAddonRef.current?.fit();
      } catch (ignored) {}
    }
  }, [isActive]);

  // Handle dynamic zoom level
  useEffect(() => {
    if (termRef.current) {
      const newFontSize = Math.max(9, Math.round(13 * (zoomLevel / 100)));
      termRef.current.options.fontSize = newFontSize;
      try {
        fitAddonRef.current?.fit();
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

  return (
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
  );
};
