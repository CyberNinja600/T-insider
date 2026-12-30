import React from 'react';

// Codicon Unicode glyphs (codicon.ttf)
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
  trash: '\uEA81',
  edit: '\uEA73',
  play: '\uEAD3',
  paste: '\uEAC0',
  minimize: '\uEABA',
  maximize: '\uEAB9',
  restore: '\uEABB',
  folder: '\uEA83',
  file: '\uEAE9',
  remote: '\uEB01',
  connect: '\uEB39',
  splitHorizontal: '\uEB57',
  splitVertical: '\uEB56',
  save: '\uEB4B',
  fullscreenExit: '\uEB4D',
  chevronDown: '\uEAB4',
  chevronUp: '\uEAB7',
  caseSensitive: '\uEAB1',
  reset: '\uEAE2',
  editAlt: '\uEC68',
  copy: '\uEBCC',
  gripper: '\uEB04',
  sparkle: '\uEC10',
  rocket: '\uEB44',
  palette: '\uEB5C',
  target: '\uEBF8',
  keyboard: '\uEA65',
  swap: '\uEBCB',
  lock: '\uEA75',
  compass: '\uEBD5',
  bug: '\uEAAF',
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
