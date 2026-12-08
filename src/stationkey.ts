/* EH3D-STUDIO - the key of the station this computer is (`eh3dst_...`): an administrator registers the computer with the server (`POST /auth/stations`), the key is
 * shown once and kept here, in the localStorage of this browser, and every sign-in of this browser sends it as `station_key`. The server then knows the login is made at
 * a station of the workshop, not on a phone, whatever application the client says it is. A browser that keeps nothing simply signs in without it.
 * Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
 * GPL-3.0-or-later - see LICENSE
 */
import type { TokenStore } from "./tokenstore";

/** The one key the station key is kept under. */
export const STATION_KEY = "eh3d-studio.station-key";

/** The prefix of every key of a station the server makes. */
export const STATION_KEY_PREFIX = "eh3dst_";

function store(): TokenStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Whether `text` has the shape of a key of a station (the server checks it for real). */
export function looksLikeStationKey(text: string): boolean {
  return text.startsWith(STATION_KEY_PREFIX) && text.length > STATION_KEY_PREFIX.length + 8 && text.length <= 200 && /^[A-Za-z0-9_-]+$/.test(text);
}

/** The key of the station this browser keeps, or `null`. */
export function readStationKey(s: TokenStore | null = store()): string | null {
  try {
    const v = s?.getItem(STATION_KEY) ?? null;
    return v !== null && looksLikeStationKey(v) ? v : null;
  } catch {
    return null;
  }
}

/** Keeps the key of the station; false when it does not look like one or the browser keeps nothing. */
export function saveStationKey(key: string, s: TokenStore | null = store()): boolean {
  if (!looksLikeStationKey(key.trim())) return false;
  try {
    if (!s) return false;
    s.setItem(STATION_KEY, key.trim());
    return true;
  } catch {
    return false;
  }
}

/** Forgets the key of the station (the computer is no longer one, or its station was removed on the server). */
export function clearStationKey(s: TokenStore | null = store()): void {
  try {
    s?.removeItem(STATION_KEY);
  } catch {
    /* nothing kept */
  }
}
