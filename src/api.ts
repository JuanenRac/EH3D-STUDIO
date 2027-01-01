// =============================================================================
// EH3D-STUDIO - src/api.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The client of the API of EH3D-SERVER (docs/API.md of that repository). One class, one method per request, and one kind of error: the server answers a refusal as
 * `{ "error": code, "detail": text }` with a status, and that is what an ApiError carries. The pages never build a URL by hand.
 * Copyright (C) 2026 JuanenRac (Electro Hobby 3D). GPL-3.0-or-later.
 */
import { readStationKey } from "./stationkey";
import type { AccountProof, Fleet, HeadInspection, HeadLight, HeadMeasure, HeadStatus, Health, Job, JobView, JobSummary, Machine, MachineInput, NewToken, RestoreState, Role, SavedRequest, Session, SpindleGuard, SpindleId, SpindleView, SystemHealth, TokenInfo, TotpSetup, TotpState, UpdatesView, UserInfo } from "./types";

export class ApiError extends Error {
  /** `certificateShown` is the fingerprint of the certificate a node shows, on the refusals that are about it (`certificate_shown`; a server of before leaves it out). */
  constructor(public status: number, public code: string, public detail: string, public certificateShown?: string) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

/** The refusal in the text of an answer; an answer that is not of the server (a proxy) is told by its status. */
function refusalOf(status: number, text: string): ApiError {
  let refused: { error?: string; detail?: string } = {};
  try {
    refused = JSON.parse(text) as typeof refused;
  } catch {
    // not of the server: the status says it
  }
  return new ApiError(status, refused.error ?? `http_${status}`, refused.detail ?? "");
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** Sends one file and says how many of its bytes have gone. It is apart from the fetcher because `fetch` cannot tell how far an upload is. */
export type Uploader = (url: string, headers: Record<string, string>, body: Blob, sent: (bytes: number) => void) => Promise<{ status: number; text: string }>;

/** The longest one file of a release may take to go up. */
export const UPLOAD_TIMEOUT_MS = 600_000;

export const browserUpload: Uploader = (url, headers, body, sent) =>
  new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.timeout = UPLOAD_TIMEOUT_MS;
    request.upload.onprogress = (e) => sent(e.loaded);
    request.onload = () => resolve({ status: request.status, text: request.responseText });
    request.onerror = () => reject(new ApiError(0, "unreachable", ""));
    request.ontimeout = () => reject(new ApiError(0, "timeout", `${UPLOAD_TIMEOUT_MS} ms`));
    request.send(body);
  });

const BASE = "/api/v1";
/** The header a page sends for the server to look at the cookie of the login, and the one that asks for the cookie at the sign-in. */
export const CLIENT_HEADER = "x-eh3d-client";
const REMEMBER_HEADER = "x-eh3d-remember";

/** The application Studio says it logs in for (`POST /auth/login`): the server keeps it with the login and in the audit. */
export const LOGIN_APP = "studio";

/** How long a request may take before it is given up, in milliseconds: the health check is short (it is what says whether the server answers at all), the planning of a big file is long. */
export type Timeouts = { normal: number; health: number; long: number; stop: number };
/** `stop` is the time the stop button waits for an answer before it tries once more: a stop that hangs for the time of an ordinary request is a stop that did not happen. */
export const DEFAULT_TIMEOUTS: Timeouts = { normal: 15000, health: 5000, long: 60000, stop: 3000 };

/** How long a stop refused by an ended login stays valid to be sent again after the next login. */
export const STOP_RESEND_WINDOW_MS = 120_000;

/** The stop of every machine waits for the slowest one (the server's setting goes up to 60 s, plus 12 s), so its answer is given longer than any other. */
export const STOP_ALL_TIMEOUT_MS = 75_000;

