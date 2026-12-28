// =============================================================================
// EH3D-STUDIO - src/services/fabrication.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The branches of manufacture `code`, `firmware`, `assembly`, `test` and `product` of an `.eh3d` file of the project store (`/api/v1/apps/{app}/projects/{id}/fabrication`, docs/FABRICATION.md of EH3D-SERVER):
 * the client, and what the editor decides with. The server applies the rules of the format and refuses what breaks them; `recordProblems` says the same things before anything is sent,
 * so a person is not told one refusal at a time. A record is edited in place: a member that Studio does not know is kept as it is. Studio builds, runs, programs and moves nothing.
 * GPL-3.0-or-later.
 */
import { quoteTag } from "./http";
import type { ServiceHttp } from "./http";
import { Sha256 } from "./sha256";
import { validFileName } from "./store";
import type { TextKey } from "../i18n";

export type FabBranch = "code" | "firmware" | "assembly" | "test" | "product";
/** The branches whose software has a licence inventory. */
export const INVENTORY_BRANCHES: readonly FabBranch[] = ["code", "firmware"];
export const INVENTORY_FILE = "inventory.cdx.json";

export interface Tool {
  name: string;
  version: string;
  [more: string]: unknown;
}
export interface Dependency extends Tool {
  sha256?: string;
  url?: string;
}
export interface Build {
  toolchain: Tool[];
  command: string;
  options?: string;
  dependencies?: Dependency[];
  [more: string]: unknown;
}
export interface Revision {
  vcs: string;
  commit: string;
  dirty?: boolean;
  [more: string]: unknown;
}
export interface CodeProject {
  id: string;
  name: string;
  components?: string[];
  revision?: Revision;
  build: Build;
  [more: string]: unknown;
}
export interface Image {
  id: string;
  file: string;
  kind: string;
  version: string;
  size: number;
  sha256: string;
  address?: number;
  reproducible?: boolean;
  signed_with?: string;
  [more: string]: unknown;
}
export interface Step {
  kind: string;
  image?: string;
  region?: { address: number; size: number; [more: string]: unknown };
  name?: string;
  value?: string;
  irreversible?: boolean;
  [more: string]: unknown;
}
export interface Target {
  id: string;
  component: { chip: string; reference?: string; part_number?: string; [more: string]: unknown };
  interface: string;
  images: Image[];
  steps: Step[];
  [more: string]: unknown;
}
/** A text in several languages, by the code the format uses (`en`... `pt-PT`); English is there when any is. */
export type LocalText = Record<string, string>;
/** The languages of a text of a record, English first. */
export const TEXT_LANGS = ["en", "es", "it", "de", "fr", "pt-PT", "zh", "ja"] as const;

export interface Part {
  id: string;
  name: string;
  quantity: number;
  manufacturer?: string;
  part_number?: string;
  file?: string;
  [more: string]: unknown;
}
export interface PartUse {
  id: string;
  quantity: number;
  [more: string]: unknown;
}
/** A step of `assembly` (title, text, parts, media, torque, adhesive) or of `test` (title, kind, instrument, limits, firmware). */
export interface WorkStep {
  id: string;
  title: LocalText;
  text?: LocalText;
  parts?: PartUse[];
  media?: string[];
  torque_nm?: number;
  adhesive?: string;
  kind?: string;
  instrument?: string;
  unit?: string;
  min?: number;
  max?: number;
  expected?: string;
  required?: boolean;
  firmware?: { target: string; image: string; [more: string]: unknown };
  [more: string]: unknown;
}
export interface Instrument {
  id: string;
  name: string;
  [more: string]: unknown;
}
export interface Variant {
  id: string;
  name: LocalText;
  sku?: string;
  [more: string]: unknown;
}
/** A label or a packaging: a file of the branch, for one variant or for all. */
export interface Printed {
  id: string;
  file: string;
  variant?: string;
  [more: string]: unknown;
}
export interface Manual {
  lang?: string;
  path?: string;
  url?: string;
  [more: string]: unknown;
}
export interface Declaration {
  kind: string;
  file: string;
  standard?: string;
  [more: string]: unknown;
}
export interface Spare {
  part_number: string;
  name: string;
  [more: string]: unknown;
}

