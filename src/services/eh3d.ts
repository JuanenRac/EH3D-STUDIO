// =============================================================================
// EH3D-STUDIO - src/services/eh3d.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The attachments of an `.eh3d` project, read in the browser from the file a person chooses (docs/FORMAT_EH3D.md of EH3D-COMMON): a ZIP with `attachments/index.json` and the bytes under
 * `attachments/blobs/<sha256>/00000, 00001...`. The file is read as the `.eh3d` specification says (EH3D-SPEC): one that breaks the rules of its container or does not match its
 * `integrity.json` is refused as a whole, and what is wrong in one branch is a warning (`eh3dfindings.ts`). Nothing is sent anywhere and nothing is run: text and pictures are shown, any
 * other kind can only be saved as a copy. GPL-3.0-or-later.
 */
import { diagnose } from "./eh3dfindings";
import type { Finding, Listed, ProjectRecord } from "./eh3dfindings";
import { Sha256, crc32 } from "./sha256";
import { strictJson } from "./strictjson";

export type Eh3dProblem = "not_zip" | "unsupported" | "damaged" | "integrity" | "too_large" | "entry";

export class Eh3dError extends Error {
  /** `code` is the number of the diagnostic of the specification (`EH3D-PKG-NNN`), where it has one. */
  constructor(
    public problem: Eh3dProblem,
    public code?: number,
  ) {
    super(problem);
  }
}

export const packageCode = (code: number) => `EH3D-PKG-${String(code).padStart(3, "0")}`;

interface Entry {
  crc: number;
  packed: number;
  size: number;
  offset: number;
}

