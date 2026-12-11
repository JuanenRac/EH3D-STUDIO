// =============================================================================
// EH3D-STUDIO - src/releaseupload.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What is needed of the folder of a release to upload it to the server: which release it is (its record, `eh3d-release.json`), the files that the server takes (five;
 * four for the Android app, whose signature is inside the APK) and which of them are missing. Nothing here decides whether the release is good: the update helper of the server checks the signature, the hash and the version itself. */

export const RECORD = "eh3d-release.json";

export type ReleaseComponent = "server" | "studio" | "android";
export const RELEASE_COMPONENTS: readonly ReleaseComponent[] = ["server", "studio", "android"];
/** The name a release of the Android app gives its package. */
export const APK = "EH3D-ANDROID-CONTROL-release.apk";
const REPOSITORIES: Record<string, ReleaseComponent> = { "EH3D-SERVER": "server", "EH3D-STUDIO": "studio", "EH3D-ANDROID-CONTROL": "android" };

export interface ReleaseRecord {
  component: ReleaseComponent;
  version: string;
  files: { name: string; size: number | null }[];
}

const VERSION = /^\d+(\.\d+){0,3}$/;

/** The record of a release of the server, of Studio or of the Android app, or null when the text is not one. */
export function readRecord(text: string): ReleaseRecord | null {
  try {
    const d = JSON.parse(text) as { format?: unknown; repository?: unknown; version?: unknown; files?: unknown };
    const repository = typeof d.repository === "string" ? (d.repository.split("/").pop() ?? "") : "";
    const component = REPOSITORIES[repository] ?? null;
    if (d.format !== "eh3d-release" || !component || typeof d.version !== "string" || !VERSION.test(d.version) || !Array.isArray(d.files)) return null;
    const files = (d.files as { name?: unknown; size?: unknown }[]).flatMap((f) => (typeof f?.name === "string" ? [{ name: f.name, size: typeof f.size === "number" ? f.size : null }] : []));
    return { component, version: d.version, files };
  } catch {
    return null;
  }
}

export function packageName(component: ReleaseComponent, version: string, arch: string): string {
  if (component === "android") return APK;
  return component === "server" ? `eh3d-server-${version}-linux-${arch}.tar.gz` : `eh3d-studio-${version}.tar.gz`;
}

/** The files of a release, in the order they are sent (the package last, so a broken upload never looks complete). */
export function requiredFiles(component: ReleaseComponent, version: string, arch: string): string[] {
  const file = packageName(component, version, arch);
  const signature = component === "android" ? [] : [`${file}.sig`];
  return [RECORD, `${RECORD}.sig`, `${file}.sha256`, ...signature, file];
}

export type PlanProblem = "no_record" | "bad_record" | "other_machine" | "too_big" | "size_differs";

export interface ReleasePlan<F> {
  record: ReleaseRecord | null;
  /** The files of the release, each with the chosen file or null when it was not chosen. */
  needed: { name: string; file: F | null }[];
  missing: string[];
  /** How many chosen files are not part of what is sent (packages for other machines and the like). */
  ignored: number;
  problem: PlanProblem | null;
  ready: boolean;
}

/** What would be uploaded of the chosen files. `record` is null when there is no `eh3d-release.json` among them or when it cannot be read as one. */
export function planRelease<F extends { name: string; size: number }>(chosen: F[], record: ReleaseRecord | null, server: { arch: string; max_mb: number }): ReleasePlan<F> {
  const byName = new Map(chosen.map((f) => [f.name, f]));
  const none = (problem: PlanProblem): ReleasePlan<F> => ({ record, needed: [], missing: [], ignored: 0, problem, ready: false });
  if (!record) return none(byName.has(RECORD) ? "bad_record" : "no_record");
  const file = packageName(record.component, record.version, server.arch);
  const listed = record.files.find((f) => f.name === file);
  if (!listed) return none("other_machine");
  const needed = requiredFiles(record.component, record.version, server.arch).map((name) => ({ name, file: byName.get(name) ?? null }));
  const missing = needed.filter((n) => !n.file).map((n) => n.name);
  const found = byName.get(file);
  const problem: PlanProblem | null = !found ? null : found.size > server.max_mb * 1024 * 1024 ? "too_big" : listed.size !== null && listed.size !== found.size ? "size_differs" : null;
  return { record, needed, missing, ignored: chosen.length - (needed.length - missing.length), problem, ready: missing.length === 0 && problem === null };
}

/** What already waits in the server for a component: the version its package names (empty for the Android app, whose package names none) and what is still missing. Null when nothing waits. */
export function waitingRelease(component: ReleaseComponent, files: { name: string }[], arch: string): { version: string | null; missing: string[] } | null {
  if (files.length === 0) return null;
  const names = new Set(files.map((f) => f.name));
  if (component === "android") {
    return { version: names.has(APK) ? "" : null, missing: requiredFiles(component, "", arch).filter((n) => !names.has(n)) };
  }
  const prefix = component === "server" ? "eh3d-server-" : "eh3d-studio-";
  const end = component === "server" ? `-linux-${arch}.tar.gz` : ".tar.gz";
  const found = [...names].find((n) => n.startsWith(prefix) && n.endsWith(end));
  const version = found ? found.slice(prefix.length, found.length - end.length) : null;
  const missing = version ? requiredFiles(component, version, arch).filter((n) => !names.has(n)) : [RECORD, `${RECORD}.sig`].filter((n) => !names.has(n)).concat(`${prefix}VERSION${end}`);
  return { version, missing };
}

/** Whether `version` is lower than the installed one (the server refuses to go back). False when either cannot be read. */
export function olderThan(version: string, installed: string | null | undefined): boolean {
  if (!installed || !VERSION.test(installed) || !VERSION.test(version)) return false;
  const a = version.split(".").map(Number);
  const b = installed.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const [x, y] = [a[i] ?? 0, b[i] ?? 0];
    if (x !== y) return x < y;
  }
  return false;
}
