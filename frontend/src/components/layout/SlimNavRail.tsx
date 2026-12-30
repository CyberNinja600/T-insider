import React, { useLayoutEffect, useRef, useState } from 'react';
import { Codicon, CodiconName } from '../common/Codicon';

export type DashboardTab = 'connections' | 'snippets' | 'terminals' | 'highlights';

interface SlimNavRailProps {
  currentTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
}

interface PillBox {
  top: number;
  bottom: number;
  /** Direction of the last move: the leading edge moves faster, so the pill stretches and settles. */
  dir: 'up' | 'down' | 'none';
}

/**
 * Dashboard navigation: vertical tabs with a sliding, slightly elastic pill.
 * One pill sits behind the selected tab and glides to the next one (leading edge first, trailing edge catches up);
 * a guide track runs along the left edge and its accent segment travels with the pill.
 */
export const SlimNavRail: React.FC<SlimNavRailProps> = ({ currentTab, onSelectTab }) => {
  const tabs: { id: DashboardTab; label: string; icon: CodiconName }[] = [
    { id: 'connections', label: 'Access Points', icon: 'remote' },
    { id: 'snippets', label: 'Snippets', icon: 'file' },
    { id: 'terminals', label: 'Sessions', icon: 'terminal' },
    { id: 'highlights', label: 'Highlighter', icon: 'edit' },
  ];

  const groupRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<DashboardTab, HTMLButtonElement>());
  const [pill, setPill] = useState<PillBox | null>(null);
  // No slide on first paint: the pill appears in place, later changes animate
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const btn = buttonRefs.current.get(currentTab);
      const group = groupRef.current;
      if (!btn || !group) return;
      const top = btn.offsetTop;
      const bottom = group.clientHeight - (btn.offsetTop + btn.offsetHeight);
      setPill((prev) => {
        if (prev && prev.top === top && prev.bottom === bottom) return prev;
        const dir = !prev ? 'none' : top > prev.top ? 'down' : top < prev.top ? 'up' : 'none';
        return { top, bottom, dir };
      });
    };
    measure();
    // Re-measure on zoom / font / layout changes so the pill stays aligned
    const ro = new ResizeObserver(measure);
    if (groupRef.current) ro.observe(groupRef.current);
    return () => ro.disconnect();
  }, [currentTab]);

  useLayoutEffect(() => {
    if (pill && !animate) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [pill, animate]);

  /** Keyboard selection moves on into the section: its first control, or the section itself when it has none. */
  const focusContent = () =>
    requestAnimationFrame(() => {
      const content = document.querySelector<HTMLElement>('[data-dashboard-content]');
      const first = content?.querySelector<HTMLElement>('button:not(:disabled), input, [tabindex="0"]');
      (first ?? content)?.focus();
    });

  return (
    <div className="slim-nav-rail">
      {/* Retro 3D App Logo */}
      <div className="app-title" style={{ paddingBottom: 20 }}>
        T-Insider
      </div>

      {/* Nav tabs. Plain buttons on purpose (not role="tab"): e2e tests open sections via getByRole(BUTTON, name) */}
      <div ref={groupRef} className="nav-pill-group">
        <span className="nav-guide-track" aria-hidden="true" />
        {pill && (
          <span
            className={`nav-pill${animate ? ` animate move-${pill.dir}` : ''}`}
            aria-hidden="true"
            style={{ top: pill.top, bottom: pill.bottom }}
          />
        )}
        {tabs.map((tab) => {
          const isSelected = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                if (el) buttonRefs.current.set(tab.id, el);
                else buttonRefs.current.delete(tab.id);
              }}
              aria-current={isSelected ? 'page' : undefined}
              className={`nav-button ${isSelected ? 'selected' : ''}`}
              onClick={(e) => {
                onSelectTab(tab.id);
                if (e.detail === 0) focusContent(); // Space / Enter clicks have no click count
              }}
            >
              {/* aria-hidden: the icon glyph must not become part of the button's accessible name */}
              <span className="nav-button-icon" aria-hidden="true">
                <Codicon name={tab.icon} size={14} color="inherit" />
              </span>
              <span className="nav-button-label">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
