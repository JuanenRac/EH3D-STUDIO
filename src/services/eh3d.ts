// =============================================================================
// EH3D-STUDIO - src/services/eh3d.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The attachments of an `.eh3d` project, read in the browser from the file a person chooses (docs/FORMAT_EH3D.md of EH3D-COMMON): a ZIP with `attachments/index.json` and the bytes under
 * `attachments/blobs/<sha256>/00000, 00001...`. Before anything of it is used, the whole file is checked against its `integrity.json` (the `.eh3d` specification, EH3D-SPEC): a file that
 * does not match is refused. Nothing is sent anywhere and nothing is run: text and pictures are shown, any other kind can only be saved as a copy. GPL-3.0-or-later.
 */
import { Sha256, crc32 } from "./sha256";

export type Eh3dProblem = "not_zip" | "unsupported" | "damaged" | "integrity" | "too_large";

export class Eh3dError extends Error {
  constructor(public problem: Eh3dProblem) {
    super(problem);
  }
}

interface Entry {
  method: number;
  crc: number;
  packed: number;
  size: number;
  offset: number;
}

/** The most the viewer takes into memory: the index, a text or a picture it shows, a copy it saves. */
export const LIMITS = { index: 8 * 1024 * 1024, text: 1024 * 1024, image: 32 * 1024 * 1024, save: 256 * 1024 * 1024 };
// the limits of the specification for a whole file (chapter 5)
const MOST_ENTRIES = 50000;
const MOST_RECORD = 16 * 1024 * 1024;
const MOST_INTEGRITY = 64 * 1024 * 1024;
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

/** The entries of the central directory of a ZIP. A ZIP that is cut, has bytes after its end or names an entry twice is refused. */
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
    throw new Eh3dError(trailing || (head.length === 4 && u32(head, 0) === 0x04034b50) ? "damaged" : "not_zip");
  }
  if (u16(tail, end + 4) !== 0 || u16(tail, end + 6) !== 0) throw new Eh3dError("damaged");
  const count = u16(tail, end + 10);
  const length = u32(tail, end + 12);
  const start = u32(tail, end + 16);
  if (count === 0xffff || start === 0xffffffff || length === 0xffffffff) throw new Eh3dError("unsupported");
  if (count > MOST_ENTRIES) throw new Eh3dError("too_large");
  if (start + length > tailStart + end) throw new Eh3dError("damaged");
  const dir = await bytesOf(file, start, start + length);
  const out = new Map<string, Entry>();
  const seen = new Set<string>();
  const names = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let at = 0;
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > dir.length || u32(dir, at) !== 0x02014b50) throw new Eh3dError("damaged");
    const nameLength = u16(dir, at + 28);
    let name: string;
    try {
      name = names.decode(dir.subarray(at + 46, at + 46 + nameLength));
    } catch {
      throw new Eh3dError("damaged");
    }
    const key = name.normalize("NFC").toLowerCase();
    if (seen.has(key)) throw new Eh3dError("damaged");
    seen.add(key);
    const entry = { method: u16(dir, at + 10), crc: u32(dir, at + 16), packed: u32(dir, at + 20), size: u32(dir, at + 24), offset: u32(dir, at + 42) };
    total += entry.size;
    if (entry.size > (DATA_ROOTS.test(name) ? MOST_DATA_ENTRY : MOST_ENTRY) || total > MOST_TOTAL) throw new Eh3dError("too_large");
    if (entry.offset + 30 > start) throw new Eh3dError("damaged");
    out.set(name, entry);
    at += 46 + nameLength + u16(dir, at + 30) + u16(dir, at + 32);
  }
  if (at !== dir.length) throw new Eh3dError("damaged");
  return out;
}

/** Gives the content of an entry to `sink` in pieces. More or fewer bytes than announced, or another CRC-32, is refused. */
async function streamEntry(file: Blob, entry: Entry, sink: (piece: Uint8Array) => void): Promise<void> {
  const head = await bytesOf(file, entry.offset, entry.offset + 30);
  if (head.length < 30 || u32(head, 0) !== 0x04034b50) throw new Eh3dError("damaged");
  const from = entry.offset + 30 + u16(head, 26) + u16(head, 28);
  if (from + entry.packed > file.size) throw new Eh3dError("damaged");
  if (entry.method !== 0 && entry.method !== 8) throw new Eh3dError("unsupported");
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
    const stream = entry.method === 0 ? source : source.pipeThrough(new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > entry.size) {
        await reader.cancel();
        throw new Eh3dError("damaged");
      }
      crc = crc32(value, crc);
      sink(value);
    }
  } catch (e) {
    throw e instanceof Eh3dError ? e : new Eh3dError("damaged");
  }
  if (size !== entry.size || crc !== entry.crc) throw new Eh3dError("damaged");
}

