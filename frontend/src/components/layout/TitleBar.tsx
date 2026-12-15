import React, { useState, useEffect } from 'react';
import { Codicon } from '../common/Codicon';

export const TitleBar: React.FC = () => {
  const [isElectron, setIsElectron] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if ((window as any).electronAPI) {
      setIsElectron(true);
      (window as any).electronAPI.isMaximized().then(setIsMaximized);
    }
  }, []);

  const handleMinimize = () => {
    (window as any).electronAPI?.minimize();
  };

  const handleMaximize = () => {
    (window as any).electronAPI?.maximize();
    setIsMaximized(!isMaximized);
  };

  const handleClose = () => {
    (window as any).electronAPI?.close();
  };

  return (
    <div
      className="custom-title-bar"
      style={{
        WebkitAppRegion: 'drag',
      } as any}
    >
      {/* Title & Icon on Left */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 12, height: '100%' }}>
        <img src="/t-insider.ico" alt="" width={16} height={16} draggable={false} style={{ display: 'block' }} />
        <span style={{ color: 'var(--text-title)', fontSize: 12, fontWeight: 600 }}>T-Insider</span>
      </div>

      {/* Window Controls on Right (Electron) */}
      {isElectron && (
        <div style={{ display: 'flex', height: '100%', WebkitAppRegion: 'no-drag' } as any}>
          <button
            className="title-btn"
            onClick={handleMinimize}
            title="Minimize"
          >
            <Codicon name="minimize" size={14} />
          </button>
          <button
            className="title-btn"
            onClick={handleMaximize}
            title={isMaximized ? 'Restore' : 'Maximize'}
          >
            <Codicon name={isMaximized ? 'restore' : 'maximize'} size={14} />
          </button>
          <button
            className="title-btn-close"
            onClick={handleClose}
            title="Close"
          >
            <Codicon name="close" size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

