// =============================================================================
// EH3D-STUDIO - src/model.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What the pages decide with: the navigation and who may see what, the rules a name or a password must follow before it is sent, how the fleet is grouped, and
 * how a job is counted. Pure functions, tested on their own. GPL-3.0-or-later. */
import warningCatalog from "./data/warning-codes.json";
import { ROWS } from "./texts";
import { text } from "./i18n";
import type { Lang, TextKey } from "./i18n";
import type { Fleet, FleetMachine, JobKind, JobPause, JobState, JobSummary, Machine, MachineInput, Role, SpindleFinding, SpindleId, DryRunView, JobView, WorkWarning } from "./types";

// ---- the tokens of the programs

/** How long a token may stay unused before the list marks it, in days. */
export const STALE_TOKEN_DAYS = 90;

/** What the list says about a token: `expired`, `stale` (not used for more than 90 days, or never used and older than that), `unused` (never used, still young), or `ok`. */
export function tokenState(k: { created: number; last_used?: number | null; expires?: number | null }, nowS: number): "expired" | "stale" | "unused" | "ok" {
  if (k.expires != null && k.expires <= nowS) return "expired";
  const idle = nowS - (k.last_used ?? k.created);
  if (idle > STALE_TOKEN_DAYS * 86400) return "stale";
  return k.last_used == null ? "unused" : "ok";
}

/** The days field of the form: empty is "the server decides", else a whole number from 1 to 3650; null when what was typed cannot be sent. */
export function tokenDays(typed: string): number | undefined | null {
  const s = typed.trim();
  if (s === "") return undefined;
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 3650 ? n : null;
}

// ---- the spindle of a machine

/** The text that says one excess of a job against the spindle of the machine (the four codes the server uses). */
export function spindleFindingKey(code: SpindleFinding["code"]): "spindle_rpm_above_max" | "spindle_rpm_below_min" | "spindle_feed_xy_above_max" | "spindle_feed_z_above_max" {
  return `spindle_${code}` as const;
}

/** The text that says one thing that looks wrong in the work of a job. */
export function warningKey(code: WorkWarning["code"]): TextKey | null {
  const key = `warn_${code}`;
  return key in ROWS ? (key as TextKey) : null;
}

/** The language code the server uses for a language of Studio in its catalog of warnings (`docs/warning-codes.json`). */
const CATALOG_LANG: Record<Lang, string> = { en: "en", es: "es", it: "it", de: "de", fr: "fr", pt: "pt-PT", zh: "zh", ja: "ja" };

/** The sentence the server's catalog gives for a warning, in a language of Studio (English when that language has none); null for a code the catalog does not know. */
export function catalogSentence(lang: Lang, code: string): string | null {
  const entry = (warningCatalog as { code: string; message: Record<string, string> }[]).find((w) => w.code === code);
  if (!entry) return null;
  return entry.message[CATALOG_LANG[lang]] ?? entry.message.en ?? null;
}

/** One warning of a view, ready to be written: the code, the text row with its numbers when Studio has one, and what it names. */
export interface WarningEntry {
  code: WorkWarning["code"];
  key: TextKey | null;
  vars: Record<string, string | number>;
  detail?: string;
}

/** The warning as one sentence in the language: Studio's own text with the numbers when it has one, else the sentence of the server's catalog (and the name it gives in `detail`), else the code. */
export function warningLine(lang: Lang, w: WarningEntry): string {
  if (w.key) return text(lang, w.key, w.vars);
  const sentence = catalogSentence(lang, w.code) ?? w.code;
  return w.detail ? `${sentence} (${w.detail})` : sentence;
}

/** The warnings of a view, in the order of the server. */
export function warningEntries(view: JobView): WarningEntry[] {
  return (view.warnings ?? []).map((w) => ({ code: w.code, key: warningKey(w.code), vars: warningVars(w), ...(w.detail ? { detail: w.detail } : {}) }));
}

