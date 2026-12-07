import type { Direction } from './tapeCrypto';

const STORAGE_KEY = 'tape_commit_drafts_v1';

export interface SavedSetupDraft {
  hash: string;
  pair: string;
  direction: Direction;
  entry: string;
  stopLoss: string;
  takeProfit: string;
  salt: string;
  savedAt: number;
}

function readAll(): Record<string, SavedSetupDraft> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, SavedSetupDraft>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

export function saveSetupDraft(draft: SavedSetupDraft): void {
  const map = readAll();
  map[draft.hash.toLowerCase()] = draft;
  writeAll(map);
}

export function getSetupDraft(hash?: string): SavedSetupDraft | null {
  if (!hash) return null;
  const map = readAll();
  return map[hash.toLowerCase()] || null;
}

export function removeSetupDraft(hash?: string): void {
  if (!hash) return;
  const map = readAll();
  const key = hash.toLowerCase();
  if (key in map) {
    delete map[key];
    writeAll(map);
  }
}
