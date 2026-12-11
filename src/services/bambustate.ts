// =============================================================================
// EH3D-STUDIO - src/services/bambustate.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The state of a machine of the plugin `bambu` (`GET /work/machines/{id}/state`, document `eh3d.bambu.state/1` of docs/MACHINE_PLUGINS.md of EH3D-SERVER). What the printer did not
 * say is kept as null, never as zero, and nothing in the answer is trusted: a field of the wrong kind is dropped and a list is cut. Reading only. GPL-3.0-or-later.
 */
import type { ServiceHttp } from "./http";
import { PRINTER_STATES } from "./printers";
import type { PrinterState } from "./printers";

export const BAMBU_STATE_SCHEMA = "eh3d.bambu.state/1";
/** Studio never asks again sooner than this, whatever the server says (the least interval of the server). */
export const BAMBU_MIN_WAIT_S = 5;
const MAX_ROWS = 32;
const MAX_TEXT = 160;

export type BambuHealth = "ok" | "ended" | "no_report" | "source_error";
export type BambuLinkError = "lost" | "untrusted" | "refused" | "certificate_changed" | "other";
export type BambuSeverity = "error" | "warning" | "info";

export interface BambuTemperature {
  name: "nozzle" | "bed" | "chamber";
  current: number | null;
  target: number | null;
}

export interface BambuTray {
  unit: number;
  slot: number;
  material: string | null;
  brand: string | null;
  remainPct: number | null;
  active: boolean;
}

export interface BambuReading {
  state: PrinterState;
  health: BambuHealth;
  evidence: string;
  /** False: the server answered what it already had, the interval is not over. */
  fresh: boolean;
  /** Seconds since the last report of the printer; null when there was none. */
  ageS: number | null;
  waitS: number;
  linkError: BambuLinkError | null;
  temperatures: BambuTemperature[];
  job: { name: string | null; progress: number | null; layer: number | null; layers: number | null; remainingS: number | null } | null;
  fans: { part: number | null; aux: number | null; chamber: number | null };
  nozzleMm: number | null;
  wifiDbm: number | null;
  lights: { node: string; mode: string }[];
  trays: BambuTray[];
  alerts: { severity: BambuSeverity; code: string }[];
}

function plain(x: unknown): Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
}
const rows = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.slice(0, MAX_ROWS).map(plain) : []);
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const word = (x: unknown): string | null => (typeof x === "string" && x !== "" ? x.slice(0, MAX_TEXT) : null);

const LINK_ERRORS: Record<string, BambuLinkError> = {
  "bambu-link-lost": "lost",
  "bambu-link-untrusted": "untrusted",
  "bambu-link-refused": "refused",
  "bambu-certificate-changed": "certificate_changed",
};

/** The answer of the state route, or null when it is not one Studio understands. */
export function parseBambuReading(x: unknown): BambuReading | null {
  const answer = plain(x);
  const state = plain(answer.state);
  if (state.schema !== BAMBU_STATE_SCHEMA) return null;
  const stateWord = PRINTER_STATES.find((s) => s === state.state) ?? "unknown";
  const health = (["ok", "ended", "no_report", "source_error"] as const).find((h) => h === answer.health) ?? "source_error";
  const sourceError = word(plain(answer.read).source_error);
  const job = typeof state.job === "object" && state.job !== null ? plain(state.job) : null;
  const fans = plain(state.fans);
  const ams = plain(state.ams);
  const active = plain(ams.active_tray);
  const trays: BambuTray[] = [];
  for (const unit of rows(ams.units)) {
    for (const tray of rows(unit.trays)) {
      const u = num(unit.id);
      const s = num(tray.id);
      if (u === null || s === null || trays.length >= MAX_ROWS) continue;
      trays.push({ unit: u, slot: s, material: word(tray.material), brand: word(tray.brand), remainPct: num(tray.remain_pct), active: active.kind === "slot" && active.unit === u && active.slot === s });
    }
  }
  const temperatures: BambuTemperature[] = [];
  for (const t of rows(state.temperatures)) {
    const name = (["nozzle", "bed", "chamber"] as const).find((n) => n === t.name);
    if (name) temperatures.push({ name, current: num(t.current_c), target: num(t.target_c) });
  }
  const wait = num(answer.next_read_in_s);
  return {
    state: stateWord,
    health,
    evidence: word(answer.evidence) ?? "unvalidated",
    fresh: answer.fresh === true,
    ageS: num(answer.age_s),
    waitS: Math.max(BAMBU_MIN_WAIT_S, Math.ceil(wait ?? 0)),
    linkError: sourceError === null ? null : (LINK_ERRORS[sourceError] ?? "other"),
    temperatures,
    job: job && { name: word(job.name), progress: num(job.progress_pct), layer: num(job.layer), layers: num(job.layers), remainingS: num(job.remaining_s) },
    fans: { part: num(fans.part_pct), aux: num(fans.aux_pct), chamber: num(fans.chamber_pct) },
    nozzleMm: num(state.nozzle_diameter_mm),
    wifiDbm: num(state.wifi_dbm),
    lights: rows(state.lights).flatMap((l) => {
      const node = word(l.node);
      const mode = word(l.mode);
      return node && mode ? [{ node, mode }] : [];
    }),
    trays,
    alerts: rows(state.alerts).flatMap((a) => {
      const code = word(a.code);
      return code ? [{ code, severity: (["error", "warning", "info"] as const).find((s) => s === a.severity) ?? "warning" }] : [];
    }),
  };
}

export function readBambuState(http: ServiceHttp, machine: string): Promise<unknown> {
  return http.json<unknown>("GET", `/work/machines/${encodeURIComponent(machine)}/state`);
}