/** The numbers a warning is written with, in the names its text uses. */
export function warningVars(w: WorkWarning): Record<string, string | number> {
  const v = w.values.map((n) => Math.round(n * 10) / 10);
  switch (w.code) {
    case "tiny":
      return { w: v[0], h: v[1] };
    case "too_big":
      return { w: v[0], h: v[1], tx: v[2], ty: v[3] };
    case "far":
      return { d: v[0] };
    case "scale":
      return { x: w.values[0], y: w.values[1] };
    case "out_of_course":
      return { axis: w.axis ?? "", mm: v[0] };
    case "units_supposed":
    case "cutter_paths_as_sent":
    case "compensate_without_cutter":
    case "rack_needs_v2":
    case "rack_no_changer":
    case "rack_unknown_field":
    case "request_version_newer":
      return {};
    default:
      return {}; // a code of a newer server: its sentence has no numbers to fill in
  }
}

/** What the person is shown before a job starts: the facts of the view, how far the axes go, and the warnings. */
export interface StartSummary {
  count: number;
  tools: number;
  sizeMm: [number, number] | null;
  seconds: number | null;
  reach: DryRunView | null;
  warnings: WarningEntry[];
  /** The paths of a routing job are moved by the radius of the cutter: what is drawn is what is cut. */
  cutterApplied: boolean;
  /** What the job asks beyond the spindle, when the switch of the machine only warns. */
  spindle: SpindleFinding[];
  /** The exact plan goes past the course of an axis. */
  outOfCourse: boolean;
}

export function startSummary(view: JobView): StartSummary {
  const count = view.kind === "route" ? view.paths.length : view.kind === "drill" ? view.holes.length : view.items;
  const b = view.bounds_mm;
  const reach = view.dry_run ?? null;
  return {
    count,
    tools: view.tools.length,
    sizeMm: b ? [Math.round((b[2] - b[0]) * 10) / 10, Math.round((b[3] - b[1]) * 10) / 10] : null,
    seconds: reach ? reach.seconds : view.estimate_s,
    reach,
    warnings: warningEntries(view),
    spindle: view.spindle_warnings ?? [],
    outOfCourse: reach ? !reach.within_course : false,
    cutterApplied: view.cutter_applied === true,
  };
}

/** The reach of the axes written on one line, in mm. */
export function reachLine(r: DryRunView): string {
  const f = (a: number, b: number) => `${a.toFixed(1)}..${b.toFixed(1)}`;
  return `X ${f(r.min_mm[0], r.max_mm[0])}   Y ${f(r.min_mm[1], r.max_mm[1])}   Z ${f(r.min_mm[2], r.max_mm[2])}`;
}

/** Whether the summary is shown before a job starts: on unless the person turned it off in the preferences. Kept in the browser. */
export const CONFIRM_KEY = "eh3d-studio.confirm_start";
export function confirmStartOn(store: Pick<Storage, "getItem"> | null): boolean {
  try {
    return store === null || store.getItem(CONFIRM_KEY) !== "0";
  } catch {
    return true;
  }
}

/** The text of the name of a spindle, or of "not said" when the machine does not say which it carries. */
export function spindleNameKey(id: SpindleId | ""): "spindle_unset" | "spindle_original" | "spindle_vfd" {
  return id === "" ? "spindle_unset" : id === "original" ? "spindle_original" : "spindle_vfd";
}

// ---- the navigation: every page belongs to a group and needs a role

export type PageId = "overview" | "fleet" | "machine" | "prepare" | "jobs" | "job" | "live" | "projects" | "work" | "factory" | "machines" | "access" | "server" | "updates" | "security" | "account" | "preferences" | "about";

export interface PageDef {
  id: PageId;
  group: "monitor" | "services" | "configure" | "account";
  needs: Role;
  /** Reached from a link, not from the menu. */
  hidden?: boolean;
}

