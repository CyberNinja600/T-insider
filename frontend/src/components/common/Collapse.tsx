import React from 'react';

interface CollapseProps {
  open: boolean;
  children: React.ReactNode;
}

/**
 * Smooth expand / collapse. Animates grid-template-rows between 0fr and 1fr so the content's real
 * height is animated by the browser's compositor-friendly layout (no JS measuring, no jumps).
 */
export const Collapse: React.FC<CollapseProps> = ({ open, children }) => (
  <div className={`collapse-wrap${open ? ' open' : ''}`} aria-hidden={!open}>
    <div className="collapse-inner">{children}</div>
  </div>
);
