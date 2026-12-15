import { useSyncExternalStore } from 'react';

/** Where a terminal session is in its life: waiting for the backend, up, never came up, or ended. */
export type SessionStatus = 'connecting' | 'connected' | 'failed' | 'disconnected';

const statuses = new Map<string, SessionStatus>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version++;
  listeners.forEach((l) => l());
}

export function setSessionStatus(sessionId: string, status: SessionStatus): void {
  if (statuses.get(sessionId) === status) return;
  statuses.set(sessionId, status);
  emit();
}

export function getSessionStatus(sessionId: string): SessionStatus | undefined {
  return statuses.get(sessionId);
}

export function clearSessionStatus(sessionId: string): void {
  if (statuses.delete(sessionId)) emit();
}

/** Re-renders the caller whenever any session status changes. */
export function useSessionStatusVersion(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version
  );
}

/** One status for several sessions (a tab with split panes): any live pane makes the tab live. */
export function combineStatuses(sessionIds: string[]): SessionStatus {
  const all = sessionIds.map((id) => statuses.get(id) ?? 'connecting');
  if (all.includes('connected')) return 'connected';
  if (all.includes('connecting')) return 'connecting';
  if (all.includes('failed')) return 'failed';
  return 'disconnected';
}
