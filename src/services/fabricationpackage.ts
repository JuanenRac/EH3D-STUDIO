// =============================================================================
// EH3D-STUDIO - src/services/fabricationpackage.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The package for a factory and the return of its lots (docs/FABRICATION.md of EH3D-SERVER, docs/SIGN_REQUEST.md of EH3D-COMMON): what Studio sends and what it refuses by itself.
 * The signature of a package is made outside the browser with `eh3d-project sign-request`: Studio takes the public key only, gives the request to save and takes back the signature.
 * The results of a factory are always sent with its public key; Studio never asks the server to take them without a signature that verifies, and refuses results of another
 * project before they are sent. GPL-3.0-or-later.
 */
import { entriesOf, readEntry } from "./eh3d";
import type { ServiceHttp } from "./http";
import { Sha256 } from "./sha256";
import { strictJson } from "./strictjson";

export interface ProfileInfo {
  profile: string;
  branches: string[];
}
/** The profiles of the suite, used when a server does not list them. */
export const SUITE_PROFILES: ProfileInfo[] = [
  { profile: "pcb-fab", branches: ["manufacturing"] },
  { profile: "assembly", branches: ["manufacturing", "pnp", "assembly"] },
  { profile: "ems", branches: ["manufacturing", "pcb", "pnp", "assembly", "3dp", "cnc", "laser", "firmware", "test", "product"] },
  { profile: "developer", branches: ["*"] },
  { profile: "return", branches: ["production"] },
];
/** The sources: they leave a package only when a person ticks their box, and only an administrator may. */
export const SOURCE_WORDS = ["code", "cad", "origin"] as const;
export type SourceWord = (typeof SOURCE_WORDS)[number];
/** The fewest characters of the password of an encrypted branch, as the server asks. */
export const BRANCH_PASSWORD_MIN = 12;
/** The most bytes of a package that is downloaded or of a return that is sent. */
export const MOST_PACKAGE = 256 * 1024 * 1024;
const MOST_PROJECT_RECORD = 16 * 1024 * 1024;
const NOT_ENCRYPTED = ["common", "firmware", "production"];

/** Whether a profile takes a branch of the project by itself (the rules of `eh3d-project export`). `common` always goes and is not asked. */
export function takenByProfile(profile: ProfileInfo, id: string): boolean {
  if (id === "attachments" || id === "docs/project" || id.startsWith("x-")) return false;
  const listed = (name: string) => profile.branches.includes(name) || profile.branches.includes("*");
  return listed(id.startsWith("docs/") ? id.slice(5) : id);
}

/** The branches a person chooses with a box of their own: `common` always goes and the sources have their own boxes. */
export function choosableBranches(ids: readonly string[]): string[] {
  return ids.filter((id) => id !== "common" && !["code", "cad", "docs/code", "docs/cad"].includes(id));
}

export interface ExportBody {
  profile: string;
  include: string[];
  exclude: string[];
  mark: SourceWord[];
  revision?: string;
}

/** The request of an export: the profile and what the person changed in it. A source that is not ticked is left out, whatever the profile says. */
export function exportBody(profile: ProfileInfo, ids: readonly string[], chosen: ReadonlySet<string>, sources: ReadonlySet<SourceWord>, revision: string): ExportBody {
  const offered = choosableBranches(ids);
  const include = offered.filter((id) => chosen.has(id) && !takenByProfile(profile, id));
  const exclude = offered.filter((id) => !chosen.has(id) && takenByProfile(profile, id));
  for (const word of ["code", "cad"] as const) if (!sources.has(word) && ids.includes(word)) exclude.push(word);
  return { profile: profile.profile, include, exclude, mark: SOURCE_WORDS.filter((w) => sources.has(w)), ...(revision.trim() ? { revision: revision.trim() } : {}) };
}

export interface PackagePlan {
  files: { name: string; size: number }[];
  left_out: string[];
  warnings: string[];
}
export interface Prepared extends PackagePlan {
  export_id: string;
  algorithm: string;
  key_id: string;
  to_sign: string;
  expires_s: number;
}

/** The branches of a planned package that may be encrypted. */
export function encryptableBranches(ids: readonly string[], plan: PackagePlan): string[] {
  return ids.filter((id) => !NOT_ENCRYPTED.includes(id) && !id.startsWith("docs/") && plan.files.some((f) => f.name.startsWith(`${id}/`)));
}

/** The public key of a `.pub` file (64 hexadecimal digits), `"secret"` for a secret key file, which is refused, and `null` for anything else. */
export function publicKeyOf(text: string): string | "secret" | null {
  if (text.length > 512) return null;
  const [header, key] = text.split("\n").map((l) => l.trim());
  if (header?.startsWith("eh3d-ed25519-secret") || header?.startsWith("eh3d-ed25519-locked")) return "secret";
  return header === "eh3d-ed25519-public-v1" && /^[0-9a-fA-F]{64}$/.test(key ?? "") ? key.toLowerCase() : null;
}

