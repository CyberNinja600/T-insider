import { HighlightPackage } from '../types/models';

/** Built-in highlight package / highlights (mirrors StorageManager.java DEFAULT_PACKAGE / DEFAULT_HIGHLIGHTS). */
export const DEFAULT_PACKAGE_ID = 'f5e18c03-9b15-4855-b39a-fa8892dad35f';

const DEFAULT_HIGHLIGHT_IDS = new Set([
  '676135c5-4714-46e8-8792-7af62181095e',
  'df445c6d-72f6-4083-b9ed-7313a452007f',
  'bbddfd51-72f7-4430-b58c-3783bf1f0782',
  'b6751afd-bf76-49ca-9513-ee013c322448',
  'b917d8cf-6367-42bd-83d2-aec058c10720',
]);

export const isDefaultHighlight = (id?: string): boolean => !!id && DEFAULT_HIGHLIGHT_IDS.has(id);

export const isDefaultPackage = (pkg: Pick<HighlightPackage, 'id' | 'name'>): boolean =>
  pkg.id === DEFAULT_PACKAGE_ID || (pkg.name || '').trim().toLowerCase() === 'default';