/** The most the viewer takes into memory: a text or a picture it shows, a copy it saves. */
export const LIMITS = { text: 1024 * 1024, image: 32 * 1024 * 1024, save: 256 * 1024 * 1024 };
// the limits of the specification for a whole file (chapter 5)
const MOST_ENTRIES = 50000;
const MOST_RECORD = 16 * 1024 * 1024;
const MOST_INTEGRITY = 64 * 1024 * 1024;
const MOST_AUDIT = 64 * 1024 * 1024;
const MOST_DIRECTORY = 64 * 1024 * 1024;
// the entries that are read as records
const RECORD_NAME =
  /^(project\.json|common\/meta\/meta\.json|attachments\/index\.json|docs\/[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?\/index\.json|(docs\/[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?|(?!x-|docs\/|audit\/)[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?)\/(branch\.json|origin\/report\.json))$/;
const MOST_NAME = 240;
const RESERVED = /^(con|prn|aux|nul|conin\$|conout\$|(com|lpt)[1-9\u00b9\u00b2\u00b3])$/;
const BRANCH_ENTRY = /^(docs\/[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?|[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?)\/./;
const MOST_ENTRY = 256 * 1024 * 1024;
const MOST_DATA_ENTRY = 1024 * 1024 * 1024;
const DATA_ROOTS = /^(cad|3dp|cnc|pnp|laser|manufacturing)\//;
const MOST_TOTAL = 0xfffffffe;
const CHUNK = 1024 * 1024;

async function bytesOf(file: Blob, from: number, to: number): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(from, to).arrayBuffer());
}

const u16 = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32 = (b: Uint8Array, at: number) => (u16(b, at) | (u16(b, at + 2) << 16)) >>> 0;

/** The name rules of the specification (1.2); `bytes` is the name as the archive holds it. */
function badName(name: string, bytes: number): boolean {
  // eslint-disable-next-line no-control-regex
  if (name === "" || bytes > MOST_NAME || name.normalize("NFC") !== name || /[\\:\u0000-\u001f\u007f-\u009f]/.test(name)) return true;
  // an empty part is also what a leading or a trailing slash gives
  return name.split("/").some((part) => part === "" || part === "." || part === ".." || /[. ]$/.test(part) || RESERVED.test(part.split(".")[0].replace(/ +$/, "").toLowerCase()));
}

/** Whether an extra field of the central directory holds a ZIP64 record. */
function zip64Extra(extra: Uint8Array): boolean {
  for (let at = 0; at + 4 <= extra.length; at += 4 + u16(extra, at + 2)) {
    if (u16(extra, at) === 1) return true;
  }
  return false;
}

/** The most bytes an entry of this name may have (chapter 5). */
function mostFor(name: string): number {
  if (RECORD_NAME.test(name)) return MOST_RECORD;
  if (name === "integrity.json") return MOST_INTEGRITY;
  if (name === "audit/log.jsonl") return MOST_AUDIT;
  return DATA_ROOTS.test(name) ? MOST_DATA_ENTRY : MOST_ENTRY;
}

/** Checks that a local header says what the central directory says (method, flags, CRC-32 and sizes, or a data descriptor that says them) and gives where the record ends. */
async function localEnd(file: Blob, local: Uint8Array, entry: Entry, flags: number, method: number, directory: number): Promise<number> {
  const stated = [u32(local, 14), u32(local, 18), u32(local, 22)];
  const central = [entry.crc, entry.packed, entry.size];
  const descriptor = (flags & 0x0008) !== 0;
  const same = stated.every((v, i) => v === central[i]);
  if (u16(local, 6) !== flags || u16(local, 8) !== method || !(same || (descriptor && stated.every((v) => v === 0)))) throw new Eh3dError("damaged", 7);
  let stop = entry.offset + 30 + u16(local, 26) + u16(local, 28) + entry.packed;
  if (descriptor) {
    const found = await bytesOf(file, stop, Math.min(stop + 16, directory));
    // with or without the signature of a descriptor
    const signed = found.length >= 4 && u32(found, 0) === 0x08074b50;
    const from = signed ? 4 : 0;
    if (found.length < from + 12 || central.some((v, i) => u32(found, from + 4 * i) !== v)) throw new Eh3dError("damaged", 7);
    stop += from + 12;
  }
  if (stop > directory) throw new Eh3dError("damaged", 7);
  return stop;
}

/** The entries of the central directory of a ZIP. An archive that breaks a rule of the container (chapter 1 of the specification) is refused as a whole. */
export async function entriesOf(file: Blob): Promise<Map<string, Entry>> {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await bytesOf(file, tailStart, file.size);
  let end = -1;
  let trailing = false;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (u32(tail, i) !== 0x06054b50) continue;
    const stop = i + 22 + u16(tail, i + 20);
    if (stop === tail.length) {
      end = i;
      break;
    }
    if (stop < tail.length) trailing = true;
  }
  if (end < 0) {
    const head = await bytesOf(file, 0, 4);
    // bytes after the end, or a file that starts as a ZIP and has no end: damaged, not another kind of file
    if (trailing || (head.length === 4 && u32(head, 0) === 0x04034b50)) throw new Eh3dError("damaged", 7);
    throw new Eh3dError("not_zip");
  }
  if (u16(tail, end + 4) !== 0 || u16(tail, end + 6) !== 0 || u16(tail, end + 8) !== u16(tail, end + 10)) throw new Eh3dError("damaged", 7);
  const count = u16(tail, end + 10);
  const length = u32(tail, end + 12);
  const start = u32(tail, end + 16);
  const endAt = tailStart + end;
  const locator = endAt >= 20 ? await bytesOf(file, endAt - 20, endAt - 16) : null;
  if (count === 0xffff || start === 0xffffffff || length === 0xffffffff || (locator !== null && u32(locator, 0) === 0x07064b50)) throw new Eh3dError("entry", 5);
  if (start + length !== endAt) throw new Eh3dError("damaged", 7);
  if (count > MOST_ENTRIES || length > MOST_DIRECTORY) throw new Eh3dError("too_large", 11);
  const dir = await bytesOf(file, start, start + length);
  const out = new Map<string, Entry>();
  const seen = new Set<string>();
  const names = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let at = 0;
  let total = 0;
  // where each local record starts and ends: no two may share a byte
  const spans: [number, number][] = [];
  for (let n = 0; n < count; n++) {
    if (at + 46 > dir.length || u32(dir, at) !== 0x02014b50) throw new Eh3dError("damaged", 7);
    const flags = u16(dir, at + 8);
    const method = u16(dir, at + 10);
    const nameLength = u16(dir, at + 28);
    const extraLength = u16(dir, at + 30);
    const raw = dir.subarray(at + 46, at + 46 + nameLength);
    let name: string;
    try {
      name = names.decode(raw);
    } catch {
      throw new Eh3dError("entry", 1);
    }
    if (!(flags & 0x0800) && raw.some((b) => b > 0x7f)) throw new Eh3dError("entry", 1);
    if (zip64Extra(dir.subarray(at + 46 + nameLength, at + 46 + nameLength + extraLength))) throw new Eh3dError("entry", 5);
    if (flags & 0x0041 || method !== 8) throw new Eh3dError("entry", 6);
    if (flags & ~0x0808) throw new Eh3dError("entry", 8);
    // the kind of file a Unix host wrote: a regular file, a folder or nothing
    const external = u32(dir, at + 38);
    const unix = u16(dir, at + 4) >> 8 === 3 ? (external >>> 16) & 0o170000 : 0;
    if (unix !== 0 && unix !== 0o100000 && unix !== 0o040000) throw new Eh3dError("entry", 3);
    if (name.endsWith("/") || external & 0x10 || unix === 0o040000) throw new Eh3dError("entry", 4);
    if (badName(name, raw.length)) throw new Eh3dError("entry", 1);
    const key = name.normalize("NFC").toLowerCase();
    if (seen.has(key)) throw new Eh3dError("damaged", 2);
    seen.add(key);
    const entry = { crc: u32(dir, at + 16), packed: u32(dir, at + 20), size: u32(dir, at + 24), offset: u32(dir, at + 42) };
    total += entry.size;
    if (entry.size > mostFor(name) || total > MOST_TOTAL) throw new Eh3dError("too_large", 11);
    if (entry.offset >= start) throw new Eh3dError("damaged", 7);
    // another reader may take the name from the local header: both have to say the same
    const local = await bytesOf(file, entry.offset, entry.offset + 30 + raw.length);
    if (local.length < 30 + raw.length || u32(local, 0) !== 0x04034b50 || u16(local, 26) !== raw.length || raw.some((b, i) => local[30 + i] !== b)) throw new Eh3dError("damaged", 7);
    spans.push([entry.offset, await localEnd(file, local, entry, flags, method, start)]);
    out.set(name, entry);
    at += 46 + nameLength + extraLength + u16(dir, at + 32);
  }
  if (at !== dir.length) throw new Eh3dError("damaged", 7);
  spans.sort((a, b) => a[0] - b[0]);
  if (spans.some((s, i) => i > 0 && s[0] < spans[i - 1][1])) throw new Eh3dError("damaged", 7);
  return out;
}

/** Every entry is one of the two records, or is inside the audit log or a branch (chapter 2). */
function checkRoots(entries: Map<string, Entry>): void {
  for (const name of entries.keys()) {
    if (name === "project.json" || name === "integrity.json" || /^audit\/./.test(name)) continue;
    // `docs` alone holds branches and is not one: a file directly under it is outside
    if (!BRANCH_ENTRY.test(name) || /^docs\/[^/]*$/.test(name)) throw new Eh3dError("entry", 9);
  }
}

/** Gives the content of an entry to `sink` in pieces. More or fewer bytes than announced, or another CRC-32, is refused. */
async function streamEntry(file: Blob, entry: Entry, sink: (piece: Uint8Array) => void): Promise<void> {
  const head = await bytesOf(file, entry.offset, entry.offset + 30);
  if (head.length < 30 || u32(head, 0) !== 0x04034b50) throw new Eh3dError("damaged", 7);
  const from = entry.offset + 30 + u16(head, 26) + u16(head, 28);
  if (from + entry.packed > file.size) throw new Eh3dError("damaged", 7);
  let next = from;
  const source = new ReadableStream<Uint8Array>({
    async pull(c) {
      if (next >= from + entry.packed) return c.close();
      const to = Math.min(next + CHUNK, from + entry.packed);
      c.enqueue(await bytesOf(file, next, to));
      next = to;
    },
  });
  let size = 0;
  let crc = 0;
  try {
    const stream = source.pipeThrough(new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > entry.size) {
        await reader.cancel();
        throw new Eh3dError("damaged", 7);
      }
      crc = crc32(value, crc);
      sink(value);
    }
  } catch (e) {
    throw e instanceof Eh3dError ? e : new Eh3dError("damaged", 7);
  }
  if (size !== entry.size || crc !== entry.crc) throw new Eh3dError("damaged", 7);
}

/** The content of an entry, never more than it says it has (a file that unpacks to more is refused). */
export async function readEntry(file: Blob, entry: Entry, most: number): Promise<Uint8Array> {
  if (entry.size > most) throw new Eh3dError("too_large", 11);
  const out = new Uint8Array(entry.size);
  let at = 0;
  await streamEntry(file, entry, (piece) => {
    out.set(piece, at);
    at += piece.length;
  });
  return out;
}

/** The JSON of a record. A byte order mark is not JSON. */
const parsed = (bytes: Uint8Array): unknown => strictJson(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes));

