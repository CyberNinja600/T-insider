import React from 'react';

// Codicon Unicode glyphs extracted directly from the original T-Insider JavaFX classes
export const CODI_MAP = {
  terminal: '\uEA85',
  home: '\uEB06',
  settings: '\uEAF8',
  fullscreen: '\uEB4C',
  sidebar: '\uEC02',
  sidebarHide: '\uEBF3',
  zoomIn: '\uEB81',
  zoomOut: '\uEB82',
  add: '\uEA60',
  close: '\uEAB8',
  closeAlt: '\uEA76',
  search: '\uEA6D',
  trash: '\uEA81',
  edit: '\uEA73',
  play: '\uEB2C',
  paste: '\uEB3F',
  check: '\uEAB2',
  minimize: '\uEAB0',
  maximize: '\uEAB3',
  restore: '\uEABA',
  folder: '\uEA83',
  file: '\uEAE9',
  remote: '\uEB01',
  connect: '\uEB39',
  eye: '\uEAA9',
  eyeClosed: '\uEAAA',
  splitHorizontal: '\uEA78',
  splitVertical: '\uEA79',
};

export type CodiconName = keyof typeof CODI_MAP;

interface CodiconProps {
  name?: CodiconName;
  code?: string;
  size?: number | string;
  color?: string;
  style?: React.CSSProperties;
  className?: string;
}

export const Codicon: React.FC<CodiconProps> = ({
  name,
  code,
  size = 14,
  color,
  style,
  className = '',
}) => {
  const glyph = code || (name ? CODI_MAP[name] : '');
  return (
    <span
      className={`codicon ${className}`}
      style={{
        fontSize: typeof size === 'number' ? `${size}px` : size,
        color: color || 'inherit',
        ...style,
      }}
    >
      {glyph}
    </span>
  );
};
