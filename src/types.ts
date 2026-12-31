// =============================================================================
// EH3D-STUDIO - src/types.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The shapes the server answers with (docs/API.md of EH3D-SERVER). Fields the pages do not read are not listed. GPL-3.0-or-later. */

export type Role = "viewer" | "operator" | "admin";
export const ROLES: Role[] = ["viewer", "operator", "admin"];

/** What `GET /system/health` says of the computer of the server; a figure its system does not offer is null. */
export interface SystemHealth {
  cpu: { cores: number | null; usage_pct: number | null; load_1m: number | null };
  memory: { total_mb: number; available_mb: number; used_pct: number } | null;
  disk: { total_mb: number; free_mb: number; used_pct: number } | null;
  temperature_c: number | null;
  warnings: string[];
}

/** What `GET /system/restore` says: whether backups are on, and the restore that waits for the next start. */
/** The password of the login asked again, with the code of the second step (empty when the person has none). */
export interface AccountProof {
  password: string;
  code: string;
}

export interface RestoreState {
  enabled: boolean;
  max_mb: number;
  uploaded_bytes: number | null;
  pending: { server_version: string; created: number } | null;
}

export interface Health {
  name: string;
  version: string;
  /** Only for whoever is logged in: the switches this build and these settings have (`serial`, `studio`, `updates`, `url_token`, `local_until_setup`, `trust_forwarded_for`, `exit_on_panic`, `persist_sessions`). */
  features?: Record<string, boolean>;
}

export interface Session {
  name: string;
  role: Role;
  is_token: boolean;
}

export interface UserInfo {
  name: string;
  role: Role;
  disabled: boolean;
  /** Whether the person signs in with a second step; a server without it does not say. */
  totp?: boolean;
}

/** What `GET /auth/totp` says about the second step of the person. */
export interface TotpState {
  enabled: boolean;
  recovery_left: number;
}

/** The secret of the authenticator app, shown once while it waits for its first code. */
export interface TotpSetup {
  secret: string;
  uri: string;
}

export interface TokenInfo {
  id: string;
  name: string;
  role: Role;
  created: number;
  /** When the program last used it (seconds since 1970); null while it never did. */
  last_used?: number | null;
  /** When it stops working (seconds since 1970); null for one that does not expire. */
  expires?: number | null;
  /** What the token is limited to; null or absent: all that its role allows. */
  scopes?: string[] | null;
  /** The kind of program it was made for, when it was made from a template. */
  template?: string | null;
}

export interface NewToken {
  id: string;
  /** Shown once: the server keeps only its hash. */
  token: string;
}

export type ConnectionKind = "node" | "demo" | "grbl";
export const CONNECTION_KINDS: ConnectionKind[] = ["demo", "node", "grbl"];

export interface Machine {
  id: string;
  name: string;
  model: string;
  station: string;
  connection: { kind: ConnectionKind; address: string; token_set: boolean; port?: string; baud?: number };
  dcf: string;
  rcf: string;
  cfg: string;
  spindle?: SpindleId | "";
  spindle_guard?: string;
  /** Whether the G-code jobs of this machine may carry the `$` lines of GRBL (off unless an administrator turned it on). */
  allow_dollar?: boolean;
  /** What the machine carries for a G-code job: `laser`, `spindle` or empty when it is not said. */
  tool_head?: string;
  /** Keep-out boxes and their margin; a server of before leaves both out. */
  keepouts?: string[];
  keepout_margin_mm?: number;
}

/** What is sent to create or change a machine; an empty node token keeps the stored one. */
/** The limits of one spindle (`docs/API.md` of EH3D-SERVER, "the spindle of the machine"). */
export interface SpindleLimits {
  min_rpm: number;
  max_rpm: number;
  power_w: number;
  max_xy_mm_min: number;
  max_z_mm_min: number;
  max_bit_mm: number;
}

export type SpindleId = "original" | "vfd";
export type SpindleGuard = "reject" | "warn";
export const SPINDLE_IDS: SpindleId[] = ["original", "vfd"];

/** The spindle a machine carries, what happens to a job beyond it, and the top speed its node should be set to. */
export interface SpindleView {
  spindle: SpindleId | "";
  guard: SpindleGuard;
  limits: Record<SpindleId, SpindleLimits>;
  active: SpindleLimits | null;
  node_max_rpm: number | null;
}

/** One thing a job asks for beyond the spindle (`spindle_warnings` of the view, when the machine's switch is on `warn`). */
export interface SpindleFinding {
  code: "rpm_above_max" | "rpm_below_min" | "feed_xy_above_max" | "feed_z_above_max";
  tool: number;
  value: number;
  limit: number;
}