export const PAGES: PageDef[] = [
  { id: "overview", group: "monitor", needs: "viewer" },
  { id: "fleet", group: "monitor", needs: "viewer" },
  { id: "machine", group: "monitor", needs: "viewer", hidden: true },
  { id: "prepare", group: "monitor", needs: "operator" },
  { id: "jobs", group: "monitor", needs: "viewer" },
  { id: "job", group: "monitor", needs: "viewer", hidden: true },
  { id: "live", group: "monitor", needs: "viewer" },
  { id: "projects", group: "services", needs: "viewer" },
  { id: "work", group: "services", needs: "viewer" },
  { id: "factory", group: "services", needs: "viewer" },
  { id: "machines", group: "configure", needs: "admin" },
  { id: "access", group: "configure", needs: "admin" },
  { id: "server", group: "configure", needs: "viewer" },
  { id: "updates", group: "configure", needs: "admin" },
  { id: "security", group: "account", needs: "viewer" },
  { id: "account", group: "account", needs: "viewer" },
  { id: "preferences", group: "account", needs: "viewer" },
  { id: "about", group: "account", needs: "viewer" },
];

const RANK: Record<Role, number> = { viewer: 0, operator: 1, admin: 2 };

export function atLeast(have: Role, need: Role): boolean {
  return RANK[have] >= RANK[need];
}

/** The pages a role may open, in the order of the menu. */
export function pagesFor(role: Role): PageDef[] {
  return PAGES.filter((p) => atLeast(role, p.needs));
}

export function isPageId(s: string): s is PageId {
  return PAGES.some((p) => p.id === s);
}

