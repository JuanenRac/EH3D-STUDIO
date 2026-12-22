// =============================================================================
// EH3D-STUDIO - src/services/folderprojects.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The project files (`.eh3d`) that the server lists from its own folder, read only: `GET /folder-projects` and `GET /folder-projects/{id}/branches` (role viewer, scope
 * `projects:read`). The server gives no path of the disk and no content of a file; a file that cannot be read comes as a row with its error code, so one bad file never fails the
 * list. The notes of a branch travel as codes that Studio says in its own language, and a code it does not know is shown as it is. An answer of a `schema` this program does not
 * know is refused. Nothing here writes anything. GPL-3.0-or-later.
 */
import { ApiError } from "../api";
import type { TextKey } from "../i18n";
import type { ServiceHttp } from "./http";

/** The document the server answers with; any other is refused. */
export const FOLDER_LIST_SCHEMA = "eh3d.project-list/1";

const MAX_ROWS = 500;
const MAX_BRANCHES = 200;

function plain(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const word = (x: unknown, max = 200): string => (typeof x === "string" ? x.slice(0, max) : "");
const unreadable = () => new ApiError(0, "bad_response", "");
const seg = (s: string) => encodeURIComponent(s);

/** The notes of a branch that the server says as codes, and the text that tells each one. */
export const BRANCH_CODES = ["unknown", "sealed", "encrypted", "signed", "out_of_date"] as const;
export type BranchCode = (typeof BRANCH_CODES)[number];

const BRANCH_CODE_TEXT: Record<BranchCode, TextKey> = {
  unknown: "fp_code_unknown",
  sealed: "fp_code_sealed",
  encrypted: "fp_code_encrypted",
  signed: "fp_code_signed",
  out_of_date: "fp_code_out_of_date",
};

/** The text key for a code of a branch, or null for a code this program does not know (it is then shown as the plain code). */
export function branchCodeKey(code: string): TextKey | null {
  return (BRANCH_CODES as readonly string[]).includes(code) ? BRANCH_CODE_TEXT[code as BranchCode] : null;
}

export interface FolderBranch {
  id: string;
  app: string;
  format: string;
  appVersion: string;
  files: number | null;
  hash: string;
  codes: string[];
}

export interface FolderRowError {
  code: string;
  message: string;
}

export interface FolderProject {
  file: string;
  name: string;
  id: string;
  branches: FolderBranch[];
  warnings: string[];
  /** Set for a file the server could not read (then there are no branches). */
  error: FolderRowError | null;
}

export interface FolderList {
  projects: FolderProject[];
  truncated: boolean;
}

export interface FolderBranches {
  id: string;
  name: string;
  branches: FolderBranch[];
  warnings: string[];
}

function parseBranch(b: unknown): FolderBranch[] {
  if (!plain(b) || word(b.id) === "") return [];
  return [
    {
      id: word(b.id),
      app: word(b.app, 80),
      format: word(b.format, 80),
      appVersion: word(b.app_version, 80),
      files: num(b.files),
      hash: word(b.hash, 128),
      codes: Array.isArray(b.codes) ? b.codes.slice(0, 20).flatMap((c) => (typeof c === "string" && c !== "" ? [c.slice(0, 60)] : [])) : [],
    },
  ];
}

const parseBranchList = (x: unknown): FolderBranch[] => (Array.isArray(x) ? x.slice(0, MAX_BRANCHES).flatMap(parseBranch) : []);
const parseWarnings = (x: unknown): string[] => (Array.isArray(x) ? x.slice(0, 50).flatMap((w) => (typeof w === "string" && w !== "" ? [w.slice(0, 60)] : [])) : []);

function checkSchema(x: Record<string, unknown>): void {
  if (x.schema !== FOLDER_LIST_SCHEMA) throw unreadable();
}

export function parseFolderList(x: unknown): FolderList {
  if (!plain(x) || !Array.isArray(x.projects)) throw unreadable();
  checkSchema(x);
  const projects = x.projects.slice(0, MAX_ROWS).flatMap((p): FolderProject[] => {
    if (!plain(p) || word(p.file) === "") return [];
    const e = plain(p.error) ? p.error : null;
    return [
      {
        file: word(p.file, 255),
        name: word(p.name, 200),
        id: word(p.id),
        branches: parseBranchList(p.branches),
        warnings: parseWarnings(p.warnings),
        error: e ? { code: word(e.code, 40) || "EH3D-PKG-000", message: word(e.message, 300) } : null,
      },
    ];
  });
  return { projects, truncated: x.truncated === true };
}

export function parseFolderBranches(x: unknown): FolderBranches {
  if (!plain(x) || !Array.isArray(x.branches)) throw unreadable();
  checkSchema(x);
  return { id: word(x.id), name: word(x.name, 200), branches: parseBranchList(x.branches), warnings: parseWarnings(x.warnings) };
}

export const readFolderProjects = async (http: ServiceHttp) => parseFolderList(await http.json<unknown>("GET", "/folder-projects"));
export const readFolderBranches = async (http: ServiceHttp, id: string) => parseFolderBranches(await http.json<unknown>("GET", `/folder-projects/${seg(id)}/branches`));

/** Whether the server says that it lists no project files (the setting `project_folder` is empty: the default), which is a plain fact and not a failure. */
export function folderIsOff(e: unknown): boolean {
  return e instanceof ApiError && e.code === "project_folder_off";
}