export interface FabRecord {
  schema: number;
  projects?: CodeProject[];
  targets?: Target[];
  parts?: Part[];
  steps?: WorkStep[];
  plan?: { id: string; version: number; [more: string]: unknown };
  instruments?: Instrument[];
  variants?: Variant[];
  labels?: Printed[];
  packaging?: Printed[];
  manuals?: Manual[];
  declarations?: Declaration[];
  spares?: Spare[];
  support?: { url: string; [more: string]: unknown };
  [more: string]: unknown;
}

export interface FabFile {
  name: string;
  size: number;
  sha256: string;
}

export interface FabBranchView {
  branch: string;
  tag: string;
  exists: boolean;
  encrypted: boolean;
  files: FabFile[];
  record: FabRecord | null;
  warnings: string[];
  signature_removed?: boolean;
}

export interface FabOverview {
  file: string;
  tag: string;
  project_id: string;
  name: string;
  signed: boolean;
  findings: { level: "error" | "warning"; code: string; detail: string; branch?: string | null }[];
  branches: { id: string; files: number; bytes: number; encrypted: boolean; sealed: boolean }[];
  /** The profiles of a package, with the branches of each one. */
  profiles?: { profile: string; branches: string[] }[];
}

export interface BranchWrite {
  record: FabRecord;
  files: Record<string, Uint8Array>;
  remove: string[];
}

