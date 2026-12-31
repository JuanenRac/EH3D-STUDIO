// =============================================================================
// EH3D-STUDIO - src/services/records.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What the server keeps and Studio only shows or records: the processes of pick-and-place boards (`/pnp/processes`), the results of laser material tests
 * (`/laser/material-tests`), the revisions of a project with their withdrawal (`/projects/{id}/revisions`) and the files of a Bambu Lab printer. None of it moves a machine or
 * changes a limit. An answer of another shape is refused. GPL-3.0-or-later. */
import { ApiError } from "../api";
import type { ServiceHttp } from "./http";

const MAX_ROWS = 2000;

function plain(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const word = (x: unknown, max = 200): string => (typeof x === "string" ? x.slice(0, max) : "");
const unreadable = () => new ApiError(0, "bad_response", "");
const seg = (s: string) => encodeURIComponent(s);

/** True for the answer of a server that does not have the route at all: the card is left out then. */
export function routeMissing(e: unknown): boolean {
  return e instanceof ApiError && e.status === 404 && e.code !== "unknown_record";
}

// ---- the processes of pick-and-place boards

export type PhaseState = "pending" | "going" | "done";
export interface Phase {
  name: string;
  tasks: string[];
  state: PhaseState | null;
}
export interface PnpProcess {
  id: string;
  name: string;
  job: string;
  revision: number | null;
  phases: Phase[];
  by: string;
  updated: number | null;
}

export function parseProcesses(x: unknown): PnpProcess[] {
  if (!plain(x) || !Array.isArray(x.processes)) throw unreadable();
  return x.processes.slice(0, MAX_ROWS).flatMap((p): PnpProcess[] => {
    if (!plain(p) || word(p.id) === "") return [];
    const phases = (Array.isArray(p.phases) ? p.phases : []).slice(0, 16).flatMap((f): Phase[] => {
      if (!plain(f)) return [];
      const tasks = (Array.isArray(f.tasks) ? f.tasks : []).slice(0, 16).map((t) => word(t, 80));
      return [{ name: word(f.name, 80), tasks, state: f.state === "pending" || f.state === "going" || f.state === "done" ? f.state : null }];
    });
    return [{ id: word(p.id), name: word(p.name, 80), job: word(p.job, 80), revision: num(p.revision), phases, by: word(p.by), updated: num(p.updated) }];
  });
}

export const readProcesses = async (http: ServiceHttp) => parseProcesses(await http.json<unknown>("GET", "/pnp/processes"));
export const removeProcess = (http: ServiceHttp, id: string) => http.json<unknown>("DELETE", `/pnp/processes/${seg(id)}`);

// ---- the results of the material tests of a laser

export const TEST_KINDS = ["power_speed", "interval", "kerf", "cut"] as const;
export type TestKind = (typeof TEST_KINDS)[number];

export interface MaterialTest {
  id: string;
  material: string;
  thicknessMm: number | null;
  kind: TestKind | null;
  powerPct: number | null;
  speedMmMin: number | null;
  passes: number | null;
  intervalMm: number | null;
  kerfMm: number | null;
  machine: string;
  note: string;
  by: string;
  created: number | null;
}

export function parseMaterialTests(x: unknown): MaterialTest[] {
  if (!plain(x) || !Array.isArray(x.tests)) throw unreadable();
  return x.tests.slice(0, MAX_ROWS).flatMap((t): MaterialTest[] => {
    if (!plain(t) || word(t.id) === "") return [];
    return [
      {
        id: word(t.id),
        material: word(t.material, 80),
        thicknessMm: num(t.thickness_mm),
        kind: TEST_KINDS.find((k) => k === t.kind) ?? null,
        powerPct: num(t.power_pct),
        speedMmMin: num(t.speed_mm_min),
        passes: num(t.passes),
        intervalMm: num(t.interval_mm),
        kerfMm: num(t.kerf_mm),
        machine: word(t.machine, 80),
        note: word(t.note, 500),
        by: word(t.by),
        created: num(t.created),
      },
    ];
  });
}

/** The fields of the form of a new result, as a person typed them. */
export interface TestForm {
  material: string;
  kind: TestKind;
  thickness: string;
  power: string;
  speed: string;
  passes: string;
  interval: string;
  kerf: string;
  machine: string;
  note: string;
}

export const EMPTY_TEST: TestForm = { material: "", kind: "power_speed", thickness: "", power: "", speed: "", passes: "1", interval: "", kerf: "", machine: "", note: "" };

/** A number over 0 and up to `max` as a person typed it (a comma works as the decimal point); null when it is not one. */
function over(text: string, max: number): number | null {
  const s = text.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,4})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= max ? n : null;
}

