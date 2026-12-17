// =============================================================================
// EH3D-STUDIO - src/services/laseradjust.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The live adjustment of a laser job that runs or is held (`POST /work/machines/{id}/laser/adjust`, docs/MACHINE_PLUGINS.md and docs/CLIENT_SYNC.md of EH3D-SERVER): what the machine says
 * about it (`detail.live_adjust`: whether it is on, the job, what it is set to and the bounds), the whole percents a person may type and the client of the route. The bounds are the ones
 * the server gives and nothing is sent above them; the server decides in the end (`422 laser_adjust_limit`) and its answer is what is shown. Simulator only: nothing was tried on a
 * laser or on a real controller. GPL-3.0-or-later.
 */
import { ApiError } from "../api";
import type { ServiceHttp } from "./http";

function plain(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** The lowest value the server takes for either percent, whatever the bounds say. */
export const ADJUST_FLOOR = 10;
/** The highest value the server takes for either percent, whatever the bounds say. */
export const ADJUST_CEIL = 200;

export interface Bound {
  min: number;
  max: number;
}

export interface LiveAdjust {
  /** `laser_live_adjust` is on in server.cfg. */
  enabled: boolean;
  /** The job that runs or is held on the machine, or null. */
  job: string | null;
  /** What the job is set to now (percent of what it was planned with); null when no job. */
  powerPct: number | null;
  speedPct: number | null;
  /** The bounds in force for that job; null when there is no job or the server did not say. */
  power: Bound | null;
  speed: Bound | null;
}

function bound(x: unknown): Bound | null {
  if (!plain(x)) return null;
  const min = num(x.min);
  const max = num(x.max);
  if (min === null || max === null || min > max) return null;
  return { min: Math.max(ADJUST_FLOOR, Math.ceil(min)), max: Math.min(ADJUST_CEIL, Math.floor(max)) };
}

/** `detail.live_adjust` of a laser machine; null when the machine says nothing about it (a server from before the adjustment). */
export function readLiveAdjust(detail: unknown): LiveAdjust | null {
  if (!plain(detail) || !plain(detail.live_adjust)) return null;
  const a = detail.live_adjust;
  const bounds = plain(a.bounds) ? a.bounds : null;
  const now = plain(a.now) ? a.now : null;
  return {
    enabled: a.enabled === true,
    job: typeof a.job === "string" && a.job !== "" ? a.job : null,
    powerPct: num(now?.power_pct),
    speedPct: num(now?.speed_pct),
    power: bound(bounds?.power_pct),
    speed: bound(bounds?.speed_pct),
  };
}

export type AdjustProblem = "empty" | "not_whole" | "below" | "above" | "no_bounds";

export type AdjustBody = { ok: true; body: { power_pct?: number; speed_pct?: number } } | { ok: false; field: "power" | "speed" | "both"; problem: AdjustProblem };

function whole(text: string, b: Bound): { value: number } | { problem: AdjustProblem } {
  const s = text.trim();
  if (!/^\d{1,3}$/.test(s)) return { problem: "not_whole" };
  const n = Number(s);
  if (n < b.min) return { problem: "below" };
  if (n > b.max) return { problem: "above" };
  return { value: n };
}

/** The body of the request for what a person typed: whole percents inside the bounds, one of them or both (an empty text leaves that value as it is). */
export function adjustBody(powerText: string, speedText: string, live: LiveAdjust): AdjustBody {
  const wantsPower = powerText.trim() !== "";
  const wantsSpeed = speedText.trim() !== "";
  if (!wantsPower && !wantsSpeed) return { ok: false, field: "both", problem: "empty" };
  if ((wantsPower && !live.power) || (wantsSpeed && !live.speed)) return { ok: false, field: wantsPower && !live.power ? "power" : "speed", problem: "no_bounds" };
  const body: { power_pct?: number; speed_pct?: number } = {};
  if (wantsPower) {
    const r = whole(powerText, live.power!);
    if ("problem" in r) return { ok: false, field: "power", problem: r.problem };
    body.power_pct = r.value;
  }
  if (wantsSpeed) {
    const r = whole(speedText, live.speed!);
    if ("problem" in r) return { ok: false, field: "speed", problem: r.problem };
    body.speed_pct = r.value;
  }
  return { ok: true, body };
}

export interface Adjusted {
  job: string;
  powerPct: number | null;
  speedPct: number | null;
  /** `simulator` or `controller`: where the change was applied. */
  appliedTo: string;
  power: Bound | null;
  speed: Bound | null;
}

/** Reads the answer of `POST .../laser/adjust`; null when it is not one. */
export function readAdjusted(raw: unknown): Adjusted | null {
  if (!plain(raw) || typeof raw.job !== "string") return null;
  const bounds = plain(raw.bounds) ? raw.bounds : null;
  return {
    job: raw.job,
    powerPct: num(raw.power_pct),
    speedPct: num(raw.speed_pct),
    appliedTo: typeof raw.applied_to === "string" ? raw.applied_to : "",
    power: bound(bounds?.power_pct),
    speed: bound(bounds?.speed_pct),
  };
}

export class LaserAdjustClient {
  constructor(private http: ServiceHttp) {}

  /** Asks the server to change the job that runs on the machine. The server may refuse (`laser_adjust_off`, `laser_adjust_limit`, `not_in_state`, `laser_estop_latched`). */
  adjust = async (machine: string, body: { power_pct?: number; speed_pct?: number }): Promise<Adjusted> => {
    const raw = await this.http.json<unknown>("POST", `/work/machines/${encodeURIComponent(machine)}/laser/adjust`, { json: body });
    const out = readAdjusted(raw);
    if (!out) throw new ApiError(502, "bad_response", "the answer is not an adjustment");
    return out;
  };
}