/** The content of an entry, never more than it says it has (a file that unpacks to more is refused). */
export async function readEntry(file: Blob, entry: Entry, most: number): Promise<Uint8Array> {
  if (entry.size > most) throw new Eh3dError("too_large");
  const out = new Uint8Array(entry.size);
  let at = 0;
  await streamEntry(file, entry, (piece) => {
    out.set(piece, at);
    at += piece.length;
  });
  return out;
}

async function record(file: Blob, entry: Entry, most: number, problem: Eh3dProblem): Promise<Record<string, unknown>> {
  const bytes = await readEntry(file, entry, most);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Eh3dError(problem);
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Eh3dError(problem);
  return value as Record<string, unknown>;
}

/** Any 1.x is read, whatever it adds; another major, or a newer shape of `project.json`, is not. */
function checkVersions(project: Record<string, unknown>): void {
  if (typeof project.schema === "number" && project.schema > 1) throw new Eh3dError("unsupported");
  const format = project.format_version;
  if (typeof format !== "string" || !/^\d+\.\d+\.\d+$/.test(format)) throw new Eh3dError("damaged");
  const container = project.container_version;
  if (!format.startsWith("1.") || typeof container !== "string" || !/^1\.\d+$/.test(container)) throw new Eh3dError("unsupported");
}

/** Checks `integrity.json` against every entry of the file: each one but itself is listed, is there, and has that size and SHA-256. */
export async function verifyIntegrity(file: Blob, entries: Map<string, Entry>): Promise<void> {
  const own = entries.get("integrity.json");
  if (!own) throw new Eh3dError("integrity");
  const kept = await record(file, own, MOST_INTEGRITY, "integrity");
  const files = kept.files;
  if (kept.algorithm !== "sha256" || typeof files !== "object" || files === null || Array.isArray(files)) throw new Eh3dError("integrity");
  const listed = new Map(Object.entries(files as Record<string, unknown>));
  // the names first: a file with an entry too many or too few is refused without unpacking it
  if (listed.size !== entries.size - 1) throw new Eh3dError("integrity");
  for (const [name, entry] of entries) {
    if (name === "integrity.json") continue;
    const want = listed.get(name) as { sha256?: unknown; size?: unknown } | null | undefined;
    if (!want || want.size !== entry.size || typeof want.sha256 !== "string") throw new Eh3dError("integrity");
  }
  let since = 0;
  for (const [name, entry] of entries) {
    if (name === "integrity.json") continue;
    const hash = new Sha256();
    await streamEntry(file, entry, (piece) => hash.update(piece));
    if (hash.hex() !== (listed.get(name) as { sha256: string }).sha256) throw new Eh3dError("integrity");
    since += entry.size;
    if (since >= 16 * CHUNK) {
      since = 0;
      // lets the page draw while a large project is checked
      await new Promise((done) => setTimeout(done, 0));
    }
  }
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

function readIndex(text: string): Attachment[] {
  let index: unknown;
  try {
    index = JSON.parse(text);
  } catch {
    throw new Eh3dError("damaged");
  }
  const o = index as { schema?: unknown; attachments?: unknown };
  if (typeof o !== "object" || o === null || !Array.isArray(o.attachments)) throw new Eh3dError("damaged");
  if (o.schema !== 1) throw new Eh3dError("unsupported");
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

/** Opens a project only when the whole file matches its integrity record; branches and files nobody knows are accepted like any other. */
export async function openProject(file: Blob): Promise<Project> {
  const entries = await entriesOf(file);
  const project = entries.get("project.json");
  if (!project) throw new Eh3dError("not_zip");
  if (!entries.has("integrity.json")) throw new Eh3dError("integrity");
  checkVersions(await record(file, project, MOST_RECORD, "damaged"));
  await verifyIntegrity(file, entries);
  const index = entries.get("attachments/index.json");
  const attachments = index ? readIndex(new TextDecoder().decode(await readEntry(file, index, LIMITS.index))) : [];
  return { file, entries, attachments };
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