/** How every machine ended after `POST /stop-all`. */
export interface StopAllMachine {
  id: string;
  name: string;
  kind: string;
  outcome: string;
  evidence: string;
  detail?: string | null;
}
export interface StopAllReport {
  needs_attention: boolean;
  machines: StopAllMachine[];
}

/** How long after a taken order of a job the same order is not sent again: the second click of a double click must not answer the next question of the machine. */
export const ORDER_HOLD_MS = 1000;

/** A server that does not have the route, or does not let this person read it: there is nothing to show there. Any other failure of a read has to be said. */
export const notOffered = (e: unknown): boolean => e instanceof ApiError && (e.status === 403 || e.status === 404 || e.status === 501);

/** The members of a request that asks again for the person of the login: `account_password`, and `code` when one was typed. */
export function accountMembers(proof?: AccountProof): { account_password?: string; code?: string } {
  if (!proof) return {};
  const code = proof.code.trim();
  return { account_password: proof.password, ...(code ? { code } : {}) };
}

export class Api {
  private orders = new Map<string, { answer: Promise<unknown>; until: number | null }>();
  /** The login token of this person (kept by the application, never by this class). */
  token: string | null;
  private fetcher: Fetcher;
  private timeouts: Timeouts;
  /** The stops that an ended login refused, to be sent again after the next login. */
  private refusedStops: { send: () => Promise<unknown>; at: number }[] = [];
  /** The key of the station this computer is (src/stationkey.ts), sent with every sign-in; `null` when it is not one. */
  stationKey: () => string | null = () => readStationKey();
  /** Whether the login of this browser is kept in the HttpOnly cookie of the server (`auth_remember_cookie`): then every request carries the header `x-eh3d-client`, and a page that is reloaded signs in again with the cookie alone. */
  cookieMode = false;

  constructor(token: string | null = null, fetcher?: Fetcher, timeouts: Partial<Timeouts> = {}) {
    this.token = token;
    this.fetcher = fetcher ?? ((input, init) => fetch(input, init));
    this.timeouts = { ...DEFAULT_TIMEOUTS, ...timeouts };
  }

  /** What the clients of the common services (src/services) need to talk to the same server: the token as it is at each request, the transport and the time limits. */
  transport(): { token: () => string | null; fetcher: Fetcher; timeouts: Timeouts } {
    // with the login in the cookie of the server, its requests need the header that asks the server to look at it, the same as the ones of this class
    const fetcher: Fetcher = (input, init) => this.fetcher(input, this.cookieMode ? { ...init, headers: { ...(init?.headers as Record<string, string> | undefined), [CLIENT_HEADER]: LOGIN_APP } } : init);
    return { token: () => this.token, fetcher, timeouts: this.timeouts };
  }

