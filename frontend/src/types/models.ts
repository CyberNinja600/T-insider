export interface HostProfile {
  id: string;
  name: string;
  username: string;
  password?: string;
  ip?: string;
  port?: number;
  keyPath?: string;
  url?: string;
  tags?: string[];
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

export interface SessionInfo {
  id: string;
  title: string;
  type: string;
  alive: boolean;
}

export interface BackendStatus {
  status: string;
  version: string;
  os: string;
  activeSessions: number;
}

