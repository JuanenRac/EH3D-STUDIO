// =============================================================================
// EH3D-STUDIO - src/services/types.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The shapes of the four common services of EH3D-SERVER (docs/openapi.yaml of that repository: the tags `store`, `catalogs`, `work` and `auth`), with the names of
 * its schemas. Fields the pages do not read are not listed. GPL-3.0-or-later. */
import type { Role } from "../types";

// ---- the project store

export interface StoreLock {
  holder: string;
  since?: number;
  /** Seconds since 1970 at which the lock ends by itself. */
  expires: number;
}

export interface StoreFile {
  name: string;
  version: number;
  /** The SHA-256 of the current version: also its tag (`ETag`). */
  sha256: string;
  size: number;
  at?: number;
  by?: string;
}

export interface StoreVersion {
  version: number;
  sha256: string;
  size: number;
  at?: number;
  by?: string;
  comment?: string;
}

export interface StoreProjectSummary {
  id: string;
  app: string;
  name: string;
  owner: string;
  created?: number;
  updated?: number;
  etag: string;
  deleted?: boolean;
  files?: number;
  locked?: boolean;
}

export interface StoreProjectPage {
  total: number;
  offset: number;
  limit: number;
  items: StoreProjectSummary[];
}

export interface StoreProject {
  id: string;
  app: string;
  name: string;
  owner: string;
  created?: number;
  updated?: number;
  etag: string;
  deleted?: boolean;
  bytes?: number;
  lock?: StoreLock | null;
  files: StoreFile[];
}

export interface StoreVersionList {
  name: string;
  versions: StoreVersion[];
}

export interface StoreLockState {
  lock: StoreLock | null;
}

/** The version written; `unchanged` is true when the bytes were those of the current version and no version was made. */
export type StoreWriteResult = StoreVersion & { name: string; unchanged: boolean };

export interface StoreImportResult {
  imported: number;
  unchanged: number;
  files: { name: string; version: number; unchanged: boolean }[];
}

// ---- machine plugins, the queue of jobs and the notifications

export interface PluginInfo {
  kind: string;
  title: string;
  capabilities: Record<string, unknown>;
  manages_machines: boolean;
}

export interface WorkMachineInfo {
  id: string;
  name: string;
  plugin: string;
  state: "idle" | "busy";
  job?: string | null;
  capabilities?: Record<string, unknown>;
  /** What the plugin says of the machine besides its state: the interlocks (`latched`, `estop_latched`, `alarm`) and, for the plugins that have only run against a simulator, `evidence: "simulator"` and `simulator_only: true`. */
  detail?: Record<string, unknown>;
}

export interface NewWorkMachine {
  id: string;
  name: string;
  plugin: string;
  settings?: Record<string, unknown>;
}

export type WorkState = "queued" | "running" | "paused" | "stopping" | "done" | "failed" | "cancelled";
export const WORK_STATES: WorkState[] = ["queued", "running", "paused", "stopping", "done", "failed", "cancelled"];

export interface WorkHistoryEntry {
  at: number;
  state: WorkState;
  by: string;
  note?: string;
}

export interface WorkJobSummary {
  id: string;
  machine: string;
  plugin: string;
  app?: string;
  name?: string;
  owner?: string;
  by?: string;
  state: WorkState;
  created?: number;
  started?: number | null;
  finished?: number | null;
  done?: number;
  total?: number;
  percent?: number;
  message?: string;
  /** The place among the queued jobs of its machine (1 is the next); 0 when it is not queued. */
  position?: number;
  /** The hash of what the job will do, made when it was prepared: the one a person authorises and a start may name. Empty for a job prepared before the hash existed. */
  toolpath_sha256?: string;
  /** Who authorised which hash and when; null while nobody has. */
  authorization?: WorkAuthorization | null;
  /** Only when true: the queue never starts the job by itself. */
  held?: boolean;
  /** Only when true: made from a program file of a phone; it is started here or at a panel, never from a phone. */
  from_phone?: boolean;
}

export interface WorkAuthorization {
  by: string;
  at: number;
  toolpath_sha256: string;
}

export interface WorkJob extends WorkJobSummary {
  native?: string;
  view?: unknown;
  history?: WorkHistoryEntry[];
}

export interface WorkJobPage {
  total: number;
  offset: number;
  limit: number;
  items: WorkJobSummary[];
}

export interface NewWorkJob {
  machine: string;
  request: Record<string, unknown>;
  name?: string;
  app?: string;
}

export interface WorkNotification {
  id: number;
  at?: number;
  kind: string;
  title: string;
  data?: Record<string, unknown>;
  read: boolean;
}

/** The second version of the request of a drilling or routing job: where each tool sits in the bar of the tool changer (docs/ATC_CHAIN.md of EH3D-SERVER). */
export interface RackSlot {
  tool: number;
  place: number;
}

export interface JobRackV2 {
  first?: number;
  carry_in?: boolean;
  carry_out?: boolean;
  slots?: RackSlot[];
  carry_slot?: number;
}

// ---- the single login

export interface AuthClaims {
  name: string;
  role: Role;
  is_token: boolean;
  app?: string | null;
  session_id?: string | null;
  created?: number | null;
  last_seen?: number | null;
  expires?: number | null;
  token_id?: string | null;
  template?: string | null;
  scopes?: string[] | null;
}

export interface AuthSession {
  id: string;
  name: string;
  role: Role;
  app: string;
  created: number;
  last_seen?: number;
  expires: number;
  ip?: string;
  current: boolean;
}

export interface AuthPolicySwitch {
  key: string;
  value: unknown;
  safe: boolean;
}

export interface AuthPolicy {
  switches: AuthPolicySwitch[];
  /** The keys that are looser than the recommended value. */
  attention: string[];
  extra_apps: string[];
  /** The keys `PUT /auth/policy` can change while the server runs (absent on a server that cannot change any). */
  editable?: string[];
  /** The `editable` keys whose change is kept at once but is read when the server starts (absent on a server that has none). */
  restart_required?: string[];
}

/** A station registered with the server (`GET /auth/stations`): a computer or a panel of the workshop whose logins count as made there, not on a phone. */
export interface AuthStation {
  id: string;
  name: string;
  app: string;
  created: number;
  /** A login at this station of a person with the second step on is not asked for a code. Off unless an administrator switched it on; a server without it does not say. */
  login_without_code?: boolean;
}

/** A new station: its key (`eh3dst_...`) comes this once. */
export interface NewAuthStation extends AuthStation {
  key: string;
}

/** One token of a program as `GET /auth/keys` lists it: the identifier and the age, never the secret. */
export interface AuthKeyToken {
  id: string;
  name: string;
  role: string;
  created: number;
  last_used?: number | null;
  expires?: number | null;
  age_s: number;
  template?: string | null;
}

export interface AuthKeys {
  tokens: AuthKeyToken[];
  /** `spki` is the pin of the public key and `pin_code` the text of the pairing QR code; an older server sends neither. */
  tls: { configured: boolean; sha256: string | null; spki?: string | null; pin_code?: string | null };
}

/** The limits of the store of an application and what it uses (`GET /apps/{app}/quota`). */
export interface AppQuota {
  app: string;
  limits: { project_max_mb: number; project_max_file_mb: number; project_max_files: number; project_max_projects: number };
  usage: { projects_in_app: number; projects_left: number; visible_projects: number; bytes: number; files: number };
  projects: { id: string; name: string; bytes: number; files: number; bytes_left: number; files_left: number }[];
}

export interface AuthApps {
  apps: string[];
  known_only: boolean;
}
