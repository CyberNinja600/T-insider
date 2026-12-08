import {
  HostProfile,
  Snippet,
  SnippetPackage,
  WordHighlight,
  HighlightPackage,
  TerminalTheme,
  ShellInfo,
  SessionInfo,
  BackendStatus,
} from '../types/models';

const API_BASE = '/api';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  return res.json();
}

export const api = {
  getStatus: () => fetchJson<BackendStatus>('/status'),
  getShells: () => fetchJson<ShellInfo[]>('/shells'),
  getSessions: () => fetchJson<SessionInfo[]>('/sessions'),
  closeSession: (id: string) => fetchJson<{ success: boolean; id: string }>(`/sessions/${id}`, { method: 'DELETE' }),

  // Hosts
  getHosts: () => fetchJson<HostProfile[]>('/hosts'),
  saveHost: (host: HostProfile) => fetchJson<HostProfile>('/hosts', { method: 'POST', body: JSON.stringify(host) }),
  deleteHost: (id: string) => fetchJson<{ success: boolean; id: string }>(`/hosts/${id}`, { method: 'DELETE' }),

  // Snippets
  getSnippets: () => fetchJson<Snippet[]>('/snippets'),
  saveSnippet: (snippet: Snippet) => fetchJson<Snippet>('/snippets', { method: 'POST', body: JSON.stringify(snippet) }),
  deleteSnippet: (id: string) => fetchJson<{ success: boolean; id: string }>(`/snippets/${id}`, { method: 'DELETE' }),

  // Snippet Packages
  getPackages: () => fetchJson<SnippetPackage[]>('/packages'),
  savePackage: (pkg: SnippetPackage) => fetchJson<SnippetPackage>('/packages', { method: 'POST', body: JSON.stringify(pkg) }),
  deletePackage: (id: string) => fetchJson<{ success: boolean; id: string }>(`/packages/${id}`, { method: 'DELETE' }),

  // Word Highlights
  getHighlights: () => fetchJson<WordHighlight[]>('/highlights'),
  saveHighlight: (hl: WordHighlight) => fetchJson<WordHighlight>('/highlights', { method: 'POST', body: JSON.stringify(hl) }),
  deleteHighlight: (id: string) => fetchJson<{ success: boolean; id: string }>(`/highlights/${id}`, { method: 'DELETE' }),

  // Highlight Packages
  getHighlightPackages: () => fetchJson<HighlightPackage[]>('/highlight-packages'),
  saveHighlightPackage: (pkg: HighlightPackage) => fetchJson<HighlightPackage>('/highlight-packages', { method: 'POST', body: JSON.stringify(pkg) }),
  deleteHighlightPackage: (id: string) => fetchJson<{ success: boolean; id: string }>(`/highlight-packages/${id}`, { method: 'DELETE' }),

  // Themes & Settings
  getThemes: () => fetchJson<TerminalTheme[]>('/themes'),
  getSettings: () => fetchJson<Record<string, string>>('/settings'),
  saveSettings: (settings: Record<string, string>) => fetchJson<Record<string, string>>('/settings', { method: 'POST', body: JSON.stringify(settings) }),
};
