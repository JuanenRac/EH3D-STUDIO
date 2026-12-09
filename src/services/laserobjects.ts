// =============================================================================
// EH3D-STUDIO - src/services/laserobjects.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The settings of single objects of a laser job (docs/MACHINE_PLUGINS.md and docs/CLIENT_SYNC.md of EH3D-SERVER; the contract of EH3D-PHOENIX-LASER, whose words, keys and codes these are): the
 * objects of a vector job, the five changes a person may make to one of them (power, speed, passes, mode, layer), the rules that decide before anything is sent, and the client of the two
 * routes of the laser plugin. The rules here are a copy of the ones of the server so that a change that would be refused is shown before it is sent; the server decides in the end. The
 * server only checks the changes for now: it applies nothing to a job and sends nothing to a machine. GPL-3.0-or-later.
 */
import { ApiError } from "../api";
import type { TextKey } from "../i18n";
import { ROWS } from "../texts";
import { EMBEDDED_CONTRACT } from "./embeddedcontract";
import type { ServiceHttp } from "./http";

// ---- the contract

/** The version of the section `objects` of the settings contract that Studio understands. */
export const OBJECTS_SCHEMA = "eh3d.objects.contract/1";

export interface ObjectKeySpec {
  key: string;
  kind: string;
  safety: boolean;
  write: { mode: string; stricter?: string };
  label: Record<string, string>;
  help: Record<string, string>;
}

export interface ObjectsSection {
  schema: string;
  plugin: string;
  keys: ObjectKeySpec[];
  set: ObjectKeySpec[];
  codes: string[];
}

function record(x: unknown): Record<string, unknown> | null {
  return typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
}

function specs(x: unknown): ObjectKeySpec[] | null {
  if (!Array.isArray(x)) return null;
  const out: ObjectKeySpec[] = [];
  for (const raw of x) {
    const s = record(raw);
    const write = record(s?.write);
    if (!s || !write || typeof s.key !== "string" || typeof write.mode !== "string" || !record(s.label) || !record(s.help)) return null;
    out.push({
      key: s.key,
      kind: typeof s.kind === "string" ? s.kind : "",
      safety: s.safety === true,
      write: { mode: write.mode, stricter: typeof write.stricter === "string" ? write.stricter : undefined },
      label: s.label as Record<string, string>,
      help: s.help as Record<string, string>,
    });
  }
  return out;
}

/** The section `objects` of a settings contract, or null when it is missing or is not the one Studio understands. */
export function readObjectsSection(x: unknown): ObjectsSection | null {
  const d = record(x);
  if (!d || d.schema !== OBJECTS_SCHEMA || typeof d.plugin !== "string") return null;
  const keys = specs(d.keys);
  const set = specs(d.set);
  if (!keys || !set || !Array.isArray(d.codes) || !d.codes.every((c) => typeof c === "string")) return null;
  return { schema: d.schema, plugin: d.plugin, keys, set, codes: d.codes as string[] };
}

/** The section of the copy of the contract that Studio keeps. */
export const OBJECTS: ObjectsSection | null = readObjectsSection((EMBEDDED_CONTRACT as unknown as { objects?: unknown }).objects);

// ---- the codes

/** The stable codes of the contract of the objects. A refusal of the server starts its detail with one of them. */
export const OBJ = {
  TOO_LARGE: "PHOENIX-LASER-OBJ-TOO-LARGE",
  SYNTAX: "PHOENIX-LASER-OBJ-SYNTAX",
  BAD_ID: "PHOENIX-LASER-OBJ-BAD-ID",
  BAD_KEY: "PHOENIX-LASER-OBJ-BAD-KEY",
  BAD_VALUE: "PHOENIX-LASER-OBJ-BAD-VALUE",
  DUPLICATE: "PHOENIX-LASER-OBJ-DUPLICATE",
  TOO_MANY: "PHOENIX-LASER-OBJ-TOO-MANY",
  EMPTY: "PHOENIX-LASER-OBJ-EMPTY",
  UNKNOWN_ID: "PHOENIX-LASER-OBJ-UNKNOWN-ID",
  UNKNOWN_LAYER: "PHOENIX-LASER-OBJ-UNKNOWN-LAYER",
  POWER_ABOVE_LAYER: "PHOENIX-LASER-OBJ-POWER-ABOVE-LAYER",
  SPEED_BELOW_LAYER: "PHOENIX-LASER-OBJ-SPEED-BELOW-LAYER",
  SPEED_OVER_LIMIT: "PHOENIX-LASER-OBJ-SPEED-OVER-LIMIT",
  PASSES_OVER_LIMIT: "PHOENIX-LASER-OBJ-PASSES-OVER-LIMIT",
  OVER_LIMIT: "PHOENIX-LASER-OBJ-OVER-LIMIT",
} as const;