/** The identifier of a public key, as a signature record names it. */
export function keyIdOf(publicKey: string): string {
  const bytes = new Uint8Array(publicKey.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(publicKey.slice(2 * i, 2 * i + 2), 16);
  const hash = new Sha256();
  hash.update(bytes);
  return `ed25519:${hash.hex().slice(0, 32)}`;
}

/** Whether what the server asks to sign is the record of a package of this project, for this key. */
export function asksForThisProject(prepared: Prepared, projectId: string, publicKey: string): boolean {
  if (prepared.algorithm !== "ed25519" || prepared.key_id !== keyIdOf(publicKey)) return false;
  const label = "eh3d-project-signature-v1\n";
  try {
    const bytes = Uint8Array.from(atob(prepared.to_sign), (c) => c.charCodeAt(0));
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (!text.startsWith(label)) return false;
    const record = strictJson(text.slice(label.length)) as { id?: unknown };
    return record.id === projectId;
  } catch {
    return false;
  }
}

/** The answer of `eh3d-project sign-request` for this export, or `null`. */
export function signedFor(text: string, exportId: string): { export_id: string; signature: string } | null {
  try {
    const found = JSON.parse(text) as { export_id?: unknown; signature?: unknown };
    if (found.export_id !== exportId || typeof found.signature !== "string" || !/^[0-9a-fA-F]{128}$/.test(found.signature)) return null;
    return { export_id: exportId, signature: found.signature };
  } catch {
    return null;
  }
}

/** The command a person runs on the computer that holds the key. `--source` makes the command refuse a request for another project. */
export function signCommand(source: string): string {
  const name = /^[A-Za-z0-9._-]+$/.test(source) ? source : "product.eh3d";
  return `eh3d-project sign-request prepare.json --key owner.key --source ${name} --out sign.json`;
}

/** The identifier of the project of an `.eh3d` file, read in the browser; it throws when the file cannot be read. */
export async function projectIdOf(file: Blob): Promise<string> {
  const entry = (await entriesOf(file)).get("project.json");
  if (!entry) throw new Error("no project.json");
  const record = strictJson(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await readEntry(file, entry, MOST_PROJECT_RECORD))) as { id?: unknown };
  if (typeof record?.id !== "string" || record.id === "") throw new Error("no project id");
  return record.id;
}

export interface ReturnedLot {
  lot: string;
  units: number;
  failed: number;
  notes: string[];
  signature: string | null;
  present: boolean;
  conflict: boolean;
}
export interface Returned {
  tag: string;
  lots: ReturnedLot[];
  verified: boolean;
  note_warning: string | null;
}

export interface Unit {
  serial: string;
  result: string;
  station?: string;
  operator?: string;
  at?: string;
  programmed?: { target: string; image: string; sha256: string; verified: boolean }[];
  test?: { plan: string; version: number; steps: { id: string; pass: boolean; value?: unknown }[] };
}
export interface Issue {
  code: string;
  serial?: string;
  step?: string;
  action?: string;
  note?: string;
}
export interface Lot {
  record: { lot: string; quantity: number; prototype?: boolean; [more: string]: unknown };
  units: Unit[];
  issues: Issue[];
}

export class PackageClient {
  constructor(
    private http: ServiceHttp,
    private app: string,
    private project: string,
  ) {}

  private base(rest: string): string {
    return `/apps/${encodeURIComponent(this.app)}/projects/${encodeURIComponent(this.project)}/fabrication${rest}`;
  }

  plan = (file: string, body: ExportBody) => this.http.json<PackagePlan>("POST", this.base("/export/plan"), { query: { file }, json: body, transfer: true });

  /** Gives the answer and its text as it came, which is what `sign-request` reads. */
  prepare = async (file: string, body: ExportBody, publicKey: string, encrypt: Record<string, string>): Promise<{ prepared: Prepared; text: string }> => {
    const reply = await this.http.send("POST", this.base("/export/prepare"), {
      query: { file },
      json: { ...body, public_key: publicKey, ...(Object.keys(encrypt).length ? { encrypt } : {}) },
      transfer: true,
    });
    const text = new TextDecoder().decode(reply.body);
    return { prepared: JSON.parse(text) as Prepared, text };
  };

  sign = async (signed: { export_id: string; signature: string }): Promise<{ bytes: Uint8Array; name: string | null }> => {
    const reply = await this.http.send("POST", this.base("/export/sign"), { json: signed, transfer: true, limitMs: 300000, maxDownload: MOST_PACKAGE });
    const name = /filename="([A-Za-z0-9._-]+)"/.exec(reply.headers.get("content-disposition") ?? "");
    return { bytes: reply.body, name: name ? name[1] : null };
  };

  private results = <T>(rest: string, bytes: Uint8Array, query: Record<string, string | boolean | undefined>, headers?: Record<string, string>) =>
    this.http
      .send("POST", this.base(rest), { query, headers, bytes, transfer: true, limitMs: 300000, maxUpload: MOST_PACKAGE })
      .then((reply) => JSON.parse(new TextDecoder().decode(reply.body)) as T);

  /** Checks a return against the key of the factory; nothing is written. */
  inspect = (file: string, bytes: Uint8Array, publicKey: string) => this.results<Returned>("/results/inspect", bytes, { file, pubkey: publicKey });

  /** Imports the lots from the version that was inspected. `replace` only after a person said so. */
  importResults = (file: string, bytes: Uint8Array, publicKey: string, tag: string, replace: boolean) =>
    this.results<Returned>("/results", bytes, { file, pubkey: publicKey, replace: replace || undefined }, { "if-match": `"${tag}"` });

  lots = async (file: string): Promise<Record<string, Lot>> =>
    (await this.http.json<{ lots?: Record<string, Lot> }>("GET", this.base("/branches/production"), { query: { file }, transfer: true })).lots ?? {};
}
