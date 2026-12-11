// =============================================================================
// EH3D-STUDIO - src/services/sharedwork.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The routes of the server that Studio did not use before and that move no machine: the layers and the findings of a Gerber job, the sharing of projects and artifacts, the
 * artifacts, the computing tasks, the small slicer and the placing of copies of a print in the queues of the free printers (a copy waits there for a person to start it). What
 * the server does not say is null or empty, never zero, and an answer of another shape is refused. Nothing here jogs a machine or fires a laser. GPL-3.0-or-later.
 */
import { ApiError } from "../api";
import type { ServiceHttp } from "./http";

const MAX_ROWS = 1000;

function plain(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const word = (x: unknown, max = 200): string => (typeof x === "string" ? x.slice(0, max) : "");
const unreadable = () => new ApiError(0, "bad_response", "");
const seg = (s: string) => encodeURIComponent(s);

// ---- the layers and the findings of a Gerber job

export interface GerberLayer {
  name: string;
  func: string;
  units: string;
  format: string;
  tracks: number | null;
  flashes: number | null;
  regions: number | null;
  holes: number | null;
  widthMm: number | null;
  heightMm: number | null;
}

export interface GerberLayers {
  job: string;
  kind: string;
  layers: GerberLayer[];
  board: { widthMm: number | null; heightMm: number | null } | null;
}

export function parseGerberLayers(x: unknown): GerberLayers {
  if (!plain(x) || !Array.isArray(x.layers)) throw unreadable();
  const layers = x.layers.slice(0, MAX_ROWS).flatMap((l): GerberLayer[] => {
    if (!plain(l)) return [];
    const box = plain(l.bbox_mm) ? l.bbox_mm : null;
    const w = box && num(box.max_x) !== null && num(box.min_x) !== null ? +((box.max_x as number) - (box.min_x as number)).toFixed(2) : null;
    const h = box && num(box.max_y) !== null && num(box.min_y) !== null ? +((box.max_y as number) - (box.min_y as number)).toFixed(2) : null;
    // a count is a number; a list (the holes are one in some answers) counts by its length
    const count = (v: unknown) => (Array.isArray(v) ? v.length : num(v));
    return [{ name: word(l.name), func: word(l.function), units: word(l.units, 20), format: word(l.format, 40), tracks: count(l.tracks), flashes: count(l.flashes), regions: count(l.regions), holes: count(l.holes), widthMm: w, heightMm: h }];
  });
  const b = plain(x.board) ? x.board : null;
  return { job: word(x.job), kind: word(x.kind, 20), layers, board: b ? { widthMm: num(b.width_mm), heightMm: num(b.height_mm) } : null };
}

export type FindingSeverity = "error" | "warning";

export interface GerberFinding {
  rule: string;
  severity: FindingSeverity | "";
  layer: string;
  x: number | null;
  y: number | null;
  value: number | null;
  limit: number | null;
  message: string;
}

export interface GerberFindings {
  findings: GerberFinding[];
  matched: number;
  offset: number;
  limit: number;
  more: boolean;
  verdict: "pass" | "fail" | null;
  total: number | null;
  truncated: boolean;
}

export function parseGerberFindings(x: unknown): GerberFindings {
  if (!plain(x) || !Array.isArray(x.findings)) throw unreadable();
  const findings = x.findings.slice(0, MAX_ROWS).flatMap((f): GerberFinding[] => {
    if (!plain(f)) return [];
    const severity = f.severity === "error" || f.severity === "warning" ? f.severity : "";
    return [{ rule: word(f.rule, 60), severity, layer: word(f.layer), x: num(f.x), y: num(f.y), value: num(f.value), limit: num(f.limit), message: word(f.message, 400) }];
  });
  return {
    findings,
    matched: num(x.matched) ?? findings.length,
    offset: num(x.offset) ?? 0,
    limit: num(x.limit) ?? findings.length,
    more: x.more === true,
    verdict: x.verdict === "pass" || x.verdict === "fail" ? x.verdict : null,
    total: num(x.findings_total),
    truncated: x.truncated === true,
  };
}

export interface FindingsQuery {
  severity?: FindingSeverity | "";
  rule?: string;
  layer?: string;
  limit?: number;
  offset?: number;
}

export const GERBER_PAGE = 100;

export const readGerberLayers = async (http: ServiceHttp, job: string) => parseGerberLayers(await http.json<unknown>("GET", `/work/jobs/${seg(job)}/layers`));
export const readGerberFindings = async (http: ServiceHttp, job: string, q: FindingsQuery = {}) =>
  parseGerberFindings(await http.json<unknown>("GET", `/work/jobs/${seg(job)}/findings`, { query: { severity: q.severity || undefined, rule: q.rule || undefined, layer: q.layer || undefined, limit: q.limit ?? GERBER_PAGE, offset: q.offset ?? 0 } }));

// ---- the sharing of projects and artifacts

export type ShareAccess = "read" | "write";
export type ShareWhat = "projects" | "artifacts";

export interface Share {
  who: string;
  access: ShareAccess;
}

export function parseShares(x: unknown): Share[] {
  if (!Array.isArray(x)) throw unreadable();
  return x.slice(0, MAX_ROWS).flatMap((s): Share[] => (plain(s) && word(s.who) !== "" ? [{ who: word(s.who), access: s.access === "write" ? "write" : "read" }] : []));
}

/** What a person typed to say who gets the sharing: a user name, or `token:<id>` for a program's token; null when it is neither. */
export function shareTarget(text: string): { user: string } | { token: string } | null {
  const s = text.trim();
  const tok = /^token:([A-Za-z0-9_-]{1,64})$/.exec(s);
  if (tok) return { token: tok[1] };
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(s) ? { user: s } : null;
}

export interface SharedProject {
  id: string;
  name: string;
  owner: string;
  head: number | null;
  deleted: boolean;
  /** Only for the owner and the administrators: for anybody else the server leaves it out and this is null. */
  shares: Share[] | null;
}

export function parseSharedProjects(x: unknown): SharedProject[] {
  if (!Array.isArray(x)) throw unreadable();
  return x.slice(0, MAX_ROWS).flatMap((p): SharedProject[] => {
    if (!plain(p) || word(p.id) === "") return [];
    return [{ id: word(p.id), name: word(p.name, 120), owner: word(p.owner), head: num(p.head), deleted: p.deleted === true, shares: Array.isArray(p.shares) ? parseShares(p.shares) : null }];
  });
}

export const listSharedProjects = async (http: ServiceHttp) => parseSharedProjects(await http.json<unknown>("GET", "/projects"));
export const makeSharedProject = (http: ServiceHttp, name: string) => http.json<unknown>("POST", "/projects", { json: { name } });
export const listShares = async (http: ServiceHttp, what: ShareWhat, id: string) => parseShares(await http.json<unknown>("GET", `/${what}/${seg(id)}/shares`));
export const addShare = (http: ServiceHttp, what: ShareWhat, id: string, target: { user: string } | { token: string }, access: ShareAccess) => http.json<unknown>("POST", `/${what}/${seg(id)}/shares`, { json: { ...target, access } });
export const removeShare = (http: ServiceHttp, what: ShareWhat, id: string, who: string) => http.json<unknown>("DELETE", `/${what}/${seg(id)}/shares/${seg(who)}`);

// ---- the artifacts

export interface ArtifactInfo {
  id: string;
  name: string;
  format: string;
  size: number | null;
  owner: string;
  resultType: string;
  retention: string;
}

export function parseArtifacts(x: unknown): ArtifactInfo[] {
  if (!Array.isArray(x)) throw unreadable();
  return x.slice(0, MAX_ROWS).flatMap((a): ArtifactInfo[] => {
    if (!plain(a) || word(a.artifact_id) === "") return [];
    return [{ id: word(a.artifact_id), name: word(a.name, 120), format: word(a.format, 80), size: num(a.size), owner: word(a.owner), resultType: word(a.result_type, 4), retention: word(a.retention, 40) }];
  });
}

export const listArtifacts = async (http: ServiceHttp, q: { format?: string; resultType?: string } = {}) => parseArtifacts(await http.json<unknown>("GET", "/artifacts", { query: { format: q.format, result_type: q.resultType } }));
export const removeArtifact = (http: ServiceHttp, id: string) => http.json<unknown>("DELETE", `/artifacts/${seg(id)}`);

// ---- the computing tasks (they never touch a machine)

export type TaskState = "queued" | "running" | "done" | "failed" | "cancelled";
export const TASK_STATES: readonly TaskState[] = ["queued", "running", "done", "failed", "cancelled"];
export const TASK_ACTIVE: readonly TaskState[] = ["queued", "running"];

export interface TaskInfo {
  id: string;
  kind: string;
  name: string;
  owner: string;
  state: TaskState;
  created: number | null;
  progressDone: number | null;
  progressTotal: number | null;
  message: string;
}

export function parseTasks(x: unknown): TaskInfo[] {
  if (!Array.isArray(x)) throw unreadable();
  return x.slice(0, MAX_ROWS).flatMap((t): TaskInfo[] => {
    if (!plain(t) || word(t.id) === "") return [];
    const state = TASK_STATES.find((s) => s === t.state);
    if (!state) return [];
    const p = plain(t.progress) ? t.progress : null;
    return [{ id: word(t.id), kind: word(t.kind, 60), name: word(t.name, 120), owner: word(t.owner), state, created: num(t.created), progressDone: p ? num(p.done) : null, progressTotal: p ? num(p.total) : null, message: word(t.message, 400) }];
  });
}

export interface TaskKind {
  kind: string;
  available: boolean;
  version: string;
}

export function parseTaskKinds(x: unknown): TaskKind[] {
  if (!plain(x) || !Array.isArray(x.kinds)) throw unreadable();
  return x.kinds.slice(0, 64).flatMap((k): TaskKind[] => (plain(k) && word(k.kind, 60) !== "" ? [{ kind: word(k.kind, 60), available: k.available === true, version: word(k.version, 40) }] : []));
}

export const listTasks = async (http: ServiceHttp, q: { state?: string; kind?: string } = {}) => parseTasks(await http.json<unknown>("GET", "/tasks", { query: { state: q.state, kind: q.kind } }));
export const readTaskKinds = async (http: ServiceHttp) => parseTaskKinds(await http.json<unknown>("GET", "/tasks/kinds"));
export const cancelTask = (http: ServiceHttp, id: string) => http.json<unknown>("POST", `/tasks/${seg(id)}/cancel`);
export const removeTask = (http: ServiceHttp, id: string) => http.json<unknown>("DELETE", `/tasks/${seg(id)}`);

export interface NewTaskInput {
  kind: string;
  name: string;
  /** The text of a JSON object ("" for none). */
  params: string;
  project: string;
}

export type NewTaskCheck = { ok: true; body: Record<string, unknown> } | { ok: false; reason: "kind" | "name" | "params" | "project" };

/** The body of a new task from what a person typed, or the first thing that is wrong with it (the limits are the ones of the contract: a name of 1 to 80 characters). */
export function checkNewTask(input: NewTaskInput): NewTaskCheck {
  const kind = input.kind.trim();
  if (!/^[a-z0-9][a-z0-9_.-]{0,59}$/.test(kind)) return { ok: false, reason: "kind" };
  const name = input.name.trim();
  if (name.length > 80) return { ok: false, reason: "name" };
  const body: Record<string, unknown> = { kind };
  if (name !== "") body.name = name;
  if (input.params.trim() !== "") {
    let v: unknown;
    try {
      v = JSON.parse(input.params);
    } catch {
      return { ok: false, reason: "params" };
    }
    if (!plain(v)) return { ok: false, reason: "params" };
    body.params = v;
  }
  const project = input.project.trim();
  if (project !== "") {
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(project)) return { ok: false, reason: "project" };
    body.project = project;
  }
  return { ok: true, body };
}

