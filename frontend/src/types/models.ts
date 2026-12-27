export interface HostProfile {
  id: string;
  name: string;
  username: string;
  /** Only sent to the backend when the user types a new one; the backend never returns it. */
  password?: string;
  /** True when a password is saved on the backend (the password itself is never sent to the UI). */
  hasPassword?: boolean;
  /** Ask the backend to delete the saved password. */
  clearPassword?: boolean;
  ip?: string;
  port?: number;
  keyPath?: string;
  url?: string;
}

export interface Snippet {
  id: string;
  title: string;
  code: string;
  packageId?: string;
  // Optional aliases for compatibility
  name?: string;
  command?: string;
}

export interface SnippetPackage {
  id: string;
  name: string;
}

export interface WordHighlight {
  id: string;
  name?: string;
  word: string;
  colorHex: string;
  caseInsensitive: boolean;
  regex: boolean;
  packageId?: string;
}

export interface HighlightPackage {
  id: string;
  name: string;
}

export interface TerminalTheme {
  name: string;
  background: string;
  foreground: string;
  cursor: string;
  selection: string;
  ansiColors?: string[];
  colors?: Record<string, string>;
}

export interface ShellInfo {
  id: string;
  name: string;
  type: string;
  path?: string;
}