/** The page and the thing it shows from the address after the `#`: `/jobs`, `/job/ab12`. */
export function parseRoute(hash: string): { page: PageId; param: string } {
  const [id, ...rest] = hash.replace(/^#\/?/, "").split("/");
  let param = rest.join("/");
  try {
    param = decodeURIComponent(param);
  } catch {
    /* a damaged escape (`%zz`) in a typed address stays as it was written, and never stops the page */
  }
  return { page: isPageId(id) ? id : "overview", param };
}

// ---- the rules of the server, checked before a request goes out

const NAME = /^[A-Za-z0-9._-]{1,32}$/;

/** A user name, a machine id or a station: letters, digits, `.`, `_` and `-` up to 32. */
export function validName(s: string): boolean {
  return NAME.test(s);
}

const MACHINE_ID = /^[a-z0-9-]{1,32}$/;

/** A machine id or a station: lowercase letters, digits and `-` up to 32 (the server refuses the rest). */
export function validMachineId(s: string): boolean {
  return MACHINE_ID.test(s);
}

/** Passwords are 8 to 128 characters. */
export function validPassword(s: string): boolean {
  const n = [...s].length;
  return n >= 8 && n <= 128;
}

/** `host:port` of a node, with the port from 1 to 65535. */
export function validAddress(s: string): boolean {
  const m = /^([A-Za-z0-9._-]+|\[[0-9A-Fa-f:]+\]):(\d{1,5})$/.exec(s.trim());
  if (!m) return false;
  const port = Number(m[2]);
  return port >= 1 && port <= 65535;
}

/**
 * The address of the web panel of a node, from the `host:port` of the machine: its Machine page over http, on the host alone (the port of the address is the one of the
 * control link, and the panel redirects to HTTPS by itself when it is set so). Null when the address is not a plain host and port, so no other scheme, user name,
 * password or path can reach the link.
 */
export function nodePanelUrl(address: string | undefined): string | null {
  if (address === undefined || !validAddress(address)) return null;
  try {
    const u = new URL(`http://${address.trim().replace(/:\d+$/, "")}/#/machine`);
    return u.protocol === "http:" && u.username === "" && u.password === "" && u.port === "" ? u.href : null;
  } catch {
    return null;
  }
}

/** The serial port of a GRBL machine as the server accepts it: not empty, no space and no `@`. */
export function validPort(s: string): boolean {
  return s.trim() !== "" && !/[@\s]/.test(s);
}

/** The baud rate of a GRBL machine: a whole number from 1200 to 2000000. */
export function validBaud(n: number): boolean {
  return Number.isInteger(n) && n >= 1200 && n <= 2_000_000;
}

export const DEFAULT_BAUD = 115200;

export type MachineProblem = "id" | "name" | "station" | "address" | "port" | "baud";

/** What is wrong with a machine before it is sent (the server checks again, and says more: unknown keys of the configuration, for one). */
export function machineProblems(m: MachineInput): MachineProblem[] {
  const out: MachineProblem[] = [];
  if (!validMachineId(m.id)) out.push("id");
  if (m.name.trim() === "" || m.name.length > 64) out.push("name");
  if (m.station !== "" && !validMachineId(m.station)) out.push("station");
  if (m.connection.kind === "node" && !validAddress(m.connection.address ?? "")) out.push("address");
  if (m.connection.kind === "grbl") {
    if (!validPort(m.connection.port ?? "")) out.push("port");
    if (!validBaud(m.connection.baud ?? DEFAULT_BAUD)) out.push("baud");
  }
  return out;
}

export function emptyMachine(): MachineInput {
  return { id: "", name: "", model: "ccd-mtc", station: "", connection: { kind: "demo" }, dcf: "", rcf: "", cfg: "" };
}

/** A machine as the server shows it, as the form edits it (the token of the node is never shown, so the field starts empty). */
export function toInput(m: Machine): MachineInput {
  const zones = { ...(m.keepouts ? { keepouts: m.keepouts } : {}), ...(m.keepout_margin_mm !== undefined ? { keepout_margin_mm: m.keepout_margin_mm } : {}) };
  const c = m.connection;
  const connection: MachineInput["connection"] =
    c.kind === "grbl" ? { kind: "grbl", port: c.port ?? c.address, baud: c.baud ?? DEFAULT_BAUD } : { kind: c.kind, address: c.address, token: "" };
  return { id: m.id, name: m.name, model: m.model, station: m.station, connection, dcf: m.dcf, rcf: m.rcf, cfg: m.cfg, allow_dollar: m.allow_dollar === true, ...(m.tool_head === undefined ? {} : { tool_head: m.tool_head }), ...zones };
}

/** The connection as the server wants it: the simulator carries nothing, a GRBL machine its port and baud rate, a node its address (and the token only when typed). */
export function connectionBody(c: MachineInput["connection"]): MachineInput["connection"] {
  if (c.kind === "demo") return { kind: "demo" };
  if (c.kind === "grbl") return { kind: "grbl", port: (c.port ?? "").trim(), baud: c.baud ?? DEFAULT_BAUD };
  return c;
}

/** Which kinds of job a connection takes: a node, drilling and routing; a GRBL controller, G-code only; the simulator, all three. */
export function takesJob(connection: string, kind: JobKind): boolean {
  if (connection === "grbl") return kind === "gcode";
  if (connection === "node") return kind !== "gcode";
  return true;
}

/** The text that names a kind of connection. */
export function connectionKey(kind: string): "mach_kind_node" | "mach_kind_demo" | "mach_kind_grbl" {
  return kind === "node" ? "mach_kind_node" : kind === "grbl" ? "mach_kind_grbl" : "mach_kind_demo";
}

/** The text that names a kind of job. */
export function jobKindKey(kind: string): "jobs_drill" | "jobs_route" | "jobs_gcode" {
  return kind === "gcode" ? "jobs_gcode" : kind === "route" ? "jobs_route" : "jobs_drill";
}

/** The text that says what a job waits for. */
export function pauseKey(
  pause: JobPause | null | undefined,
  kind?: string,
): "pause_tool_change" | "pause_spindle_start" | "pause_hold" | "pause_resume" | "pause_power_on" | "pause_plunge" | "pause_job_hold" | "pause_job_power_on" | "pause_job_plunge" | "pause_other" {
  // a drilling or routing job holds at the end of a hole or path, with the head clear: its waits are said apart
  if (kind === "drill" || kind === "route") {
    if (pause?.kind === "hold") return "pause_job_hold";
    if (pause?.kind === "resume" && pause.power_on === true) return "pause_job_power_on";
    if (pause?.kind === "resume" && pause.plunge === true) return "pause_job_plunge";
  }
  switch (pause?.kind) {
    case "tool_change":
      return "pause_tool_change";
    case "spindle_start":
      return "pause_spindle_start";
    case "hold":
      return "pause_hold";
    case "resume":
      return pause.power_on === true ? "pause_power_on" : pause.plunge === true ? "pause_plunge" : "pause_resume";
    default:
      return "pause_other";
  }
}

/** A G-code job that stopped (failed or cancelled) after sending at least one line: the line a new job should start from, or null. */
export function resumeLine(j: { kind: string; state: JobState; line?: number }): number | null {
  return j.kind === "gcode" && (j.state === "failed" || j.state === "cancelled") && (j.line ?? 0) > 0 ? (j.line ?? 0) : null;
}

/** What the server says about why it does not go on with a stopped job by itself (`422 bad_request` of `resume-from`): the reason, or null for any other refusal. */
export function resumeRefusal(status: number, code: string, detail: string): string | null {
  return status === 422 && code === "bad_request" && detail.trim() !== "" ? detail.trim() : null;
}

// ---- the updates of the installed services

/** The components that have a newer release than the one installed. */
export function updatable(view: { components: { id: string; newer: boolean }[] }): string[] {
  return view.components.filter((c) => c.newer).map((c) => c.id);
}

/** The components whose earlier version is kept, so the last update of each can be put back. */
export function undoable(view: { components: { id: string; can_undo?: boolean }[] }): string[] {
  return view.components.filter((c) => c.can_undo === true).map((c) => c.id);
}

/** The helper is checking or updating, or a request waits for it: the page asks again soon and offers no new request. */
export function updatesBusy(view: { pending: boolean; state: string }): boolean {
  return view.pending || view.state === "checking" || view.state === "updating";
}

/** A line of the notes without its markers: the stars of the bold and the quotes of the code go, but what is inside the quotes stays as it is (`api_revision`, `*.json`). */
function plainNotes(line: string): string {
  return line
    .split("`")
    .map((part, i) => (i % 2 === 1 ? part : part.replace(/\*\*/g, "").replace(/(^|\s)\*(\S)/g, "$1$2")))
    .join("");
}

/** The notes of a release (the CHANGELOG section of its version) as lines to show: a "- " line is a point of the list, anything else a paragraph. They are text from the internet: nothing in them is markup or a link. */
export function parseReleaseNotes(notes: string): { kind: "item" | "text"; text: string }[] {
  const lines: { kind: "item" | "text"; text: string }[] = [];
  for (const raw of notes.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line || /^#{1,6}\s/.test(line)) continue;
    const item = /^[-*]\s+(.*)$/.exec(line);
    lines.push({ kind: item ? "item" : "text", text: plainNotes(item ? item[1]! : line).slice(0, 1500) });
    if (lines.length >= 300) break;
  }
  return lines;
}

/** The component and the step of a step id (`studio.verify` is `studio` and `verify`). */
export function splitStep(id: string): { component: string; step: string } {
  const dot = id.indexOf(".");
  return dot < 0 ? { component: "", step: id } : { component: id.slice(0, dot), step: id.slice(dot + 1) };
}

/** The pages of Studio were replaced by the last update: the page has to be loaded again to show the new ones. */
export function studioReplaced(view: { state: string; steps?: { id: string; state: string }[] }): boolean {
  return view.state === "done" && (view.steps ?? []).some((s) => s.id === "studio.install" && s.state === "done");
}

/** Where an update stands for the person who follows it. The helper writes `idle|checking|updating|done|error`; the rest comes from what the page itself sees. */
export type UpdatePhase = "idle" | "started" | "applying" | "restarting" | "done" | "failed" | "lost" | "signed_out";

/** How long the page keeps asking, after the server stopped answering in the middle of an update, before it says the server did not come back. */
export const UPDATE_LOST_AFTER_MS = 180_000;

/**
 * The phase of an update from the last answer (`view`, null when none came yet) and the last failed request (`failure`, null when the last request worked).
 * Only call it with a failure while an update is being followed: a failure with no update going is not the update's business.
 * A refusal 401 means the server restarted and the login ended with it (the logins live in its memory unless `persist_sessions` is on): the update goes on without us.
 * Any other failure is the restart of the server until `lost` (the page has been asking for UPDATE_LOST_AFTER_MS with no answer).
 */
export function updatePhase(input: {
  view: { pending: boolean; state: string; steps?: { id: string; state: string }[] } | null;
  failure: { status: number } | null;
  lost?: boolean;
}): UpdatePhase {
  const { view, failure } = input;
  if (failure) {
    if (failure.status === 401) return "signed_out";
    return input.lost ? "lost" : "restarting";
  }
  if (!view) return "idle";
  if (view.state === "error") return "failed";
  if (view.state === "done") return "done";
  if (view.state === "updating" || view.state === "checking") {
    return (view.steps ?? []).some((s) => s.id.endsWith(".restart") && s.state === "running") ? "restarting" : "applying";
  }
  return view.pending ? "started" : "idle";
}

/** Whether the sign-in box can be sent: a name and a password were typed (the password is never trimmed, it may have blanks). */
export function reloginReady(name: string, password: string): boolean {
  return name.trim() !== "" && password !== "";
}

/** The answer the page of the updates shows: the new one when there is one, else the last one it knew, so the steps, the bars and the log do not vanish while the login is asked for again. */
export function lastKnown<T>(held: T | null, fresh: T | null): T | null {
  return fresh ?? held;
}

/** The page loads itself again, once, when the update it was following replaced the pages of Studio. A page opened after the update finished does not, so it cannot loop. */
export function reloadAfterUpdate(following: boolean, view: { state: string; steps?: { id: string; state: string }[] } | null): boolean {
  return following && view != null && studioReplaced(view);
}

// ---- the fleet and the jobs

export interface StationGroup {
  station: string;
  machines: FleetMachine[];
}

/** The machines under their stations, the stations in the order of the server and the machines without one last. */
export function groupFleet(f: Fleet): StationGroup[] {
  const byId = new Map(f.machines.map((m) => [m.id, m]));
  const seen = new Set<string>();
  const out: StationGroup[] = [];
  for (const st of f.stations) {
    const machines = st.machines.map((id) => byId.get(id)).filter((m): m is FleetMachine => !!m);
    machines.forEach((m) => seen.add(m.id));
    if (machines.length) out.push({ station: st.id, machines });
  }
  const rest = f.machines.filter((m) => !seen.has(m.id));
  if (rest.length) {
    // the server lists the machines that have no station under the station "": the ones it did not list join them
    const loose = out.find((g) => g.station === "");
    if (loose) loose.machines.push(...rest);
    else out.push({ station: "", machines: rest });
  }
  return out.sort((a, b) => (a.station === "" ? 1 : 0) - (b.station === "" ? 1 : 0));
}

export const ACTIVE_STATES: JobState[] = ["connecting", "running", "waiting_operator"];

export function isActive(j: { state: JobState }): boolean {
  return ACTIVE_STATES.includes(j.state);
}

export function isFinished(j: { state: JobState }): boolean {
  return j.state === "done" || j.state === "cancelled" || j.state === "failed";
}

export function countJobs(jobs: JobSummary[]): Record<JobState, number> {
  const out: Record<JobState, number> = { ready: 0, connecting: 0, running: 0, waiting_operator: 0, done: 0, cancelled: 0, failed: 0 };
  for (const j of jobs) out[j.state] += 1;
  return out;
}

/** Progress of a job from 0 to 100. */
export function jobPercent(j: Pick<JobSummary, "items_total" | "items_done" | "state">): number {
  if (j.state === "done") return 100;
  if (j.items_total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((100 * j.items_done) / j.items_total)));
}