/** One key per attempt, so a click that is repeated by a slow network makes one task: the server answers the same one (`idempotency_conflict` when the request differs). */
export function idempotencyKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `studio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const makeTask = (http: ServiceHttp, body: Record<string, unknown>, key: string) => http.json<unknown>("POST", "/tasks", { json: { ...body, idempotency_key: key } });

// ---- the small slicer of the server (it only makes a program: nothing moves)

export const SLICE_MAX_MESH_BYTES = 24 * 1024 * 1024;
export const SLICE_EXTENSIONS = [".stl", ".3mf"] as const;

export function sliceFileOk(name: string, size: number): "ok" | "kind" | "size" | "empty" {
  const n = name.toLowerCase();
  if (!SLICE_EXTENSIONS.some((e) => n.endsWith(e))) return "kind";
  if (size <= 0) return "empty";
  return size <= SLICE_MAX_MESH_BYTES ? "ok" : "size";
}

export interface SliceInput {
  /** The bytes of the file (base64), or the id of an artifact that holds it. */
  base64?: string;
  artifact?: string;
  machine: string;
  layerMm?: number | null;
  infillPct?: number | null;
  keep: boolean;
  artifactName?: string;
}

/** A number the person typed between a minimum and a maximum, with at most three decimals; null when it is not one. */
export function boundedNumber(text: string, min: number, max: number): number | null {
  const s = text.trim().replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,3})?$/.test(s)) return null;
  const n = Number(s);
  return n >= min && n <= max ? n : null;
}

export function sliceBody(input: SliceInput): Record<string, unknown> {
  const profile: Record<string, unknown> = { machine: input.machine };
  if (input.layerMm != null) profile.layer_mm = input.layerMm;
  if (input.infillPct != null) profile.infill_pct = input.infillPct;
  const body: Record<string, unknown> = { mesh: input.artifact ? { artifact: input.artifact } : { base64: input.base64 ?? "" }, profile, engine: "builtin", output: input.keep ? "artifact" : "view", format: "gcode" };
  if (input.keep && input.artifactName) body.artifact_name = input.artifactName.slice(0, 120);
  return body;
}

export interface SliceOutcome {
  engine: string;
  layers: number | null;
  estimateS: number | null;
  filamentMm: number | null;
  openLayers: number | null;
  gcode: string | null;
  artifactId: string | null;
}

export function parseSlice(x: unknown): SliceOutcome {
  if (!plain(x)) throw unreadable();
  const a = plain(x.artifact) ? x.artifact : null;
  return {
    engine: word(x.engine, 40),
    layers: num(x.layers),
    estimateS: num(x.estimate_s),
    filamentMm: num(x.filament_mm),
    openLayers: num(x.open_layers),
    gcode: typeof x.gcode === "string" ? x.gcode : null,
    artifactId: a ? word(a.artifact_id) || word(a.id) || null : null,
  };
}

export const sliceMesh = async (http: ServiceHttp, input: SliceInput) => parseSlice(await http.json<unknown>("POST", "/slice", { json: sliceBody(input), transfer: true }));

/** The bytes of a file as base64, in pieces so that a large file does not overflow the arguments of a call. */
export function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

// ---- copies of a print placed in the queues of the free printers

export const FARM_MAX_COPIES = 16;

export type FarmCheck = { ok: true; body: Record<string, unknown> } | { ok: false; reason: "request" | "copies" | "name" | "machines" };

/** The body of the request to place copies, or what is wrong with it. `machines` empty lets the server choose among all the printers. */
export function checkFarm(input: { request: string; copies: string; name: string; machines: readonly string[] }): FarmCheck {
  let req: unknown;
  try {
    req = JSON.parse(input.request);
  } catch {
    return { ok: false, reason: "request" };
  }
  if (!plain(req)) return { ok: false, reason: "request" };
  const copies = Number(input.copies.trim() === "" ? "1" : input.copies.trim());
  if (!Number.isInteger(copies) || copies < 1 || copies > FARM_MAX_COPIES) return { ok: false, reason: "copies" };
  const name = input.name.trim();
  if (name.length > 80) return { ok: false, reason: "name" };
  if (input.machines.some((m) => !/^[a-z0-9][a-z0-9-]{0,31}$/.test(m))) return { ok: false, reason: "machines" };
  const body: Record<string, unknown> = { request: req, copies };
  if (name !== "") body.name = name;
  if (input.machines.length > 0) body.machines = [...input.machines];
  return { ok: true, body };
}

export interface FarmPlaced {
  jobId: string;
  machine: string;
}

export interface FarmTried {
  machine: string;
  code: string;
  reason: string;
}

export interface FarmResult {
  placed: FarmPlaced[];
  unplaced: number;
  tried: FarmTried[];
  confirm: string;
}

export function parseFarm(x: unknown): FarmResult {
  if (!plain(x) || !Array.isArray(x.jobs)) throw unreadable();
  const placed = x.jobs.slice(0, 64).flatMap((j): FarmPlaced[] => (plain(j) && word(j.id) !== "" ? [{ jobId: word(j.id), machine: word(j.machine, 40) }] : []));
  const tried = (Array.isArray(x.tried) ? x.tried : []).slice(0, 64).flatMap((t): FarmTried[] => (plain(t) ? [{ machine: word(t.machine, 40), code: word(t.code, 60) || word(t.error, 60), reason: word(t.reason, 300) || word(t.detail, 300) }] : []));
  return { placed, unplaced: num(x.unplaced) ?? 0, tried, confirm: word(x.confirm, 300) };
}

export const placeFarm = async (http: ServiceHttp, body: Record<string, unknown>) => parseFarm(await http.json<unknown>("POST", "/work/farm/jobs", { json: body }));
