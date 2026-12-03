import React from 'react';

export type DashboardTab = 'connections' | 'hosts' | 'snippets' | 'terminals' | 'highlights';

interface SlimNavRailProps {
  currentTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
}

export const SlimNavRail: React.FC<SlimNavRailProps> = ({
  currentTab,
  onSelectTab,
}) => {
  const tabs: { id: DashboardTab; label: string }[] = [
    { id: 'connections', label: 'Connections' },
    { id: 'hosts', label: 'Hosts' },
    { id: 'snippets', label: 'Snippets' },
    { id: 'terminals', label: 'Terminals' },
    { id: 'highlights', label: 'Highlighter' },
  ];

  return (
    <div className="slim-nav-rail">
      {/* Retro 3D App Logo */}
      <div className="app-title" style={{ paddingBottom: 20 }}>
        T-Insider
      </div>

      {/* Nav Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
        {tabs.map((tab) => {
          const isSelected = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              className={`nav-button ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectTab(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