/** What the person may do with a job in this state. */
export function jobActions(
  j: { state: JobState; kind?: string; pause?: JobPause | null },
  role: Role,
): { start: boolean; confirm: boolean; pause: boolean; resume: boolean; cancel: boolean; remove: boolean } {
  const operator = atLeast(role, "operator");
  // a job that waits because it was held, or because it goes on after a stop, is let go with Resume; the other waits (a tool, the spindle) are Confirm
  const holdWait = j.state === "waiting_operator" && (j.pause?.kind === "hold" || j.pause?.kind === "resume");
  return {
    start: operator && j.state === "ready",
    confirm: operator && j.state === "waiting_operator" && !holdWait,
    pause: operator && j.state === "running",
    resume: operator && holdWait,
    cancel: operator && (j.state === "ready" || isActive(j)),
    remove: operator && (j.state === "ready" || isFinished(j)),
  };
}

/** Whether the person may make a new job from a job that stopped (cancelled or failed), with the work done left out: the server kept what was asked, so the file is not picked again. */
export function canGoOn(j: { state: JobState }, role: Role): boolean {
  return atLeast(role, "operator") && (j.state === "failed" || j.state === "cancelled");
}

/** Whether the switch of the `$` lines of GRBL means anything for a machine (only the connections that take G-code) and who may change it. */
export function dollarSwitchShown(connection: string, role: Role): boolean {
  return role === "admin" && takesJob(connection, "gcode");
}

