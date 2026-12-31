import type { CodiconName } from '../components/common/Codicon';

export interface ReleaseNote {
  /** A name from CODI_MAP in components/common/Codicon.tsx. */
  icon: CodiconName;
  title: string;
  description: string;
  /** Shortcut shown as key caps, e.g. ['Ctrl', 'Tab']. */
  keys?: string[];
}

/**
 * "What's New" in the current release. When releasing, replace these entries and bump `version` in
 * splash/launcher.config.properties: the dialog then opens once, on the first launch of that version.
 * An empty list shows no dialog.
 */
export const RELEASE_NOTES: ReleaseNote[] = [
  {
    icon: 'bug',
    title: 'Always opens T-Insider',
    description: 'Fixed another project\'s dev server opening in the app window instead of T-Insider.',
  },
  {
    icon: 'target',
    title: 'See where you are',
    description: 'A focus ring in your theme\'s cursor colour follows you around the app.',
  },
  {
    icon: 'keyboard',
    title: 'Keyboard friendly',
    description: 'Cards, menus, terminal tabs, sidebar actions and colour presets all work without a mouse.',
  },
  {
    icon: 'splitVertical',
    title: 'Split in any direction',
    description: 'Open a new pane on the side you point to.',
    keys: ['Ctrl', 'Shift', 'Arrow'],
  },
  {
    icon: 'swap',
    title: 'Hop out of the terminal',
    description: 'Jump between the terminal and the tab bar.',
    keys: ['Ctrl', 'Tab'],
  },
  {
    icon: 'lock',
    title: 'Focused dialogs',
    description: 'Focus stays inside a dialog while it is open, then returns to where you were.',
  },
  {
    icon: 'compass',
    title: 'Smarter navigation',
    description: 'Pick a section in the left navigation with the keyboard and land right in it.',
  },
  {
    icon: 'rocket',
    title: 'Smoother animations',
    description: 'Tabs, split panes, the sidebar and dialogs now open and close more fluidly.',
  },
  {
    icon: 'edit',
    title: 'Temporary terminal names',
    description: 'Double-click a terminal title to rename it for now. Right-click it to restore the original name.',
  },
  {
    icon: 'copy',
    title: 'Make a Copy',
    description: 'Right-click a snippet or highlight to duplicate it.',
  },
  {
    icon: 'palette',
    title: 'Preview theme colours',
    description: 'The theme dropdown in Settings now shows each theme\'s colours before you pick it.',
  },
  {
    icon: 'bug',
    title: 'No more blank screen',
    description: 'Fixed a blank window that could appear on launch.',
  },
];