export const OBJECT_CODES: readonly string[] = Object.values(OBJ);

const CODE_PREFIX = "PHOENIX-LASER-OBJ-";

/** The key of the text that says a code in the language of the person (`lo_code_power_above_layer`), or null for a code this Studio does not know. */
export function codeKey(code: string): TextKey | null {
  if (!code.startsWith(CODE_PREFIX)) return null;
  const key = `lo_code_${code.slice(CODE_PREFIX.length).toLowerCase().replace(/-/g, "_")}`;
  return key in ROWS ? (key as TextKey) : null;
}

/** A rule that a change breaks: its code and the identity of the object it failed for. */
export interface Refusal {
  code: string;
  object: string;
}

/** The refusal that a `422 bad_objects` of the server says: the code at the start of its detail and the first object it names between quotes. Null for any other error. */
export function refusalOf(e: unknown): Refusal | null {
  if (!(e instanceof ApiError) || e.code !== "bad_objects") return null;
  const code = /^(PHOENIX-LASER-OBJ-[A-Z-]+):/.exec(e.detail)?.[1];
  if (!code) return null;
  const object = /'([^']*)'/.exec(e.detail)?.[1] ?? "";
  return { code, object };
}

// ---- what the server says

export interface LaserObject {
  id: string;
  name: string;
  layer: string;
  strokes: number;
  length_mm: number;
}

export interface ObjectLayer {
  layer: string;
  power_pct: number;
  speed: number;
}

export interface ObjectLimits {
  max_power_pct: number;
  max_speed: number;
  max_passes: number;
  max_overrides: number;
  /** The words `on_excess` takes on this machine: `reject`, and `clamp` only when the machine brings values back. */
  on_excess: string[];
}

export interface ObjectList {
  count: number;
  digest: string;
  objects: LaserObject[];
  layers: ObjectLayer[];
  limits: ObjectLimits;
}

/** The most overrides of a job: no client may raise it. */
export const MAX_OVERRIDES = 1000;

function num(x: unknown): number | null {
  return typeof x === "number" && Number.isFinite(x) ? x : null;
}

function str(x: unknown): string {
  return typeof x === "string" ? x : "";
}

/** Reads the answer of `POST .../laser/objects`; null when it is not a list of objects. */
export function readList(raw: unknown): ObjectList | null {
  const d = record(raw);
  const limits = record(d?.limits);
  if (!d || !limits || !Array.isArray(d.objects) || !Array.isArray(d.layers)) return null;
  const objects: LaserObject[] = [];
  for (const o of d.objects) {
    const r = record(o);
    if (!r || typeof r.id !== "string" || r.id === "") return null;
    objects.push({ id: r.id, name: str(r.name) || r.id, layer: str(r.layer), strokes: num(r.strokes) ?? 1, length_mm: num(r.length_mm) ?? 0 });
  }
  const layers: ObjectLayer[] = [];
  for (const l of d.layers) {
    const r = record(l);
    const power = num(r?.power_pct);
    const speed = num(r?.speed);
    if (!r || typeof r.layer !== "string" || power === null || speed === null) return null;
    layers.push({ layer: r.layer, power_pct: power, speed });
  }
  const maxPower = num(limits.max_power_pct);
  const maxSpeed = num(limits.max_speed);
  const maxPasses = num(limits.max_passes);
  if (maxPower === null || maxSpeed === null || maxPasses === null) return null;
  const words = Array.isArray(limits.on_excess) ? limits.on_excess.filter((w): w is string => typeof w === "string") : [];
  return {
    count: objects.length,
    digest: str(d.digest),
    objects,
    layers,
    limits: {
      max_power_pct: maxPower,
      max_speed: maxSpeed,
      max_passes: maxPasses,
      max_overrides: Math.min(MAX_OVERRIDES, num(limits.max_overrides) ?? MAX_OVERRIDES),
      on_excess: words.includes("reject") ? words : ["reject", ...words.filter((w) => w !== "clamp")],
    },
  };
}