/**
 * The limits of a machine can only be made stricter through the server. A control whose only possible change would loosen one is shown to read:
 * the switch of the `$` lines is strict while it is off (and a machine that is not made yet starts off), the switch of the spindle is strict on `reject`, and a
 * spindle that is said cannot be taken away again.
 */
export function dollarLocked(current: boolean | undefined): boolean {
  return current !== true;
}

export function guardLocked(guard: string): boolean {
  return guard !== "warn";
}

export function spindleCanBeUnsaid(spindle: string): boolean {
  return spindle === "";
}

/** `1 h 05 min`, `3 min 20 s`, `45 s`. */
export function duration(seconds: number | null | undefined): string {
  if (seconds == null || !isFinite(seconds) || seconds < 0) return "-";
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
  if (m > 0) return `${m} min ${String(r).padStart(2, "0")} s`;
  return `${r} s`;
}

/** The text of a configuration of a machine as lines, to count what is set. */
export function cfgKeys(cfg: string): string[] {
  return cfg
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#") && !l.startsWith(";") && l.includes("="))
    .map((l) => l.slice(0, l.indexOf("=")).trim());
}

/** The key of a line of a configuration, in lower case, or nothing for a comment and a line without `=`. */
function cfgLineKey(line: string): string | null {
  const l = line.trim();
  if (l.startsWith("#") || l.startsWith(";") || !l.includes("=")) return null;
  return l.slice(0, l.indexOf("=")).trim().toLowerCase();
}