/** Base64 of the bytes, in pieces so that a large file does not overflow the call. */
export function base64(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

export function sha256Of(bytes: Uint8Array): string {
  const h = new Sha256();
  h.update(bytes);
  return h.hex();
}

export class FabricationClient {
  constructor(
    private http: ServiceHttp,
    private app: string,
    private project: string,
  ) {}

  private base(rest = ""): string {
    return `/apps/${encodeURIComponent(this.app)}/projects/${encodeURIComponent(this.project)}/fabrication${rest}`;
  }

  overview = (file: string) => this.http.json<FabOverview>("GET", this.base(), { query: { file }, transfer: true });
  /** An empty `.eh3d` file in the project. */
  create = (file: string, name: string) => this.http.json<FabOverview>("POST", this.base(), { query: { file }, json: { name }, transfer: true });
  branch = (branch: FabBranch, file: string) => this.http.json<FabBranchView>("GET", this.base(`/branches/${branch}`), { query: { file }, transfer: true });
  /** Writes the record and the files that changed, from the version that was read (`tag`). Every other file of the branch stays. */
  write = (branch: FabBranch, file: string, tag: string, change: BranchWrite) =>
    this.http.json<FabBranchView>("PUT", this.base(`/branches/${branch}`), {
      query: { file },
      headers: { "if-match": quoteTag(tag) },
      json: { record: change.record, files: Object.fromEntries(Object.entries(change.files).map(([n, b]) => [n, base64(b)])), remove: change.remove },
      transfer: true,
    });
}

// ---- the record

export function emptyRecord(branch: FabBranch): FabRecord {
  if (branch === "code") return { schema: 1, projects: [] };
  if (branch === "firmware") return { schema: 1, targets: [] };
  if (branch === "assembly") return { schema: 1, parts: [], steps: [] };
  if (branch === "test") return { schema: 1, plan: { id: "", version: 1 }, steps: [] };
  return { schema: 1, variants: [] };
}

export function newProject(): CodeProject {
  return { id: "", name: "", build: { toolchain: [], command: "" } };
}

export function newTarget(): Target {
  return { id: "", component: { chip: "" }, interface: "", images: [], steps: [] };
}

export function newImage(): Image {
  return { id: "", file: "", kind: "", version: "", size: 0, sha256: "" };
}

/** `object` with the member set, or without it when the value is empty (an optional member of a record is absent, never empty). */
export function withOptional<T extends object>(object: T, key: keyof T & string, value: unknown): T {
  const next = { ...object } as Record<string, unknown>;
  if (value === undefined || value === "" || value === false || (Array.isArray(value) && value.length === 0)) delete next[key];
  else next[key] = value;
  return next as T;
}

const words = (line: string) => line.trim().split(/\s+/).filter(Boolean);
const lines = (text: string) => text.split("\n").map(words).filter((l) => l.length > 0);

/** The tools of a build, one per line: `name version`. What the earlier entry of the same name had besides stays. */
export function parseTools(text: string, before: readonly Tool[] = []): Tool[] {
  return lines(text).map(([name, ...rest]) => ({ ...before.find((t) => t.name === name), name, version: rest.join(" ") }));
}

export function toolsText(tools: readonly Tool[] | undefined): string {
  return (tools ?? []).map((t) => `${t.name} ${t.version}`.trim()).join("\n");
}

/** The dependencies of a build, one per line: `name version`, then the SHA-256 and the address when they are known. */
export function parseDependencies(text: string, before: readonly Dependency[] = []): Dependency[] {
  return lines(text).map(([name, version = "", ...rest]) => {
    let next: Dependency = { ...before.find((d) => d.name === name), name, version };
    next = withOptional(next, "sha256", rest.find((w) => /^[0-9a-f]{64}$/.test(w)));
    return withOptional(next, "url", rest.find((w) => /^https?:\/\//.test(w)));
  });
}

export function dependenciesText(list: readonly Dependency[] | undefined): string {
  return (list ?? []).map((d) => [d.name, d.version, d.sha256, d.url].filter(Boolean).join(" ")).join("\n");
}

/** A list of words separated by commas. */
export function parseList(text: string): string[] {
  return text.split(",").map((s) => s.trim()).filter(Boolean);
}

/** An address or a size written in decimal or in hexadecimal (`0x10000`); `null` when it is neither or does not fit a whole number that JSON keeps. */
export function parseNumber(text: string): number | null {
  const t = text.trim();
  if (!/^(0x[0-9a-fA-F]+|\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) ? n : null;
}

/** A number with a point or a comma; absent when empty and `NaN` when it is not a number, which `recordProblems` then says (a limit is never dropped in silence). */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim();
  if (t === "") return undefined;
  return /^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(t) ? Number(t.replace(",", ".")) : NaN;
}

/** A whole number; absent when empty and `NaN` when it is not one. */
export function parseCount(text: string): number | undefined {
  const t = text.trim();
  if (t === "") return undefined;
  return /^\d+$/.test(t) && Number.isSafeInteger(Number(t)) ? Number(t) : NaN;
}

export function numberText(n: number | undefined): string {
  return n === undefined ? "" : String(n);
}

/** The text of one language set, or taken out when it is empty; the languages Studio does not list stay. */
export function withLanguage(map: LocalText | undefined, lang: string, value: string): LocalText {
  const next = { ...map };
  if (value === "") delete next[lang];
  else next[lang] = value;
  return next;
}

export function hexText(n: number | undefined): string {
  return n === undefined ? "" : `0x${n.toString(16)}`;
}

/** The kinds of step the format names; another word is carried as it is. */
export const STEP_KINDS = ["erase", "write", "verify", "fuse", "provision"] as const;

/** A step a program has to ask a person about before each unit: one said to be irreversible, or a fuse step that does not say it can be undone. */
export function isIrreversible(step: Step): boolean {
  return step.irreversible === true || (step.kind === "fuse" && step.irreversible !== false);
}

/** The irreversible steps of the record, as `target: kind name value`: the person reads each one before it is written into the file. */
export function irreversibleSteps(record: FabRecord): string[] {
  return (record.targets ?? []).flatMap((t) => (t.steps ?? []).filter(isIrreversible).map((s) => `${t.id}: ${[s.kind, s.name, s.value].filter(Boolean).join(" ")}`));
}

/** The files the branch would have after the write, with what is known of each one. */
export function filesAfter(before: readonly FabFile[], added: Record<string, Uint8Array>, removed: ReadonlySet<string>): Map<string, FabFile> {
  const out = new Map(before.filter((f) => !removed.has(f.name)).map((f) => [f.name, f]));
  for (const [name, bytes] of Object.entries(added)) out.set(name, { name, size: bytes.length, sha256: sha256Of(bytes) });
  return out;
}

export interface Problem {
  key: TextKey;
  /** Where: the identifiers and the member, as the record writes them. */
  at: string;
}

const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** Whether the text holds a control character (the ranges U+0000 to U+001F and U+007F to U+009F). */
const hasControl = (text: string) =>
  [...text].some((c) => {
    const code = c.charCodeAt(0);
    return code < 32 || (code >= 127 && code < 160);
  });

/** What the server would refuse in this record with these files. */
export function recordProblems(branch: FabBranch, record: FabRecord, files: ReadonlyMap<string, FabFile>): Problem[] {
  const out: Problem[] = [];
  const need = (ok: boolean, key: TextKey, at: string) => {
    if (!ok) out.push({ key, at });
  };
  const identifiers = (list: readonly { id: string }[], at: string) => {
    const seen = new Set<string>();
    for (const { id } of list) {
      need(ID.test(id), "fab_bad_id", `${at} "${id}"`);
      need(!seen.has(id), "fab_twice", `${at} "${id}"`);
      seen.add(id);
    }
  };
  const filled = (value: unknown, at: string) => need(typeof value === "string" && value !== "", "fab_needed", at);
  const tools = (list: readonly Tool[] | undefined, at: string) =>
    (list ?? []).forEach((t) => need(!!t.name && !!t.version, "fab_tool_line", `${at} "${t.name}"`));

  const held = (name: unknown) => typeof name === "string" && files.has(name);
  const localized = (map: LocalText | undefined, at: string) => {
    const all = Object.entries(map ?? {});
    need(all.length === 0 || map!.en !== undefined, "fab_needs_english", at);
    // a line feed is the only control character a text may hold
    need(!all.some(([lang, s]) => (TEXT_LANGS as readonly string[]).includes(lang) && hasControl(s.replaceAll("\n", ""))), "fab_control_char", at);
  };
  const address = (url: unknown, at: string) => need(typeof url === "string" && /^https?:\/\//.test(url) && url.length <= 2048 && !/\s/.test(url) && !hasControl(url), "fab_web_address", at);
  const count = (n: unknown, at: string) => need(Number.isSafeInteger(n) && (n as number) >= 1, "fab_count", at);
  const named = (list: readonly { id: string }[] | undefined) => new Set((list ?? []).map((x) => x.id));

  if (branch === "assembly") {
    const parts = record.parts ?? [];
    identifiers(parts, "parts");
    for (const p of parts) {
      filled(p.name, `${p.id}.name`);
      count(p.quantity, `${p.id}.quantity`);
      if (p.file !== undefined) need(held(p.file), "fab_missing_file", `${p.id}.file`);
    }
    const known = named(parts);
    const steps = record.steps ?? [];
    identifiers(steps, "steps");
    for (const s of steps) {
      localized(s.title, `${s.id}.title`);
      localized(s.text, `${s.id}.text`);
      for (const used of s.parts ?? []) {
        need(known.has(used.id), "fab_unknown_part", `${s.id}.parts "${used.id}"`);
        count(used.quantity, `${s.id}.parts "${used.id}"`);
      }
      for (const m of s.media ?? []) need(m.startsWith("media/") && held(m), "fab_missing_file", `${s.id}.media "${m}"`);
      if (s.torque_nm !== undefined) need(Number.isFinite(s.torque_nm) && s.torque_nm >= 0, "fab_not_number", `${s.id}.torque_nm`);
    }
  } else if (branch === "test") {
    need(ID.test(record.plan?.id ?? ""), "fab_bad_id", `plan "${record.plan?.id ?? ""}"`);
    count(record.plan?.version, "plan.version");
    const instruments = record.instruments ?? [];
    identifiers(instruments, "instruments");
    for (const i of instruments) filled(i.name, `${i.id}.name`);
    const known = named(instruments);
    const steps = record.steps ?? [];
    identifiers(steps, "steps");
    for (const s of steps) {
      localized(s.title, `${s.id}.title`);
      filled(s.kind, `${s.id}.kind`);
      if (s.instrument !== undefined) need(known.has(s.instrument), "fab_unknown_instrument", `${s.id}.instrument`);
      for (const limit of ["min", "max"] as const) if (s[limit] !== undefined) need(Number.isFinite(s[limit]), "fab_not_number", `${s.id}.${limit}`);
      need(!(s.min! > s.max!), "fab_min_max", `${s.id}.min`);
      if (s.firmware) need(ID.test(s.firmware.target) && ID.test(s.firmware.image), "fab_bad_id", `${s.id}.firmware`);
    }
  } else if (branch === "product") {
    const variants = record.variants ?? [];
    identifiers(variants, "variants");
    for (const v of variants) localized(v.name, `${v.id}.name`);
    const known = named(variants);
    for (const member of ["labels", "packaging"] as const) {
      const list = record[member] ?? [];
      identifiers(list, member);
      for (const item of list) {
        need(held(item.file), "fab_missing_file", `${member}.${item.id}.file`);
        if (item.variant !== undefined) need(known.has(item.variant), "fab_unknown_variant", `${member}.${item.id}.variant`);
      }
    }
    (record.declarations ?? []).forEach((d, n) => {
      filled(d.kind, `declarations[${n + 1}].kind`);
      need(held(d.file), "fab_missing_file", `declarations[${n + 1}].file`);
    });
    (record.manuals ?? []).forEach((m, n) => {
      const at = `manuals[${n + 1}]`;
      need((m.path === undefined) !== (m.url === undefined), "fab_manual_one", at);
      if (m.path !== undefined) need(m.path.startsWith("docs/"), "fab_manual_path", `${at}.path`);
      if (m.url !== undefined) address(m.url, `${at}.url`);
    });
    (record.spares ?? []).forEach((s, n) => {
      filled(s.part_number, `spares[${n + 1}].part_number`);
      filled(s.name, `spares[${n + 1}].name`);
    });
    if (record.support) address(record.support.url, "support.url");
  } else if (branch === "code") {
    const projects = record.projects ?? [];
    identifiers(projects, "projects");
    for (const p of projects) {
      filled(p.name, `${p.id}.name`);
      if (p.revision) {
        filled(p.revision.vcs, `${p.id}.revision.vcs`);
        filled(p.revision.commit, `${p.id}.revision.commit`);
      }
      tools(p.build.toolchain, `${p.id}.build.toolchain`);
      tools(p.build.dependencies, `${p.id}.build.dependencies`);
    }
  } else {
    const targets = record.targets ?? [];
    identifiers(targets, "targets");
    for (const t of targets) {
      filled(t.component.chip, `${t.id}.component.chip`);
      filled(t.interface, `${t.id}.interface`);
      identifiers(t.images, `${t.id}.images`);
      for (const i of t.images) {
        const at = `${t.id}.images.${i.id}`;
        filled(i.kind, `${at}.kind`);
        filled(i.version, `${at}.version`);
        const image = files.get(i.file);
        need(i.file.startsWith("images/") && !!image && image.size === i.size && image.sha256 === i.sha256, "fab_image_file", `${at}.file`);
        need(i.kind !== "bin" || i.address !== undefined, "fab_bin_address", `${at}.address`);
      }
      const images = new Set(t.images.map((i) => i.id));
      t.steps.forEach((s, n) => {
        const at = `${t.id}.steps[${n + 1}]`;
        filled(s.kind, `${at}.kind`);
        if (s.kind === "write" || s.kind === "verify") need(!!s.image && images.has(s.image), "fab_step_image", `${at}.image`);
        if (s.kind === "fuse") need(!!s.name && s.value !== undefined, "fab_step_fuse", at);
        if (s.kind === "provision") need(!!s.name && s.value === undefined, "fab_step_provision", at);
      });
    }
  }
  for (const name of files.keys()) need(validFileName(name), "fab_bad_file_name", name);
  return out;
}

/** The components of an inventory (CycloneDX) with the licence each one states; `null` when the bytes are not an inventory. */
export function inventoryComponents(bytes: Uint8Array): { name: string; version: string; licence: string }[] | null {
  try {
    const doc = JSON.parse(new TextDecoder().decode(bytes)) as { components?: unknown };
    if (!Array.isArray(doc.components)) return null;
    return doc.components.map((c) => {
      const one = c as { name?: string; version?: string; licenses?: { expression?: string; license?: { id?: string; name?: string } }[] };
      const licence = (one.licenses ?? []).map((l) => l.expression ?? l.license?.id ?? l.license?.name ?? "").filter(Boolean);
      return { name: String(one.name ?? ""), version: String(one.version ?? ""), licence: licence.join(", ") };
    });
  } catch {
    return null;
  }
}

/** A warning of the server about a licence that may ask for the sources to be offered. */
export function isCopyleftWarning(warning: string): boolean {
  return warning.startsWith("copyleft licence:");
}
