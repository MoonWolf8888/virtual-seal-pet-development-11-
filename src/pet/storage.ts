/**
 * Where the save lives: localStorage in a browser, or VS Code's own storage
 * when the extension injects `window.__SEAL_HOST__` into the panel.
 *
 * Includes automatic backup (`seal-cube-v1-backup`) and safe validation so
 * player data is never lost or reset during upgrades.
 */
const KEY = "seal-cube-v1";
const BACKUP_KEY = "seal-cube-v1-backup";

export type SaveData = Record<string, unknown>;

interface HostApi {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare global {
  interface Window {
    __SEAL_HOST__?: { save: SaveData | null };
    acquireVsCodeApi?: () => HostApi;
  }
}

const host = typeof window === "undefined" ? undefined : window.__SEAL_HOST__;

/** Non-null only inside the VS Code panel. */
export const hostApi: HostApi | null = host ? (window.acquireVsCodeApi?.() ?? null) : null;

function isPlainObject(val: unknown): val is SaveData {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

export function readSave(): SaveData | null {
  if (host) {
    const cached = hostApi?.getState() as SaveData | undefined;
    const candidate = cached && Number(cached.last) > Number(host.save?.last ?? 0) ? cached : host.save;
    return isPlainObject(candidate) ? candidate : null;
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isPlainObject(parsed)) return parsed;
    }
  } catch {
    /* primary save unreadable — try backup below */
  }
  return readBackupSave();
}

export function readBackupSave(): SaveData | null {
  if (host) return null;
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData) {
  if (!isPlainObject(data)) return;
  if (host) {
    host.save = data;
    hostApi?.setState(data);
    hostApi?.postMessage({ type: "save", data });
    return;
  }
  try {
    const previous = localStorage.getItem(KEY);
    if (previous) {
      localStorage.setItem(BACKUP_KEY, previous);
    }
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable */
  }
}