/** What a configuration says for a key (the last line wins, as the server reads it); empty when it says nothing. */
export function cfgValue(cfg: string, key: string): string {
  const line = cfg.split(/\r?\n/).filter((l) => cfgLineKey(l) === key).pop();
  return line === undefined ? "" : line.slice(line.indexOf("=") + 1).trim();
}

/** The configuration with one key set: its first line is rewritten, any other line of the key is taken out, and the rest stays as it was. */
export function setCfgValue(cfg: string, key: string, value: string): string {
  const end = cfg.includes("\r\n") ? "\r\n" : "\n";
  const lines = cfg.split(/\r?\n/);
  const first = lines.findIndex((l) => cfgLineKey(l) === key);
  if (first < 0) {
    const before = cfg === "" || cfg.endsWith("\n") ? cfg : cfg + end;
    return `${before}${key} = ${value}${end}`;
  }
  return lines.flatMap((l, i) => (i === first ? [`${key} = ${value}`] : cfgLineKey(l) === key ? [] : [l])).join(end);
}

/** The fingerprint a node showed: the one the refusal carries (`certificate_shown`), else, from a server of before, the one in its text. */
export function shownCertificate(detail: string, carried?: string): string | null {
  if (carried && /^[0-9a-f]{64}$/i.test(carried)) return carried.toLowerCase();
  return /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/i.exec(detail)?.[0].toLowerCase() ?? null;
}
