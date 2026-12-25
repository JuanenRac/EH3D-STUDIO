// =============================================================================
// EH3D-STUDIO - src/services/schedules.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The jobs scheduled for a time of day (`/work/schedules` of EH3D-SERVER). At its time the server only puts the job in the queue, held, and tells its owner: nothing starts.
 * The server takes an instant, so the local time the person writes is turned into it here, in the zone of this browser. GPL-3.0-or-later. */
import type { ServiceHttp } from "./http";

export type ScheduleState = "pending" | "firing" | "queued" | "missed" | "failed";

export interface Schedule {
  id: string;
  machine: string;
  name: string;
  by?: string;
  /** Seconds of Unix time. */
  at: number;
  zone?: string;
  state: ScheduleState;
  job?: string | null;
  /** Why nothing was queued: `late`, `interrupted`, `owner` or the code of a refusal. */
  reason?: string | null;
}

export interface ScheduleList {
  enabled: boolean;
  grace_min: number;
  items: Schedule[];
}

export interface NewSchedule {
  machine: string;
  request: unknown;
  at: number;
  zone?: string;
  name?: string;
}

export const readSchedules = (http: ServiceHttp) => http.json<ScheduleList>("GET", "/work/schedules");
export const makeSchedule = (http: ServiceHttp, body: NewSchedule) => http.json<Schedule>("POST", "/work/schedules", { json: body, transfer: true });
export const removeSchedule = (http: ServiceHttp, id: string) => http.json<unknown>("DELETE", `/work/schedules/${encodeURIComponent(id)}`);

/** The zone of this browser (`Europe/Madrid`), empty when it does not say. */
export function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
}

/**
 * The instant (seconds of Unix time) of the value of a `datetime-local` field, in the zone of this browser. Null when the value is not one or is a time that does not exist
 * there (the hour that is skipped when the clocks go forward). Of the hour that comes twice when they go back, the first one is taken.
 */
export function instantOfLocal(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  const d = new Date(year, month - 1, day, hour, minute);
  const same = d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day && d.getHours() === hour && d.getMinutes() === minute;
  return same ? d.getTime() / 1000 : null;
}