export interface CheckedNote {
  code: string;
  object: string;
  message: string;
}

export interface Checked {
  ok: boolean;
  /** Whether the server applied the changes to a job: false for now. */
  applied: boolean;
  /** Whether the server sent them to a machine: false for now. */
  forwarded: boolean;
  count: number;
  /** Whether the list the changes were made for is the one the server has now; null when no digest was sent. */
  digestMatches: boolean | null;
  notes: CheckedNote[];
  overrides: Override[];
}

/** Reads the answer of `POST .../laser/objects/check`; null when it is not one. */
export function readChecked(raw: unknown): Checked | null {
  const d = record(raw);
  if (!d || d.ok !== true) return null;
  const notes: CheckedNote[] = [];
  for (const n of Array.isArray(d.notes) ? d.notes : []) {
    const r = record(n);
    if (r && typeof r.code === "string") notes.push({ code: r.code, object: str(r.object), message: str(r.message) });
  }
  const overrides: Override[] = [];
  for (const o of Array.isArray(d.overrides) ? d.overrides : []) {
    const r = record(o);
    if (!r || typeof r.id !== "string") continue;
    const ov: Override = { id: r.id };
    if (num(r.power) !== null) ov.power = r.power as number;
    if (num(r.speed) !== null) ov.speed = r.speed as number;
    if (num(r.passes) !== null) ov.passes = r.passes as number;
    if (typeof r.mode === "string") ov.mode = r.mode;
    if (typeof r.layer === "string") ov.layer = r.layer;
    overrides.push(ov);
  }
  return {
    ok: true,
    applied: d.applied === true,
    forwarded: d.forwarded === true,
    count: num(d.count) ?? overrides.length,
    digestMatches: typeof d.digest_matches === "boolean" ? d.digest_matches : null,
    notes,
    overrides,
  };
}

// ---- the job and the changes

export interface Drawing {
  paths: unknown[];
  operations: unknown[];
}

/** A vector job to start from: two objects on the layer `cut` and one on `mark`. */
export const EXAMPLE_DRAWING: Drawing = {
  paths: [
    { id: "logo", name: "Logo", layer: "cut", points: [[10, 10], [30, 10], [30, 30]], closed: true },
    { id: "hole", layer: "cut", points: [[15, 15], [20, 15], [20, 20]], closed: true },
    { id: "label", layer: "mark", points: [[5, 5], [25, 5]] },
  ],
  operations: [
    { layer: "cut", mode: "cut", power_pct: 30, speed: 600, passes: 1 },
    { layer: "mark", mode: "engrave", power_pct: 10, speed: 3000 },
  ],
};

export type DrawingParse = { ok: true; value: Drawing } | { ok: false; reason: "syntax" | "shape" };

/** The vector job as the person typed it: a JSON object with a list of paths and a list of operations (what else it holds stays out of the requests made here). */
export function parseDrawing(text: string): DrawingParse {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return { ok: false, reason: "syntax" };
  }
  const d = record(v);
  if (!d || !Array.isArray(d.paths) || d.paths.length === 0 || !Array.isArray(d.operations)) return { ok: false, reason: "shape" };
  return { ok: true, value: { paths: d.paths, operations: d.operations } };
}

/** What a person typed for one object: an empty text leaves what the layer says. */
export interface Edit {
  power: string;
  speed: string;
  passes: string;
  mode: string;
  layer: string;
}

export const BLANK_EDIT: Edit = { power: "", speed: "", passes: "", mode: "", layer: "" };

export function isBlank(e: Edit): boolean {
  return Object.values(e).every((v) => v.trim() === "");
}

/** One change as it is sent: the identity of the object and the keys that are given. */
export interface Override {
  id: string;
  power?: number;
  speed?: number;
  passes?: number;
  mode?: string;
  layer?: string;
}