/** The body of a new result under the rules of the server, or null when a value does not fit them. */
export function testBody(f: TestForm): Record<string, unknown> | null {
  const material = f.material.trim();
  const power = over(f.power, 100);
  const speed = over(f.speed, 100000);
  const passes = over(f.passes, 100);
  if (material === "" || material.length > 80 || power === null || speed === null || passes === null || !Number.isInteger(passes)) return null;
  const body: Record<string, unknown> = { material, kind: f.kind, power_pct: power, speed_mm_min: speed, passes };
  for (const [key, text, max] of [["thickness_mm", f.thickness, 200], ["interval_mm", f.interval, 10], ["kerf_mm", f.kerf, 5]] as const) {
    if (text.trim() === "") continue;
    const n = over(text, max);
    if (n === null) return null;
    body[key] = n;
  }
  const machine = f.machine.trim();
  const note = f.note.trim();
  if (machine.length > 80 || note.length > 500) return null;
  if (machine !== "") body.machine = machine;
  if (note !== "") body.note = note;
  return body;
}

export const readMaterialTests = async (http: ServiceHttp, material = "") => parseMaterialTests(await http.json<unknown>("GET", "/laser/material-tests", { query: { material: material.trim() || undefined } }));
export const addMaterialTest = (http: ServiceHttp, body: Record<string, unknown>) => http.json<unknown>("POST", "/laser/material-tests", { json: body });
export const removeMaterialTest = (http: ServiceHttp, id: string) => http.json<unknown>("DELETE", `/laser/material-tests/${seg(id)}`);

// ---- the revisions of a project of the server

export interface Revision {
  number: number;
  artifact: string;
  by: string;
  at: number | null;
  withdrawn: { by: string; at: number | null } | null;
}

export interface Revisions {
  head: number | null;
  withdrawnCount: number;
  revisions: Revision[];
}

export function parseRevisions(x: unknown): Revisions {
  if (!plain(x) || !Array.isArray(x.revisions)) throw unreadable();
  const revisions = x.revisions.slice(0, MAX_ROWS).flatMap((r): Revision[] => {
    if (!plain(r) || num(r.number) === null) return [];
    const w = plain(r.withdrawn) ? { by: word(r.withdrawn.by), at: num(r.withdrawn.at) } : null;
    return [{ number: r.number as number, artifact: word(r.artifact_id), by: word(r.by), at: num(r.at), withdrawn: w }];
  });
  return { head: num(x.head), withdrawnCount: num(x.withdrawn_count) ?? 0, revisions };
}

export const readRevisions = async (http: ServiceHttp, project: string, withdrawn: boolean) =>
  parseRevisions(await http.json<unknown>("GET", `/projects/${seg(project)}`, { query: { withdrawn: withdrawn ? "true" : undefined } }));
export const setWithdrawn = (http: ServiceHttp, project: string, number: number, withdraw: boolean) =>
  http.json<unknown>("POST", `/projects/${seg(project)}/revisions/${number}/${withdraw ? "withdraw" : "restore"}`, { json: {} });

// ---- the files of the storage of a Bambu Lab printer (read only)

export interface PrinterFiles {
  files: { name: string; bytes: number | null }[];
  skipped: number;
  maxBytes: number | null;
}

export function parsePrinterFiles(x: unknown): PrinterFiles {
  if (!plain(x) || !Array.isArray(x.files)) throw unreadable();
  const files = x.files.slice(0, MAX_ROWS).flatMap((f) => (plain(f) && typeof f.name === "string" && f.name !== "" ? [{ name: f.name, bytes: num(f.bytes) }] : []));
  return { files, skipped: num(x.skipped) ?? 0, maxBytes: num(x.max_bytes) };
}

const filesRoute = (machine: string) => `/work/machines/${seg(machine)}/bambu/files`;

export const readPrinterFiles = async (http: ServiceHttp, machine: string) => parsePrinterFiles(await http.json<unknown>("GET", filesRoute(machine), { transfer: true }));
export const fetchPrinterFile = async (http: ServiceHttp, machine: string, name: string, maxBytes: number | null) =>
  (await http.send("GET", `${filesRoute(machine)}/${seg(name)}`, { transfer: true, maxDownload: maxBytes ?? undefined, retries: 0 })).body;