export interface MachineInput {
  /** The boxes of the table where the tool must not go, `name x0 y0 z0 x1 y1 z1` in mm of the machine. */
  keepouts?: string[];
  keepout_margin_mm?: number;
  id: string;
  name: string;
  model: string;
  station: string;
  connection: { kind: ConnectionKind; address?: string; token?: string; port?: string; baud?: number };
  dcf: string;
  rcf: string;
  cfg: string;
  /** The safety switch of the `$` lines of GRBL; only an administrator may send it, and an update that leaves it out keeps it. */
  allow_dollar?: boolean;
  /** What the machine carries for a G-code job: `laser`, `spindle` or empty when it is not said. */
  tool_head?: string;
}

/** What a job is: a drilling job, a routing job, or the free G-code program of a GRBL machine or of the simulator. */
export type JobKind = "drill" | "route" | "gcode";
export const JOB_KINDS: JobKind[] = ["drill", "route", "gcode"];

/** What a job waits for: a tool change or the spindle start (drilling and routing), a hold of the operator or the wait before the first move of a job that goes on (G-code). */
export interface JobPause {
  kind: "tool_change" | "spindle_start" | "hold" | "resume" | string;
  tool?: number;
  /** Identifies this question: a new one every time the job stops to ask. Sent back with the answer; a server of an earlier version does not give it. */
  question?: string;
  /** A job that goes on after a stop waits a second time, before the spindle or the laser is switched on again (`kind` is still `resume`). */
  power_on?: boolean;
  /** A job that goes on after a stop waits with the head over the point, before the tool goes down into the work (`kind` is still `resume`). */
  plunge?: boolean;
}

/** What `GET /jobs/:id/request` answers: the request of the job as it came, and where a stopped job goes on from (`null` for a job that did not stop). */
export interface SavedRequest {
  id: string;
  machine: string;
  kind: JobKind;
  name: string;
  state: JobState;
  resumed_from: string;
  next_skip: number | null;
  request: Record<string, unknown>;
}

export type JobState = "ready" | "connecting" | "running" | "waiting_operator" | "done" | "cancelled" | "failed";
export const JOB_STATES: JobState[] = ["ready", "connecting", "running", "waiting_operator", "done", "cancelled", "failed"];

export interface JobSummary {
  id: string;
  machine: string;
  name: string;
  kind: JobKind;
  state: JobState;
  created: number;
  started: number | null;
  finished: number | null;
  by: string;
  /** Who started it and who stopped it (empty when nobody did). */
  started_by?: string;
  stopped_by?: string;
  items_total: number;
  items_done: number;
  holes_total: number;
  holes_done: number;
  /** A G-code job: the line of the program text it has got to, which is where a job that goes on starts from; 0 for the others. */
  line?: number;
  /** The job this one goes on from (made by `resume-from`); empty for the others. */
  resumed_from?: string;
  message: string | null;
  pause: JobPause | null;
  estimate_s: number | null;
}

/** How far each axis goes in the exact plan (X, Y, Z, in mm from the switches) and how long the movements take. */
export interface DryRunView {
  min_mm: [number, number, number];
  max_mm: [number, number, number];
  end_mm: [number, number, number];
  steps: number;
  seconds: number;
  within_course: boolean;
}

/** One thing that looks wrong in the work (`values` are the numbers it is about, in mm; `axis` is X, Y or Z for out_of_course). */
export interface WorkWarning {
  code:
    | "tiny"
    | "too_big"
    | "far"
    | "scale"
    | "out_of_course"
    | "units_supposed"
    | "cutter_paths_as_sent"
    | "compensate_without_cutter"
    | "rack_needs_v2"
    | "rack_no_changer"
    | "rack_unknown_field"
    | "request_version_newer";
  axis?: string;
  values: number[];
  /** What the warning is about when it names something (the field of a rack that the server does not know). */
  detail?: string;
}

/** What a client draws and follows (docs/API.md of EH3D-SERVER, "the view"). */
export interface JobView {
  kind: JobKind;
  name: string;
  tools: { number: number; spindle_rpm: number | null; count: number; feed_mm_min: number | null; depth_mm: number | null; iterations: number | null }[];
  holes: { tool: number; x_mm: number; y_mm: number }[];
  paths: { pen?: number; tool?: number; points_mm: [number, number][] }[];
  bounds_mm: [number, number, number, number] | null;
  items: number;
  hole_ends: number[];
  estimate_s: number | null;
  travel_mm: number | null;
  spindle_warnings?: SpindleFinding[];
  /** The dry run of the exact plan (absent for a G-code job) and what looks wrong in the work, as the server found them. */
  dry_run?: DryRunView | null;
  warnings?: WorkWarning[];
  /** A routing job on a machine that declares its cutter: whether the paths were moved by its radius (absent: the machine declares none). */
  cutter_applied?: boolean;
  /** The tools (or pens) that were switched off and how many holes or paths were already done, as the server left them out. */
  skipped_tools?: number[];
  skipped?: number;
}

