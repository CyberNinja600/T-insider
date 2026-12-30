/**
 * "What's New" notes, newest first. When releasing, bump `version` in splash/launcher.config.properties and add
 * an entry here with the same value: the dialog then opens once, on the first launch of that version.
 * A version without an entry shows no dialog.
 */
export interface ReleaseNotes {
  version: string;
  changes: string[];
}

export const RELEASE_NOTES: ReleaseNotes[] = [
  {
    version: 'v2027.1.1',
    changes: [
      'Keyboard navigation',
      'Ctrl+Shift+Arrow splits the terminal, with the new pane on that side.',
      'Set temporary terminal name by clicking terminal name twice or clicking the pencil icon'
    ],
  },
];

/** The running version, taken from splash/launcher.config.properties at build time (see vite.config.ts). */
export const APP_VERSION = __APP_VERSION__;