  /** A request that gets no answer in time ends as the error `timeout`, and the request in flight is cancelled; a server that accepts the connection and then says nothing must not hold the page. */
  private async request<T>(method: string, path: string, body?: unknown, long = false, extra?: Record<string, string>, seen?: (headers: Headers) => void): Promise<T> {
    const headers: Record<string, string> = { ...extra };
    if (this.cookieMode) headers[CLIENT_HEADER] = LOGIN_APP;
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    if (body !== undefined) headers["content-type"] = "application/json";
    const limit = path === "/stop-all" ? STOP_ALL_TIMEOUT_MS : path === "/health" ? this.timeouts.health : method === "POST" && /^\/machines\/[^/]+\/stop$/.test(path) ? this.timeouts.stop : long ? this.timeouts.long : this.timeouts.normal;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new ApiError(0, "timeout", `${limit} ms`));
      }, limit);
    });
    let response: Response;
    let text: string;
    try {
      const answer = async () => {
        const r = await this.fetcher(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
        return [r, await r.text()] as const;
      };
      [response, text] = await Promise.race([answer(), late]);
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(0, controller.signal.aborted ? "timeout" : "unreachable", e instanceof Error ? e.message : String(e));
    } finally {
      clearTimeout(timer);
    }
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        // a proxy or a sign-in page answering with success is not the server: nothing was done
        if (response.ok) throw new ApiError(response.status, "bad_response", "");
      }
    }
    if (!response.ok) {
      const e = (data ?? {}) as { error?: string; detail?: string; certificate_shown?: unknown };
      throw new ApiError(response.status, e.error ?? `http_${response.status}`, e.detail ?? "", typeof e.certificate_shown === "string" ? e.certificate_shown : undefined);
    }
    seen?.(response.headers);
    return data as T;
  }

  /** Sends an order that moves a machine once: while it is on its way, and for ORDER_HOLD_MS after the server took it, asking again gives the same answer and sends nothing. A refused or lost one is free again. */
  private once<T>(key: string, send: () => Promise<T>): Promise<T> {
    const held = this.orders.get(key);
    if (held && (held.until === null || Date.now() < held.until)) return held.answer as Promise<T>;
    const answer = send();
    const entry: { answer: Promise<unknown>; until: number | null } = { answer, until: null };
    this.orders.set(key, entry);
    answer.then(
      () => {
        entry.until = Date.now() + ORDER_HOLD_MS;
      },
      () => {
        if (this.orders.get(key) === entry) this.orders.delete(key);
      },
    );
    return answer;
  }

  // ---- who is who
  health = () => this.request<Health>("GET", "/health");
  setupNeeded = async () => (await this.request<{ needed: boolean }>("GET", "/setup")).needed;
  setup = (code: string, name: string, password: string) => this.request<unknown>("POST", "/setup", { code, name, password });
  /** With `remember` (or when this browser already keeps its login in the cookie) the sign-in asks the server to keep the token in its HttpOnly cookie; a server that has the switch off, or that does not
   *  trust the origin, answers without `cookie` and the login stays in the page as before. */
  /** `code` is the one of the authenticator app (or a recovery code) of a person with the second step on; the server asks for it with `totp_required`. */
  login = async (name: string, password: string, remember = false, code?: string) => {
    const station = this.stationKey();
    const body = { name, password, app: LOGIN_APP, ...(station ? { station_key: station } : {}), ...(code ? { code } : {}) };
    const ask = remember || this.cookieMode;
    const r = await this.request<{ token: string; name: string; role: Role; expires_s: number; app?: string; session_id?: string; station?: boolean; cookie?: boolean }>("POST", "/auth/login", body, false, ask ? { [CLIENT_HEADER]: LOGIN_APP, [REMEMBER_HEADER]: "1" } : undefined);
    this.token = r.token;
    this.cookieMode = r.cookie === true;
    await this.resendRefusedStop();
    return r;
  };
  logout = async () => {
    const left = this.token;
    try {
      await this.request<unknown>("POST", "/logout");
    } finally {
      // a late answer must not throw away the login somebody made in the meantime
      if (this.token === left) {
        this.token = null;
        this.cookieMode = false;
      }
    }
  };
  session = () => this.request<Session>("GET", "/session");
  changePassword = (oldPassword: string, newPassword: string, code = "") => this.request<unknown>("PUT", "/account", { old: oldPassword, new: newPassword, ...(code.trim() ? { code: code.trim() } : {}) });

  // ---- the second step of the sign-in (an authenticator app)
  totpStatus = () => this.request<TotpState>("GET", "/auth/totp");
  totpSetup = (password: string) => this.request<TotpSetup>("POST", "/auth/totp/setup", { password });
  totpEnable = (code: string) => this.request<{ recovery_codes: string[] }>("POST", "/auth/totp/enable", { code });
  totpDisable = (password: string, code: string) => this.request<unknown>("POST", "/auth/totp/disable", { password, code });
  totpRecoveryCodes = (password: string, code: string) => this.request<{ recovery_codes: string[] }>("POST", "/auth/totp/recovery-codes", { password, code });
  /** An administrator takes the second step off another person who lost their phone. */
  resetTotp = (name: string, proof?: AccountProof) => this.request<unknown>("DELETE", `/users/${encodeURIComponent(name)}/totp`, accountMembers(proof));

  // ---- users and tokens
  users = () => this.request<UserInfo[]>("GET", "/users");
  addUser = (name: string, role: Role, password: string, proof?: AccountProof) => this.request<unknown>("POST", "/users", { name, role, password, ...accountMembers(proof) });
  updateUser = (name: string, change: { role?: Role; password?: string; disabled?: boolean }, proof?: AccountProof) =>
    this.request<unknown>("PUT", `/users/${encodeURIComponent(name)}`, { ...change, ...accountMembers(proof) });
  deleteUser = (name: string) => this.request<unknown>("DELETE", `/users/${encodeURIComponent(name)}`);
  tokens = () => this.request<TokenInfo[]>("GET", "/tokens");
  /** With `days` the token stops working after them (1 to 3650); without, it takes the server's default (which is no expiry unless `token_default_days` says otherwise).
   *  With `scopes` it may do only what both its role and its scopes allow; without, all that its role allows. */
  addToken = (name: string, role: Role, days?: number, scopes?: readonly string[], proof?: AccountProof) =>
    this.request<NewToken>("POST", "/tokens", { name, role, ...(days === undefined ? {} : { days }), ...(scopes === undefined ? {} : { scopes }), ...accountMembers(proof) });
  deleteToken = (id: string) => this.request<unknown>("DELETE", `/tokens/${encodeURIComponent(id)}`);
  /** A new secret for a token: the present one stops working at once; the name, role, scopes and expiry stay. The answer is the only time the new one is seen. */
  rotateToken = (id: string, proof?: AccountProof) => this.request<NewToken>("POST", `/tokens/${encodeURIComponent(id)}/rotate`, accountMembers(proof));

  // ---- machines and the fleet
  machines = () => this.request<Machine[]>("GET", "/machines");
  addMachine = (m: MachineInput) => this.request<Machine>("POST", "/machines", m);
  /** One machine with the tag of the version that was read (`ETag`; null from a server of before), which saving it asks for. */
  readMachine = async (id: string) => {
    let tag: string | null = null;
    const machine = await this.request<Machine>("GET", `/machines/${encodeURIComponent(id)}`, undefined, false, undefined, (h) => (tag = h.get("etag")));
    return { machine, tag: tag as string | null };
  };
  /** Saves a machine over the version of `tag` (`If-Match`): `412 precondition_failed` when somebody saved it since. */
  updateMachine = (id: string, m: MachineInput, tag?: string | null) => this.request<Machine>("PUT", `/machines/${encodeURIComponent(id)}`, m, false, tag ? { "if-match": tag } : undefined);
  deleteMachine = (id: string) => this.request<unknown>("DELETE", `/machines/${encodeURIComponent(id)}`);
  fleet = () => this.request<Fleet>("GET", "/fleet");

  /** The spindle of a machine (a viewer reads it) and its change (an administrator): `original` and `vfd` take the limits that differ from the starting ones. */
  spindle = (machine: string) => this.request<SpindleView>("GET", `/machines/${encodeURIComponent(machine)}/spindle`);
  setSpindle = (machine: string, change: { spindle?: SpindleId | ""; guard?: SpindleGuard }) =>
    this.request<SpindleView>("PUT", `/machines/${encodeURIComponent(machine)}/spindle`, change);

  // ---- jobs
  jobs = (filter: { machine?: string; state?: string } = {}) => {
    const q = new URLSearchParams();
    if (filter.machine) q.set("machine", filter.machine);
    if (filter.state) q.set("state", filter.state);
    const s = q.toString();
    return this.request<JobSummary[]>("GET", "/jobs" + (s ? `?${s}` : ""));
  };
  job = (id: string) => this.request<Job>("GET", `/jobs/${encodeURIComponent(id)}`);
  previewJob = (machine: string, request: unknown) => this.request<JobView>("POST", `/machines/${encodeURIComponent(machine)}/preview`, request, true);
  createJob = (machine: string, request: unknown) => this.request<Job>("POST", `/machines/${encodeURIComponent(machine)}/jobs`, request, true);
  startJob = (id: string) => this.once(`start ${id}`, () => this.request<unknown>("POST", `/jobs/${encodeURIComponent(id)}/start`, {}, true));
  /** Confirm and resume answer the question a job waits at, so they share their key. `question` is the one on the screen (`pause.question`): the server refuses the answer
   *  when the job asks something else by then. */
  confirmJob = (id: string, question?: string) => this.once(`answer ${id}`, () => this.request<unknown>("POST", `/jobs/${encodeURIComponent(id)}/confirm`, question ? { question } : {}));
  cancelJob = (id: string) => this.request<unknown>("POST", `/jobs/${encodeURIComponent(id)}/cancel`, {});
  deleteJob = (id: string) => this.request<unknown>("DELETE", `/jobs/${encodeURIComponent(id)}`);
  /** Hold a running G-code job (the controller holds its movement) and let it go on: the resume also answers the wait of a job that goes on after a stop. */
  pauseJob = (id: string) => this.request<unknown>("POST", `/jobs/${encodeURIComponent(id)}/pause`, {});
  resumeJob = (id: string, question?: string) => this.once(`answer ${id}`, () => this.request<unknown>("POST", `/jobs/${encodeURIComponent(id)}/resume`, question ? { question } : {}));
  /** What was asked of a job as it came, and where a stopped one should go on from (`next_skip`). */
  jobRequest = (id: string) => this.request<SavedRequest>("GET", `/jobs/${encodeURIComponent(id)}/request`);
  /** A new job, ready and not started, from the saved request of a cancelled or failed one with the work done left out: the file is not asked for again. */
  resumeFrom = (id: string, change: { skip?: number; skip_tools?: number[]; restore_outputs?: boolean; name?: string } = {}) =>
    this.once(`go-on ${id} ${JSON.stringify(change)}`, () => this.request<Job>("POST", `/jobs/${encodeURIComponent(id)}/resume-from`, change, true));

  // ---- the node of the drill head, through the server
  headStatus = (machine: string) => this.request<HeadStatus>("GET", `/machines/${encodeURIComponent(machine)}/head/status`);
  headMeasure = (machine: string, samples = 0) =>
    this.request<HeadMeasure>("POST", `/machines/${encodeURIComponent(machine)}/head/measure${samples > 0 ? `?samples=${samples}` : ""}`, {});
  /** The ring of LEDs of the head: read it (a viewer) and change it (an operator; the server hands on the answer of the node). */
  headLight = (machine: string) => this.request<HeadLight>("GET", `/machines/${encodeURIComponent(machine)}/head/light`);
  setHeadLight = (machine: string, change: { on?: boolean; level?: number; tone?: string }) => {
    const q = new URLSearchParams();
    if (change.on !== undefined) q.set("on", change.on ? "1" : "0");
    if (change.level !== undefined) q.set("level", String(Math.max(0, Math.min(100, Math.round(change.level)))));
    if (change.tone !== undefined) q.set("tone", change.tone);
    return this.request<HeadLight>("POST", `/machines/${encodeURIComponent(machine)}/head/light?${q.toString()}`, {});
  };
  /** The last quality check of the machine (404 `no_inspection` until one is made after the server starts). */
  headInspection = (machine: string) => this.request<HeadInspection>("GET", `/machines/${encodeURIComponent(machine)}/head/inspect`);
  /** A ticket for the camera or the websocket, good for one use within half a minute: the address carries it instead of the token of the session. */
  ticket = () => this.request<{ ticket: string; expires_s: number }>("POST", "/tickets", {});
  /** The address of the camera picture of the node: a picture cannot carry a header, so the address carries a ticket. */
  headStreamUrl = (machine: string, ticket: string) => `${BASE}/machines/${encodeURIComponent(machine)}/head/stream?ticket=${encodeURIComponent(ticket)}`;
  /** The stop button: ends the job that is active on the machine at once, whichever it is (the server reaches the machine without waiting for the line it is sending). How it ended
   *  is read from the answer (`readStop`). */
  stopMachine = async (machine: string): Promise<unknown> => {
    const send = () => this.request<unknown>("POST", `/machines/${encodeURIComponent(machine)}/stop`, {});
    try {
      return await send();
    } catch (e) {
      // The stop is idempotent in the server (with no job to end it sends nothing), so a stop that got no answer or never reached the server is sent once more.
      if (e instanceof ApiError && e.status === 0 && (e.code === "timeout" || e.code === "unreachable")) return send();
      // A stop refused because the login had ended is kept in memory only, for a short time, and sent again after the next login.
      if (e instanceof ApiError && e.status === 401) this.keepRefusedStop(() => this.stopMachine(machine));
      throw e;
    }
  };
  /** Stops every machine the server drives with one request, sent once; the answer says how each one ended. An answer that is not a report is an error: it never reads as a stop. */
  stopAll = async (): Promise<StopAllReport> => {
    let r: Partial<StopAllReport> | null;
    try {
      r = await this.request<Partial<StopAllReport> | null>("POST", "/stop-all", {});
    } catch (e) {
      // refused because the login had ended: kept for a short time and sent again after the next login
      if (e instanceof ApiError && e.status === 401) this.keepRefusedStop(() => this.stopAll());
      throw e;
    }
    if (!r || !Array.isArray(r.machines)) throw new ApiError(200, "bad_json", "the answer is not a stop report");
    const fine = (o: string) => o === "stopped" || o === "idle";
    return { machines: r.machines, needs_attention: r.needs_attention === true || r.machines.some((m) => !fine(m.outcome)) };
  };
  /** Keeps a stop that was refused because the login had ended (also the stops of the machines of the plugins and of their queue). */
  keepRefusedStop = (send: () => Promise<unknown>): void => {
    this.refusedStops.push({ send, at: Date.now() });
  };
  /** Sends again the stops that the ended login refused, once, and only those refused a moment ago (a later job is never stopped by an old order). */
  private resendRefusedStop = async (): Promise<void> => {
    const pending = this.refusedStops.filter((p) => Date.now() - p.at <= STOP_RESEND_WINDOW_MS);
    this.refusedStops = [];
    // all at once: one that gets no answer does not hold back the others; the person is already in, and a stop that fails again is shown by the next action, not by the login
    await Promise.allSettled(pending.map((p) => p.send()));
  };

  // ---- the updates of the installed services, from the releases of GitHub (administrator)
  updates = () => this.request<UpdatesView>("GET", "/updates");
  checkUpdates = () => this.request<unknown>("POST", "/updates/check", {});
  applyUpdates = (components: string[]) => this.request<unknown>("POST", "/updates/apply", { components });
  /** Confirms the restart that waits, naming it and the jobs the person was shown. Never sent again by itself. */
  restartServer = (id: string, jobs: string[]) => this.request<unknown>("POST", "/updates/restart", { id, jobs, confirm: true });
  /** Puts back the version that the last update of those services left behind. */
  undoUpdates = (components: string[]) => this.request<unknown>("POST", "/updates/undo", { components });
  /** Empties the list of the jobs that the update helper did before. */
  clearUpdateHistory = () => this.request<unknown>("POST", "/updates/clear-history", {});

  // ---- a release installed from its files (the switch update_allow_upload of the server)
  uploader: Uploader = browserUpload;
  /** Sends one file of a release; the server only keeps it. */
  uploadReleaseFile = async (component: string, name: string, body: Blob, sent: (bytes: number) => void = () => undefined): Promise<void> => {
    await this.put(`/updates/upload/${encodeURIComponent(component)}/${encodeURIComponent(name)}`, body, sent);
  };
  discardUpload = (component: string) => this.request<unknown>("DELETE", `/updates/upload/${encodeURIComponent(component)}`);
  /** Asks the update helper to install what was uploaded; it checks the signature and the rest itself. */
  installUpload = (components: string[]) => this.request<unknown>("POST", "/updates/upload/apply", { components });

  // ---- the computer of the server: health, support bundle, encrypted backup and restore (administrator)
  systemHealth = async () => {
    const h = await this.request<Partial<SystemHealth> | null>("GET", "/system/health");
    if (!h || !h.cpu || !Array.isArray(h.warnings)) throw new ApiError(200, "bad_json", "the answer is not the health of the system");
    return h as SystemHealth;
  };
  restoreState = async () => {
    const r = await this.request<Partial<RestoreState> | null>("GET", "/system/restore");
    if (!r || typeof r.enabled !== "boolean") throw new ApiError(200, "bad_json", "the answer is not the state of a restore");
    return r as RestoreState;
  };
  supportBundle = () => this.file("GET", "/system/support-bundle");
  /** The encrypted backup of the data folder; the password goes in the request and is kept nowhere. */
  /** Switches the encrypted backup on or off (administrator); on is looser than recommended, so it is sent confirmed after the person confirmed it. */
  setBackupEnabled = (on: boolean, proof?: AccountProof) =>
    this.request<unknown>("PUT", "/auth/policy", { key: "backup_enabled", value: on, ...(on ? { confirm_weak: true, ...accountMembers(proof) } : {}) });
  /** `proof` is the password of the login asked again (and the code of the second step): the server refuses a backup or a restore without it. It is kept nowhere. */
  makeBackup = (password: string, proof?: AccountProof) => this.file("POST", "/system/backup", { password, confirm: "backup", ...accountMembers(proof) });
  uploadBackup = (body: Blob, sent: (bytes: number) => void = () => undefined) => this.put("/system/restore/upload", body, sent);
  restoreBackup = (password: string, proof?: AccountProof) => this.request<unknown>("POST", "/system/restore", { password, confirm: "restore", ...accountMembers(proof) }, true);
  discardRestore = () => this.request<unknown>("DELETE", "/system/restore");

  /** A request whose answer is a file. The time limit is until the server starts to answer (it derives a key first); a big file then takes what it takes. */
  private async file(method: string, path: string, body?: unknown): Promise<Blob> {
    const headers: Record<string, string> = {};
    if (this.cookieMode) headers[CLIENT_HEADER] = LOGIN_APP;
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    if (body !== undefined) headers["content-type"] = "application/json";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeouts.long);
    try {
      const response = await this.fetcher(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) throw refusalOf(response.status, await response.text());
      return await response.blob();
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(0, controller.signal.aborted ? "timeout" : "unreachable", e instanceof Error ? e.message : String(e));
    } finally {
      clearTimeout(timer);
    }
  }

  /** Sends one file as the body of a request, saying how far it got. */
  private async put(path: string, body: Blob, sent: (bytes: number) => void): Promise<void> {
    const headers: Record<string, string> = { "content-type": "application/octet-stream" };
    if (this.cookieMode) headers[CLIENT_HEADER] = LOGIN_APP;
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    const answer = await this.uploader(BASE + path, headers, body, sent);
    if (answer.status < 200 || answer.status >= 300) throw refusalOf(answer.status, answer.text);
  }

  /** The address of the websocket of the events: a browser cannot set a header on a websocket, so the address carries a ticket. */
  eventsUrl(location: { protocol: string; host: string }, ticket: string): string {
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    return `${scheme}//${location.host}${BASE}/events?ticket=${encodeURIComponent(ticket)}`;
  }
}