export interface Job extends JobSummary {
  view: JobView | null;
}

export type MachineState = "idle" | "busy" | "waiting";

export interface FleetJob {
  id: string;
  name: string;
  kind: string;
  state: string;
  percent: number;
  items_done: number;
  items_total: number;
  pause: JobPause | null;
}

export interface FleetMachine {
  id: string;
  name: string;
  model: string;
  station: string;
  connection: string;
  state: MachineState;
  job: FleetJob | null;
  ready: number;
}

/** What the server says about the updates of the installed services (see docs/API.md of EH3D-SERVER). */
export interface UpdateComponent {
  id: string;
  name: string;
  installed: string | null;
  latest: string | null;
  newer: boolean;
  /** The version that the last update left behind, when the helper knows it. A server that is older leaves it, and `can_undo`, out. */
  previous?: string | null;
  /** The version left behind is kept and can be put back. */
  can_undo?: boolean;
  url: string | null;
  published: string | null;
  /** The text of the latest release (its CHANGELOG section). A server that is older leaves it out. */
  notes?: string;
}

export type UpdateState = "idle" | "checking" | "updating" | "done" | "error";
export type StepState = "pending" | "running" | "done" | "failed" | "skipped";

/** A step of an update job: `<component>.<download|verify|install|restart>`. */
export interface UpdateStep {
  id: string;
  state: StepState;
  percent: number;
}

/** A job that the helper did before. */
export interface UpdateHistoryEntry {
  id: string;
  started: number;
  kind: string;
  label: string;
  state: "done" | "failed";
}

/** A restart of the server that the helper left waiting for a person, because it could not tell whether a job runs (`restart` of `GET /updates`). */
export interface RestartWaiting {
  id: string;
  why: "damaged" | "old";
  /** What the last mark of the open jobs said, and how old it was; null when it did not say. */
  mark_jobs?: number | null;
  mark_age_s?: number | null;
  discards: { jobs_known: boolean; jobs: { id: string; machine: string; name: string; state: string }[]; logins_end: boolean };
}

export interface UpdatesView {
  /** A server of before leaves it out. */
  restart?: RestartWaiting | null;
  enabled: boolean;
  pending: boolean;
  state: UpdateState;
  message: string;
  log: string[];
  /** How much of the whole job is done (0 to 100). A server that is older leaves it, the steps and the history out. */
  percent?: number;
  steps?: UpdateStep[];
  history?: UpdateHistoryEntry[];
  components: UpdateComponent[];
  /** Installing a release from its files; a server of before leaves it out. */
  upload?: UploadState;
  /** The Android app the server offers to the phones (`GET /api/v1/app/android`). */
  app?: { offered: boolean; available: boolean; version?: string; version_code?: number };
}

export interface UploadState {
  /** The switch `update_allow_upload` of the server. */
  allowed: boolean;
  max_mb: number;
  /** The processor of the server: the package of a release of the server has to be for it. */
  arch: string;
  /** What was uploaded and waits to be installed, by component. */
  files: Record<string, { name: string; size: number }[]>;
}

export interface Fleet {
  stations: { id: string; machines: string[] }[];
  machines: FleetMachine[];
  summary: { machines: number; idle: number; busy: number; waiting: number; stations: number };
}

/** What the node of the drill head says about itself (`GET /api/v1/machines/:id/head/status`, the answer of EH3D-NODE-BUNGARD-AUX). */
export interface HeadStatus {
  node: string;
  version: string;
  camera: boolean;
  camera_model?: string;
  laser: boolean;
  rpm_sensor: boolean;
  rpm: number;
  temp_c: number | null;
  heat: "ok" | "warm" | "hot" | "unknown";
  protect_open: boolean;
  uptime_s: number;
}

/** One measure of the table under the head. */
export interface HeadMeasure {
  ok: boolean;
  why?: string;
  distance_mm: number;
  sigma_mm: number;
  asked: number;
  used: number;
  rejected: number;
}

/** The ring of LEDs around the camera of the drill head, as the node says it (`GET .../head/light`). */
export interface HeadLight {
  on: boolean;
  level: number;
  max_level?: number;
  tone?: string;
  sectors?: string;
  leds?: number;
  auto_off_s?: number;
  color?: string;
  cue?: string;
}

export const LIGHT_TONES = ["white", "cool", "warm", "red", "green", "blue"] as const;

/** The last quality check of the work through the camera of the head (`GET .../head/inspect`): only what the page shows is listed. */
export interface HeadInspection {
  verdict: "ok" | "not_ok" | "unknown";
  quality?: Record<string, number> | null;
  findings?: { code: string; hole?: number; fails?: boolean }[];
}
