// =============================================================================
// EH3D-STUDIO - src/services/eh3dfindings.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * What is wrong in a branch of an `.eh3d` file that opens (the findings of the specification, EH3D-SPEC): the records of the project and of its branches, the hashes they state, the
 * references between branches, the optional records and the signatures. No key is held here, so a signature is only judged when it cannot match whatever the key. GPL-3.0-or-later.
 */
import { Sha256 } from "./sha256";

export type FindingCode = 15 | 16 | 18 | 19 | 21 | 24;

export interface Finding {
  code: FindingCode;
  /** The branch, or null for the project. */
  branch: string | null;
}

/** An entry as `integrity.json` states it, after it has been checked. */
export interface Listed {
  sha256: string;
  size: number;
}

export interface ProjectRecord {
  branches: { id: string; app: string; format: string; app_version: string; content_hash: string }[];
  signature?: unknown;
}

export interface Diagnosis {
  findings: Finding[];
  signed: (string | null)[];
  /** Whether the attachments are of a format this page reads and are not encrypted. */
  handled: boolean;
}

type Json = Record<string, unknown>;
/** The files of one branch, by their name inside it. */
type Files = Map<string, Listed>;
type ReadJson = (inner: string) => Promise<unknown>;

const HEX64 = /^[0-9a-f]{64}$/;
const VERSION = /^\d+\.\d+$/;
const SEGMENT = /^(docs\/)?[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$/;
const LANGUAGES = ["en", "es", "de", "fr", "it", "ja", "zh", "pt-PT"];
const KINDS: Record<string, string> = { md: "markdown", pdf: "pdf", png: "image", jpg: "image", jpeg: "image", webp: "image", svg: "image", txt: "text", json: "report" };

function need(condition: unknown): asserts condition {
  if (!condition) throw new Error("record shape");
}

function object(value: unknown): Json {
  need(typeof value === "object" && value !== null && !Array.isArray(value));
  return value as Json;
}

/** An object with these members, all of them texts. */
function strings(value: unknown, ...keys: string[]): Record<string, string> {
  const o = object(value);
  need(keys.every((k) => typeof o[k] === "string"));
  return o as Record<string, string>;
}

function list(value: unknown): unknown[] {
  need(Array.isArray(value));
  return value;
}

const whole = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

// the types of the schemas of the specification: a member that may be unset is a text or null, a list is never null
const optionalText = (value: unknown) => need(value === undefined || value === null || typeof value === "string");
const member = (o: Json, key: string): unknown[] => (key in o ? list(o[key]) : []);
const version = (o: Json) => need(!("schema" in o) || whole(o.schema));
const bytesIn = (value: string) => new TextEncoder().encode(value).length;

function localized(value: unknown): void {
  const entries = Object.entries(object(value));
  need(entries.length === 0 || entries.some(([key]) => key === "en"));
  need(entries.every(([, text]) => typeof text === "string"));
  // a language of a newer version is ignored
  // eslint-disable-next-line no-control-regex
  need(entries.every(([key, text]) => !LANGUAGES.includes(key) || !/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(text as string)));
}

function webAddress(value: unknown): string {
  // eslint-disable-next-line no-control-regex
  need(typeof value === "string" && /^https?:\/\//.test(value) && value.length <= 2048 && !/[\s\u0000-\u001f\u007f-\u009f]/.test(value));
  return value;
}

async function checkMeta(_files: Files, read: ReadJson): Promise<void> {
  const meta = object(await read("meta/meta.json"));
  version(meta);
  optionalText(meta.revision);
  optionalText(meta.customer);
  for (const key of ["tags", "standards", "materials"]) need(member(meta, key).every((item) => typeof item === "string"));
  for (const key of ["title", "description"]) if (key in meta) localized(meta[key]);
  for (const author of member(meta, "authors")) {
    need(strings(author, "name").name.trim() !== "");
    optionalText((author as Json).contact);
  }
  need(meta.license === undefined || meta.license === null || (typeof meta.license === "string" && /^[A-Za-z0-9 .+()-]{1,128}$/.test(meta.license)));
  for (const link of member(meta, "links")) {
    const { url } = strings(link, "url");
    localized((link as Json).title);
    webAddress(url);
  }
}

async function checkDocuments(files: Files, read: ReadJson): Promise<void> {
  const documents = new Map<string, Json>();
  const index = object(await read("index.json"));
  version(index);
  for (const item of list(index.documents)) {
    const { path, kind } = strings(item, "path", "kind");
    need(kind !== "");
    optionalText((item as Json).translation_of);
    const d = item as Json;
    need(files.has(path) && !documents.has(path));
    localized(d.title);
    need(d.lang === undefined || d.lang === null || typeof d.lang === "string");
    // a kind of a newer version is not checked
    need(!Object.values(KINDS).includes(kind) || KINDS[path.slice(path.lastIndexOf(".") + 1).toLowerCase()] === kind);
    documents.set(path, d);
  }
  for (const d of documents.values()) {
    if (d.translation_of === undefined || d.translation_of === null) continue;
    const source = documents.get(d.translation_of as string);
    need(source && source !== d && !(typeof d.lang === "string" && source.lang === d.lang));
  }
}

async function checkAttachments(files: Files, read: ReadJson): Promise<void> {
  need(files.has("index.json"));
  const index = object(await read("index.json"));
  need(!("schema" in index) || index.schema === 1);
  const items = list(index.attachments);
  need(items.length <= 10000);
  const seen = new Set<string>();
  for (const raw of items) {
    const { sha256, name, storage } = strings(raw, "sha256", "name", "kind", "storage");
    const item = raw as Json;
    need(HEX64.test(sha256) && !seen.has(sha256));
    seen.add(sha256);
    if ("title" in item) localized(item.title);
    for (const key of ["danger", "added"]) need(item[key] === undefined || item[key] === null || typeof item[key] === "string");
    need(!/[/\\]/.test(name) && !["", ".", ".."].includes(name) && bytesIn(name) <= 150);
    if (storage === "link") {
      need(!webAddress(item.url).split("//")[1].split("/")[0].includes("@"));
    } else {
      need(storage === "inside" && whole(item.size));
      if (item.url !== undefined && item.url !== null) webAddress(item.url);
      const parts = [...files.keys()].filter((n) => n.startsWith(`blobs/${sha256}/`)).sort();
      need(parts.length > 0 && parts.every((n, i) => n === `blobs/${sha256}/${String(i).padStart(5, "0")}`));
      need(parts.reduce((sum, n) => sum + files.get(n)!.size, 0) === item.size);
      need(parts.length > 1 || files.get(parts[0])!.sha256 === sha256);
    }
    const links = member(item, "components");
    need(links.length <= 10000);
    for (const value of links) {
      const link = object(value);
      const named = ["reference", "value", "part_number"].filter((k) => k in link);
      const unknown = Object.keys(link).some((k) => !["reference", "value", "part_number", "manufacturer"].includes(k));
      need(named.length === 1 || (named.length === 0 && unknown));
      need(!("manufacturer" in link) || "part_number" in link);
      need(named.every((k) => typeof link[k] === "string" && link[k] !== "" && bytesIn(link[k] as string) <= 256));
    }
  }
}

async function checkReport(files: Files, read: ReadJson): Promise<void> {
  const report = object(await read("origin/report.json"));
  const source = strings(report.source, "format", "name", "sha256");
  const converter = strings(report.converter, "name", "version");
  version(report);
  optionalText(report.original);
  const size = (report.source as Json).size;
  need(whole(size) && source.name !== "" && converter.name !== "" && HEX64.test(source.sha256));
  for (const key of ["read", "not_read", "export_losses"]) {
    for (const item of member(report, key)) {
      strings(item, "item");
      optionalText((item as Json).reason);
      need(whole((item as Json).count));
    }
  }
  const original = report.original;
  if (original === undefined || original === null) return;
  need(typeof original === "string" && original.startsWith("origin/"));
  const kept = files.get(original);
  need(kept && kept.size === size && kept.sha256 === source.sha256);
}

interface BranchRecord {
  schema: number;
  branch: string;
  app: string;
  format: string;
  app_version: string;
  content_hash: string;
  depends: (Record<string, string> & { artifact_version: unknown })[];
  signed: boolean;
  encrypted: boolean;
}

function branchRecord(value: unknown): BranchRecord {
  const o = object(value);
  const text = strings(o, "branch", "app", "format", "app_version", "content_hash");
  const schema = o.schema ?? 1;
  need(whole(schema));
  const depends = member(o, "depends").map((item) => {
    strings(item, "branch", "hash", "format", "artifact");
    need(whole((item as Json).artifact_version));
    need(member(item as Json, "uses").every((name) => typeof name === "string"));
    return item as BranchRecord["depends"][number];
  });
  // optional members that are unset may be written as null
  if (o.seal !== undefined && o.seal !== null) optionalText(strings(o.seal, "by", "at").reason);
  const signed = o.signature !== undefined && o.signature !== null;
  if (signed) strings(o.signature, "algorithm", "key_id", "value");
  const encrypted = o.encryption !== undefined && o.encryption !== null;
  if (encrypted) strings(o.encryption, "algorithm", "key_id");
  return { schema: schema as number, branch: text.branch, app: text.app, format: text.format, app_version: text.app_version, content_hash: text.content_hash, depends, signed, encrypted };
}

/** The hash of the files of a branch: the canonical JSON of `[[name, size, sha256], ...]` sorted by the bytes of the names. */
function branchHash(files: Files): string {
  const encoder = new TextEncoder();
  const rows = [...files]
    .filter(([name]) => name !== "branch.json")
    .map(([name, f]) => ({ key: encoder.encode(name), row: [name, f.size, f.sha256] }))
    .sort((a, b) => {
      const at = a.key.findIndex((v, i) => v !== b.key[i]);
      return at < 0 ? a.key.length - b.key.length : a.key[at] - (b.key[at] ?? -1);
    })
    .map((x) => x.row);
  const hash = new Sha256();
  hash.update(encoder.encode(JSON.stringify(rows)));
  return hash.hex();
}

/** The findings of a file whose container, records and integrity are already right. `read` gives the JSON of an entry by its full name. */
export async function diagnose(entries: Map<string, Listed>, project: ProjectRecord, read: ReadJson): Promise<Diagnosis> {
  const found = new Map<string, Finding>();
  const note = (code: FindingCode, branch: string | null) => void found.set(`${code} ${branch}`, { code, branch });
  const signed: (string | null)[] = [];
  let handled = true;

  const branches = new Map<string, Files>();
  for (const [name, listed] of entries) {
    const parts = name.split("/");
    if (parts.length < 2 || parts[0] === "audit") continue;
    const depth = parts[0] === "docs" ? 2 : 1;
    const branch = parts.slice(0, depth).join("/");
    // an extension of somebody else is kept and not interpreted
    if (branch.startsWith("x-")) continue;
    if (!branches.has(branch)) branches.set(branch, new Map());
    branches.get(branch)!.set(parts.slice(depth).join("/"), listed);
  }
  const hashes = new Map([...branches].map(([branch, files]) => [branch, branchHash(files)]));
  const records = new Map<string, BranchRecord | null>();
  for (const [branch, files] of branches) {
    let record: BranchRecord | null = null;
    if (files.has("branch.json")) {
      const value = await read(`${branch}/branch.json`).catch(unreadable);
      try {
        record = branchRecord(value);
      } catch {
        record = null;
      }
    }
    records.set(branch, record);
  }

  const index = new Map(project.branches.map((item) => [item.id, item]));
  let matches = index.size === project.branches.length && index.size === branches.size;
  for (const branch of branches.keys()) {
    const item = index.get(branch);
    if (!item) {
      note(15, branch);
      matches = false;
      continue;
    }
    if (item.content_hash !== hashes.get(branch)) {
      note(16, branch);
      matches = false;
    }
    const record = records.get(branch);
    if (record && (item.app !== record.app || item.format !== record.format || item.app_version !== record.app_version)) note(15, branch);
  }
  for (const branch of index.keys()) if (!branches.has(branch)) note(15, branch);

  for (const [branch, files] of branches) {
    const record = records.get(branch)!;
    if (!record) note(15, branch);
    else {
      if (record.schema > 1) note(24, branch);
      else if (record.schema < 1) note(15, branch);
      if (record.branch !== branch || record.app.trim() === "" || record.app_version.trim() === "" || !VERSION.test(record.format)) note(15, branch);
      if (!HEX64.test(record.content_hash)) note(15, branch);
      else if (record.content_hash !== hashes.get(branch)) note(16, branch);
      for (const d of record.depends) {
        if (!SEGMENT.test(d.branch) || d.branch === branch || d.branch === "docs" || d.branch === "audit") note(18, branch);
        else if (!HEX64.test(d.hash) || !VERSION.test(d.format) || d.artifact === "" || !branches.has(d.branch)) note(18, branch);
        else if (d.hash !== hashes.get(d.branch)) note(19, branch);
      }
      if (record.signed) {
        if (record.branch !== branch || record.content_hash !== hashes.get(branch)) note(21, branch);
        else signed.push(branch);
      }
    }
    if (branch === "attachments") {
      const newer = record !== null && VERSION.test(record.format) && record.format.split(".")[0] !== "1";
      if (newer) note(24, branch);
      handled = !newer && !record?.encrypted;
    }
    // the records of an encrypted branch are not checked
    if (record?.encrypted) continue;
    const checks: ((f: Files, r: ReadJson) => Promise<void>)[] = [];
    if (branch === "common" && files.has("meta/meta.json")) checks.push(checkMeta);
    if (branch.startsWith("docs/") && files.has("index.json")) checks.push(checkDocuments);
    if (branch === "attachments" && handled) checks.push(checkAttachments);
    if (files.has("origin/report.json")) checks.push(checkReport);
    for (const check of checks) {
      try {
        await check(files, (inner) => read(`${branch}/${inner}`));
      } catch (e) {
        unreadable(e);
        note(15, branch);
      }
    }
  }

  if (project.signature !== undefined && project.signature !== null) {
    if (matches) signed.push(null);
    else note(21, null);
  }
  const findings = [...found.values()].sort((a, b) => a.code - b.code || String(a.branch).localeCompare(String(b.branch)));
  return { findings, signed, handled };
}

/** A record that cannot be read is a finding; an error of the archive itself still refuses the file. */
function unreadable(e: unknown): undefined {
  if (e instanceof Error && "problem" in e) throw e;
  return undefined;
}
