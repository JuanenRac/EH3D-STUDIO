// =============================================================================
// EH3D-STUDIO - src/services/machineops.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The operations of one machine of the server that are not jobs (`/work/machines/{id}/...`, docs/MACHINE_PLUGINS.md of EH3D-SERVER): the heaters and the layer of a 3D printer, its
 * key for the programs written for Moonraker or OctoPrint, the position of a CNC machine and the feeders of a pick-and-place machine. What the server does not say is null, never
 * zero, and an answer of another shape is refused. GPL-3.0-or-later.
 */
import { ApiError } from "../api";
import type { ServiceHttp } from "./http";

const MAX_ROWS = 256;

function plain(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const word = (x: unknown): string => (typeof x === "string" ? x.slice(0, 200) : "");
const unreadable = () => new ApiError(0, "bad_response", "");

const route = (machine: string, op: string) => `/work/machines/${encodeURIComponent(machine)}/${op}`;

// ---- the heaters and the layer of a 3D printer

export type HeaterName = "hotend" | "bed" | "chamber";

export interface PrinterHeater {
  name: HeaterName;
  current: number | null;
  target: number | null;
  powerPct: number | null;
  /** The highest target the machine takes; null when the server did not say (then none is offered). */
  limit: number | null;
}

export function parseHeaters(x: unknown): PrinterHeater[] {
  if (!plain(x) || !Array.isArray(x.heaters)) throw unreadable();
  return x.heaters.slice(0, 8).flatMap((h) => {
    if (!plain(h)) return [];
    const name = (["hotend", "bed", "chamber"] as const).find((n) => n === h.name);
    return name ? [{ name, current: num(h.current_c), target: num(h.target_c), powerPct: num(h.power_pct), limit: num(h.limit_c) }] : [];
  });
}

export interface PrinterLayer {
  layer: number | null;
  layers: number | null;
  zMm: number | null;
  progress: number | null;
  etaS: number | null;
}

export function parseLayer(x: unknown): PrinterLayer {
  if (!plain(x)) throw unreadable();
  return { layer: num(x.layer), layers: num(x.layers), zMm: num(x.z_mm), progress: num(x.progress_pct), etaS: num(x.eta_s) };
}

/** A target a person typed for a heater: a number from 0 (off) to the limit of the heater, with at most one decimal; null otherwise. */
export function heaterTarget(text: string, limit: number | null): number | null {
  const s = text.trim().replace(",", ".");
  if (limit === null || !/^\d{1,4}(\.\d)?$/.test(s)) return null;
  const n = Number(s);
  return n <= limit ? n : null;
}

export const readHeaters = async (http: ServiceHttp, machine: string) => parseHeaters(await http.json<unknown>("GET", route(machine, "temperatures")));
export const readLayer = async (http: ServiceHttp, machine: string) => parseLayer(await http.json<unknown>("GET", route(machine, "layer")));
export const setHeater = (http: ServiceHttp, machine: string, heater: HeaterName, targetC: number) => http.json<unknown>("PUT", route(machine, "temperatures"), { json: { heater, target_c: targetC } });

// ---- the key of a 3D printer for the compatibility routes

export interface CompatKeyState {
  set: boolean;
  write: boolean;
}

export interface NewCompatKey {
  key: string;
  header: string;
  write: boolean;
}

export async function readCompatKey(http: ServiceHttp, machine: string): Promise<CompatKeyState> {
  const x = await http.json<unknown>("GET", route(machine, "compat/key"));
  if (!plain(x) || typeof x.set !== "boolean") throw unreadable();
  return { set: x.set, write: x.write === true };
}

/** Makes a new key (the old one stops working). The key is in this answer only: the server keeps its hash. */
export async function makeCompatKey(http: ServiceHttp, machine: string, write: boolean): Promise<NewCompatKey> {
  const x = await http.json<unknown>("POST", route(machine, "compat/key"), { json: { write } });
  if (!plain(x) || typeof x.key !== "string" || x.key === "") throw unreadable();
  return { key: x.key, header: word(x.header) || "X-Api-Key", write: x.write === true };
}

export const removeCompatKey = (http: ServiceHttp, machine: string) => http.json<unknown>("DELETE", route(machine, "compat/key"));

// ---- the position of a CNC machine

export interface Xyz {
  x: number | null;
  y: number | null;
  z: number | null;
}

export interface CncPosition {
  machine: Xyz;
  work: Xyz;
  state: string;
  spindleRpm: number | null;
  feedPct: number | null;
  rapidPct: number | null;
  spindlePct: number | null;
  latched: boolean;
}

const xyz = (x: unknown): Xyz => (plain(x) ? { x: num(x.x), y: num(x.y), z: num(x.z) } : { x: null, y: null, z: null });

export function parsePosition(x: unknown): CncPosition {
  if (!plain(x) || !plain(x.machine_mm)) throw unreadable();
  const o = plain(x.overrides) ? x.overrides : {};
  return { machine: xyz(x.machine_mm), work: xyz(x.work_mm), state: word(x.state), spindleRpm: num(x.spindle_rpm), feedPct: num(o.feed_pct), rapidPct: num(o.rapid_pct), spindlePct: num(o.spindle_pct), latched: x.latched === true };
}

export const readPosition = async (http: ServiceHttp, machine: string) => parsePosition(await http.json<unknown>("GET", route(machine, "position")));

// ---- the feeders of a pick-and-place machine

export interface Feeder {
  slot: number;
  part: string;
  count: number | null;
  empty: boolean;
}

export interface Feeders {
  slots: number;
  feeders: Feeder[];
}

export function parseFeeders(x: unknown): Feeders {
  if (!plain(x) || !Array.isArray(x.feeders) || num(x.slots) === null) throw unreadable();
  const feeders = x.feeders.slice(0, MAX_ROWS).flatMap((f) => {
    if (!plain(f)) return [];
    const slot = num(f.slot);
    return slot === null ? [] : [{ slot, part: word(f.part), count: num(f.count), empty: f.empty === true }];
  });
  return { slots: x.slots as number, feeders: feeders.sort((a, b) => a.slot - b.slot) };
}

export const readFeeders = async (http: ServiceHttp, machine: string) => parseFeeders(await http.json<unknown>("GET", route(machine, "feeders")));
export const setFeeder = async (http: ServiceHttp, machine: string, slot: number, part: string, count: number) => parseFeeders(await http.json<unknown>("PUT", route(machine, "feeders"), { json: { slot, part, count } }));
export const clearFeeder = async (http: ServiceHttp, machine: string, slot: number) => parseFeeders(await http.json<unknown>("PUT", route(machine, "feeders"), { json: { slot, clear: true } }));