async function record(file: Blob, entry: Entry, most: number, problem: Eh3dProblem, code: number): Promise<Record<string, unknown>> {
  const bytes = await readEntry(file, entry, most);
  let value: unknown;
  try {
    value = parsed(bytes);
  } catch {
    throw new Eh3dError(problem, code);
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Eh3dError(problem, code);
  return value as Record<string, unknown>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown, ...keys: string[]) => isObject(v) && keys.every((k) => typeof v[k] === "string");

const optionalText = (v: unknown) => v === undefined || v === null || typeof v === "string";

/** Any 1.x is read, whatever it adds; another major, or a newer shape of `project.json`, is not. */
function checkProject(project: Record<string, unknown>): ProjectRecord {
  const format = project.format_version;
  const version = typeof format === "string" ? /^(\d{1,9})\.\d{1,9}\.\d{1,9}$/.exec(format) : null;
  if (!version) throw new Eh3dError("damaged", 15);
  if (Number(version[1]) !== 1) throw new Eh3dError("unsupported", 13);
  const schema = project.schema ?? 1;
  const { id, name, branches, seal, signature } = project;
  const shaped =
    strings(project, "container_version", "id", "name", "units") &&
    Number.isInteger(schema) &&
    (schema as number) >= 0 &&
    optionalText(project.created) &&
    optionalText(project.modified) &&
    [...(id as string)].length >= 1 &&
    [...(id as string)].length <= 128 &&
    name !== "" &&
    Array.isArray(branches) &&
    branches.every((b) => strings(b, "id", "app", "format", "app_version", "content_hash")) &&
    (seal === undefined || seal === null || (strings(seal, "by", "at") && optionalText((seal as Record<string, unknown>).reason))) &&
    (signature === undefined || signature === null || strings(signature, "algorithm", "key_id", "value"));
  if (!shaped) throw new Eh3dError("damaged", 15);
  if ((schema as number) > 1) throw new Eh3dError("unsupported", 13);
  if (!/^1\.\d+$/.test(project.container_version as string)) throw new Eh3dError("unsupported", 13);
  return project as unknown as ProjectRecord;
}

/** Checks `integrity.json` against every entry of the file: each one but itself is listed, is there, and has that size and SHA-256. Gives what was checked. */
export async function verifyIntegrity(file: Blob, entries: Map<string, Entry>): Promise<Map<string, Listed>> {
  const own = entries.get("integrity.json");
  if (!own) throw new Eh3dError("integrity", 10);
  const kept = await record(file, own, MOST_INTEGRITY, "integrity", 10);
  const files = kept.files;
  if (kept.algorithm !== "sha256" || typeof files !== "object" || files === null || Array.isArray(files)) throw new Eh3dError("integrity", 10);
  const listed = new Map(Object.entries(files as Record<string, unknown>));
  // the names first: a file with an entry too many or too few is refused without unpacking it
  if (listed.size !== entries.size - 1) throw new Eh3dError("integrity", 10);
  for (const [name, entry] of entries) {
    if (name === "integrity.json") continue;
    const want = listed.get(name) as { sha256?: unknown; size?: unknown } | null | undefined;
    if (!want || want.size !== entry.size || typeof want.sha256 !== "string") throw new Eh3dError("integrity", 10);
  }
  let since = 0;
  for (const [name, entry] of entries) {
    if (name === "integrity.json") continue;
    const hash = new Sha256();
    await streamEntry(file, entry, (piece) => hash.update(piece));
    if (hash.hex() !== (listed.get(name) as Listed).sha256) throw new Eh3dError("integrity", 10);
    since += entry.size;
    if (since >= 16 * CHUNK) {
      since = 0;
      // lets the page draw while a large project is checked
      await new Promise((done) => setTimeout(done, 0));
    }
  }
  return listed as Map<string, Listed>;
}

export interface Attachment {
  sha256: string;
  name: string;
  size: number;
  kind: string;
  /** The address of a file that is not inside, to be shown and never opened by itself. */
  url: string | null;
  components: string[];
  /** A program, a script, an office file with macros, an archive, a page that can run code or a kind nobody knows: saving it asks first. */
  asks: boolean;
}

export interface Project {
  file: Blob;
  entries: Map<string, Entry>;
  attachments: Attachment[];
  /** What is wrong in a branch or in the project; the file opens all the same. */
  findings: Finding[];
  /** The branches (null is the project) that carry a signature nothing here can verify. */
  signed: (string | null)[];
}

const KINDS = ["pdf", "markdown", "text", "image", "report", "office", "project", "cad", "video", "audio", "archive"];
const RUNS = /\.(exe|msi|com|scr|dll|bat|cmd|ps1|vbs|js|jar|sh|py|pl|rb|lnk|reg|hta|html?|xhtml|svgz?|xml|docm|xlsm|pptm|zip|7z|rar|gz|tar|iso|apk|app|dmg|deb|rpm)$/i;

/** A name safe to save under: no folder, no control or text-reordering character, no leading dot or dash. */
export function safeName(name: string): string {
  const clean = name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff<>:"/\\|?*]/g, "_")
    .replace(/^[\s.-]+|[\s.]+$/g, "")
    .slice(0, 150);
  if (clean === "" || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(clean)) return "attachment";
  return clean;
}

/** What of the index can be listed; whether it is right is told by the findings. */
function readIndex(bytes: Uint8Array): Attachment[] {
  let index: unknown;
  try {
    index = parsed(bytes);
  } catch {
    return [];
  }
  const o = index as { schema?: unknown; attachments?: unknown };
  if (typeof o !== "object" || o === null || !Array.isArray(o.attachments) || (o.schema ?? 1) !== 1) return [];
  const out: Attachment[] = [];
  for (const raw of o.attachments as Record<string, unknown>[]) {
    if (typeof raw !== "object" || raw === null || typeof raw.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(raw.sha256)) continue;
    const name = safeName(typeof raw.name === "string" ? raw.name : "");
    const kind = typeof raw.kind === "string" && KINDS.includes(raw.kind) ? raw.kind : "other";
    const parts = Array.isArray(raw.components) ? (raw.components as Record<string, unknown>[]) : [];
    out.push({
      sha256: raw.sha256,
      name,
      size: typeof raw.size === "number" && raw.size >= 0 ? raw.size : 0,
      kind,
      url: raw.storage === "link" && typeof raw.url === "string" ? raw.url : null,
      components: parts.map((c) => [c?.reference, c?.value, c?.manufacturer, c?.part_number].filter((x) => typeof x === "string").join(" ")).filter((s) => s !== ""),
      asks: kind === "other" || kind === "archive" || typeof raw.danger === "string" || RUNS.test(name),
    });
  }
  return out;
}

/** Opens a project only when the whole file keeps the rules and matches its integrity record; branches and files nobody knows are accepted like any other. */
export async function openProject(file: Blob): Promise<Project> {
  const entries = await entriesOf(file);
  if (!entries.has("integrity.json")) throw new Eh3dError("integrity", 10);
  const own = entries.get("project.json");
  if (!own) throw new Eh3dError("not_zip", 9);
  const project = checkProject(await record(file, own, MOST_RECORD, "damaged", 15));
  checkRoots(entries);
  const checked = await verifyIntegrity(file, entries);
  const read = async (name: string) => readEntry(file, entries.get(name)!, MOST_RECORD);
  const { findings, signed, handled } = await diagnose(checked, project, async (name) => parsed(await read(name)));
  const attachments = handled && entries.has("attachments/index.json") ? readIndex(await read("attachments/index.json")) : [];
  return { file, entries, attachments, findings, signed };
}

/** The bytes of an attachment that is inside the file, checked against the SHA-256 that names it. */
export async function readAttachment(p: Project, a: Attachment, most: number): Promise<Uint8Array> {
  const parts: Entry[] = [];
  for (let n = 0; ; n++) {
    const e = p.entries.get(`attachments/blobs/${a.sha256}/${String(n).padStart(5, "0")}`);
    if (!e) break;
    parts.push(e);
  }
  const size = parts.reduce((s, e) => s + e.size, 0);
  if (parts.length === 0 || size !== a.size) throw new Eh3dError("damaged");
  if (size > most) throw new Eh3dError("too_large");
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const e of parts) {
    bytes.set(await readEntry(p.file, e, most), at);
    at += e.size;
  }
  const hash = new Sha256();
  hash.update(bytes);
  if (hash.hex() !== a.sha256) throw new Eh3dError("damaged");
  return bytes;
}

/** The type of a picture the browser can show without running anything, told by its first bytes; null for anything else (SVG among them). */
export function pictureType(b: Uint8Array): string | null {
  const starts = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (starts(0x42, 0x4d)) return "image/bmp";
  if (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

/** How an attachment is shown: as text, as a picture or not at all. */
export function viewOf(a: Attachment): "text" | "image" | "none" {
  if (a.url !== null) return "none";
  if (a.kind === "image" && !/\.svgz?$/i.test(a.name)) return "image";
  if (a.kind === "text" || a.kind === "markdown" || a.kind === "report") return "text";
  return "none";
}