export const MODES = ["cut", "engrave", "skip"] as const;
const SPEED_RANGE: readonly [number, number] = [1, 30000];
const MOST_PASSES = 1000;
const MOST_LAYER_CHARS = 64;

function typed(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export type OverrideParse = { ok: true; value: Override | null } | { ok: false; refusal: Refusal };

/** The change a person typed for an object: null when nothing was typed, a refusal with `PHOENIX-LASER-OBJ-BAD-VALUE` for a value that is not a number, a mode or a layer name in its range. */
export function toOverride(id: string, e: Edit): OverrideParse {
  const bad: OverrideParse = { ok: false, refusal: { code: OBJ.BAD_VALUE, object: id } };
  if (isBlank(e)) return { ok: true, value: null };
  const out: Override = { id };
  if (e.power.trim() !== "") {
    const n = typed(e.power);
    if (n === null || !(n > 0 && n <= 100)) return bad;
    out.power = n;
  }
  if (e.speed.trim() !== "") {
    const n = typed(e.speed);
    if (n === null || n < SPEED_RANGE[0] || n > SPEED_RANGE[1]) return bad;
    out.speed = n;
  }
  if (e.passes.trim() !== "") {
    const n = typed(e.passes);
    if (n === null || !Number.isInteger(n) || n < 1 || n > MOST_PASSES) return bad;
    out.passes = n;
  }
  if (e.mode.trim() !== "") {
    const m = e.mode.trim().toLowerCase();
    if (!(MODES as readonly string[]).includes(m)) return bad;
    out.mode = m;
  }
  if (e.layer.trim() !== "") {
    const l = e.layer.trim().toLowerCase();
    // no control character and no comma, as the server says
    // eslint-disable-next-line no-control-regex
    if (l.length > MOST_LAYER_CHARS || /[\u0000-\u001f\u007f,]/.test(l)) return bad;
    out.layer = l;
  }
  return { ok: true, value: out };
}

/** The most changes a request may hold: what the machine says, never over 1000, and what the person typed when it is lower (a client only lowers the limit). */
export function hardenedMax(limit: number, typedText: string): number {
  const ceiling = Math.min(MAX_OVERRIDES, Math.max(1, Math.floor(limit)));
  const n = typed(typedText);
  if (n === null || !Number.isFinite(n)) return ceiling;
  return Math.min(ceiling, Math.max(1, Math.floor(n)));
}

/** `on_excess` that Studio sends: `clamp` only when the person chose it and the machine takes it, `reject` otherwise. */
export function allowedExcess(limits: ObjectLimits, chosen: string): "reject" | "clamp" {
  return chosen === "clamp" && limits.on_excess.includes("clamp") ? "clamp" : "reject";
}

export interface Preview {
  /** The first rule that the changes break (the one the server would tell), or null. */
  first: Refusal | null;
  /** What would be brought back to a limit when `on_excess` is `clamp`. */
  notes: Refusal[];
  /** The changes that were typed, in the order of the objects. */
  overrides: Override[];
}

const EPS = 1e-9;

/**
 * What the rules of the server would say about the changes typed for the objects of a list, before anything is sent: the same rules in the same order (a value that does not read, too many
 * changes, an object or a layer that is not there, then power over the layer or the machine, speed over the machine or under the layer, passes over the machine). With `clamp` an excess is a
 * note and the value is brought back; what no value can bring back is still a refusal.
 */
export function previewRules(list: ObjectList, edits: Record<string, Edit>, onExcess: "reject" | "clamp", maxOverrides: number = MAX_OVERRIDES): Preview {
  const overrides: Override[] = [];
  const notes: Refusal[] = [];
  const most = hardenedMax(Math.min(list.limits.max_overrides, maxOverrides), "");
  for (const o of list.objects) {
    const parsed = toOverride(o.id, edits[o.id] ?? BLANK_EDIT);
    if (!parsed.ok) return { first: parsed.refusal, notes, overrides };
    if (parsed.value === null) continue;
    if (overrides.length >= most) return { first: { code: OBJ.TOO_MANY, object: o.id }, notes, overrides };
    overrides.push(parsed.value);
  }
  const layers = new Map<string, ObjectLayer>(list.layers.map((l): [string, ObjectLayer] => [l.layer.toLowerCase(), l]));
  const byId = new Map<string, LaserObject>(list.objects.map((o): [string, LaserObject] => [o.id, o]));
  for (const ov of overrides) {
    if (ov.layer !== undefined && !layers.has(ov.layer)) return { first: { code: OBJ.UNKNOWN_LAYER, object: ov.id }, notes, overrides };
  }
  const lim = list.limits;
  for (const ov of overrides) {
    const object = byId.get(ov.id);
    if (!object) return { first: { code: OBJ.UNKNOWN_ID, object: ov.id }, notes, overrides };
    const base = layers.get(ov.layer ?? object.layer.toLowerCase());
    const refuse = (code: string): Preview => ({ first: { code, object: ov.id }, notes, overrides });
    let power = ov.power;
    let speed = ov.speed;
    let passes = ov.passes;
    if (power !== undefined) {
      if (!base) return refuse(OBJ.UNKNOWN_LAYER);
      const ceiling = Math.min(base.power_pct, lim.max_power_pct);
      if (power > ceiling + EPS) {
        if (onExcess === "reject") return refuse(OBJ.POWER_ABOVE_LAYER);
        notes.push({ code: OBJ.POWER_ABOVE_LAYER, object: ov.id });
        power = ceiling;
      }
    }
    if (speed !== undefined) {
      if (!base) return refuse(OBJ.UNKNOWN_LAYER);
      if (speed > lim.max_speed + EPS) {
        if (onExcess === "reject") return refuse(OBJ.SPEED_OVER_LIMIT);
        notes.push({ code: OBJ.SPEED_OVER_LIMIT, object: ov.id });
        speed = lim.max_speed;
      } else if (speed < base.speed - EPS) {
        if (onExcess === "reject") return refuse(OBJ.SPEED_BELOW_LAYER);
        notes.push({ code: OBJ.SPEED_BELOW_LAYER, object: ov.id });
        speed = base.speed;
      }
    }
    if (passes !== undefined && passes > lim.max_passes) {
      if (onExcess === "reject") return refuse(OBJ.PASSES_OVER_LIMIT);
      notes.push({ code: OBJ.PASSES_OVER_LIMIT, object: ov.id });
      passes = lim.max_passes;
    }
    const over = (power !== undefined && power > lim.max_power_pct + EPS) || (speed !== undefined && speed > lim.max_speed + EPS) || (passes !== undefined && passes > lim.max_passes);
    if (over && ov.mode !== "skip") return refuse(OBJ.OVER_LIMIT);
  }
  return { first: null, notes, overrides };
}

/** The request the check route takes: the job, the changes, `on_excess` (only when it is not the default), the most changes (only when lowered) and the digest of the list they were made for. */
export function checkBody(drawing: Drawing, list: ObjectList, preview: Preview, onExcess: "reject" | "clamp", typedMax: string): Record<string, unknown> {
  const body: Record<string, unknown> = { paths: drawing.paths, operations: drawing.operations, overrides: preview.overrides, digest: list.digest };
  if (onExcess === "clamp") body.on_excess = "clamp";
  const most = hardenedMax(list.limits.max_overrides, typedMax);
  if (most < list.limits.max_overrides) body.max_overrides = most;
  return body;
}

// ---- the routes

export class LaserObjectsClient {
  constructor(private http: ServiceHttp) {}

  /** The objects of a vector job, with the layers its operations give and the limits of the machine. */
  list = async (machine: string, drawing: Drawing): Promise<ObjectList> => {
    const raw = await this.http.json<unknown>("POST", `/work/machines/${encodeURIComponent(machine)}/laser/objects`, { json: drawing });
    const list = readList(raw);
    if (!list) throw new ApiError(502, "bad_response", "the answer is not a list of objects");
    return list;
  };

  /** Asks the server to check the changes against the job and the machine. A broken rule is a `422 bad_objects` (see `refusalOf`). Nothing is applied to a job and nothing is sent to a machine. */
  check = async (machine: string, body: Record<string, unknown>): Promise<Checked> => {
    const raw = await this.http.json<unknown>("POST", `/work/machines/${encodeURIComponent(machine)}/laser/objects/check`, { json: body });
    const checked = readChecked(raw);
    if (!checked) throw new ApiError(502, "bad_response", "the answer is not a check of the changes");
    return checked;
  };
}
