import React, { useState, useRef } from 'react';
import { XtermView } from './XtermView';
import { TerminalTheme, WordHighlight } from '../../types/models';
import { Codicon } from '../common/Codicon';

export type SplitDirection = 'horizontal' | 'vertical';

export interface TerminalPaneItem {
  id: string;
  title: string;
  type: 'local' | 'ssh';
  shell?: string;
  hostId?: string;
}

export type LayoutNode =
  | { type: 'leaf'; pane: TerminalPaneItem }
  | { type: 'split'; direction: SplitDirection; ratio: number; first: LayoutNode; second: LayoutNode };

interface SplitPaneViewProps {
  node: LayoutNode;
  activePaneId: string;
  onFocusPane: (id: string) => void;
  onSplitPane: (paneId: string, direction: SplitDirection) => void;
  onClosePane: (paneId: string) => void;
  onTitleChange: (paneId: string, newTitle: string) => void;
  theme?: TerminalTheme;
  highlights?: WordHighlight[];
  zoomLevel?: number;
}

export const SplitPaneView: React.FC<SplitPaneViewProps> = ({
  node,
  activePaneId,
  onFocusPane,
  onSplitPane,
  onClosePane,
  onTitleChange,
  theme,
  highlights,
  zoomLevel = 100,
}) => {
  if (node.type === 'leaf') {
    const pane = node.pane;
    const isActive = activePaneId === pane.id;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: theme?.background || '#090F22',
          border: isActive ? '1px solid #00adb5' : '1px solid #242d54',
          borderRadius: 4,
          overflow: 'hidden',
        }}
        onClick={() => onFocusPane(pane.id)}
      >
        {/* Pane Title Bar */}
        <div
          style={{
            height: 28,
            backgroundColor: isActive ? '#161B30' : '#10152b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 8px',
            borderBottom: '1px solid #242d54',
            userSelect: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: isActive ? '#00adb5' : '#94a3b8' }}>
            <Codicon name="terminal" size={12} color={isActive ? '#00adb5' : '#94a3b8'} />
            <span style={{ fontWeight: 600 }}>{pane.title}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              className="button"
              title="Split Vertically (Right)"
              style={{ padding: '2px 5px', height: 22 }}
              onClick={(e) => {
                e.stopPropagation();
                onSplitPane(pane.id, 'horizontal');
              }}
            >
              <Codicon name="splitVertical" size={11} />
            </button>
            <button
              className="button"
              title="Split Horizontally (Bottom)"
              style={{ padding: '2px 5px', height: 22 }}
              onClick={(e) => {
                e.stopPropagation();
                onSplitPane(pane.id, 'vertical');
              }}
            >
              <Codicon name="splitHorizontal" size={11} />
            </button>
            <button
              className="button"
              title="Close Terminal"
              style={{ padding: '2px 5px', height: 22 }}
              onClick={(e) => {
                e.stopPropagation();
                onClosePane(pane.id);
              }}
            >
              <Codicon name="close" size={11} color="var(--accent-red)" />
            </button>
          </div>
        </div>

        {/* Xterm viewport */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <XtermView
            options={{
              sessionId: pane.id,
              type: pane.type,
              shell: pane.shell,
              hostId: pane.hostId,
            }}
            theme={theme}
            highlights={highlights}
            isActive={isActive}
            zoomLevel={zoomLevel}
            onTitleChange={(title) => onTitleChange(pane.id, title)}
            onClose={() => onClosePane(pane.id)}
          />
        </div>
      </div>
    );
  }

  // Split node with divider
  const [ratio, setRatio] = useState(node.ratio || 0.5);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const isHorizontal = node.direction === 'horizontal';

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      let newRatio: number;
      if (isHorizontal) {
        newRatio = (moveEvent.clientX - rect.left) / rect.width;
      } else {
        newRatio = (moveEvent.clientY - rect.top) / rect.height;
      }
      newRatio = Math.max(0.1, Math.min(0.9, newRatio));
      setRatio(newRatio);
    };

    const onMouseUp = () => {
      isDragging.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isHorizontal ? 'row' : 'column',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ [isHorizontal ? 'width' : 'height']: `${ratio * 100}%`, overflow: 'hidden' }}>
        <SplitPaneView
          node={node.first}
          activePaneId={activePaneId}
          onFocusPane={onFocusPane}
          onSplitPane={onSplitPane}
          onClosePane={onClosePane}
          onTitleChange={onTitleChange}
          theme={theme}
          highlights={highlights}
          zoomLevel={zoomLevel}
        />
      </div>

      {/* Draggable Divider */}
      <div
        onMouseDown={handleMouseDown}
        style={{
          [isHorizontal ? 'width' : 'height']: 4,
          backgroundColor: '#242d54',
          cursor: isHorizontal ? 'col-resize' : 'row-resize',
          zIndex: 10,
          transition: 'background-color 0.15s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#00adb5')}
        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#242d54')}
      />

      <div style={{ [isHorizontal ? 'width' : 'height']: `${(1 - ratio) * 100}%`, overflow: 'hidden' }}>
        <SplitPaneView
          node={node.second}
          activePaneId={activePaneId}
          onFocusPane={onFocusPane}
          onSplitPane={onSplitPane}
          onClosePane={onClosePane}
          onTitleChange={onTitleChange}
          theme={theme}
          highlights={highlights}
          zoomLevel={zoomLevel}
        />
      </div>
    </div>
  );
};
