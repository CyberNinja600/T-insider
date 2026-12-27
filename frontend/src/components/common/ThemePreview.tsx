import React from 'react';
import { TerminalTheme } from '../../types/models';

/**
 * Colour swatches of a theme: selection, cursor, text and background colour boxes (hover a box for its value).
 * Renders no text nodes, so dropdown labels / tests that match on the theme name are unaffected.
 */
export const ThemePreview: React.FC<{ theme: TerminalTheme }> = ({ theme }) => {
  const swatches: { name: string; color: string }[] = [
    { name: 'Selection', color: theme.selection },
    { name: 'Cursor', color: theme.cursor },
    { name: 'Text', color: theme.foreground },
    { name: 'Background', color: theme.background },
  ];
  return (
    <span className="theme-preview" aria-hidden="true">
      {swatches.map((s) => (
        <span key={s.name} className="theme-preview-swatch" title={`${s.name} ${s.color}`} style={{ backgroundColor: s.color }} />
      ))}
    </span>
  );
};
