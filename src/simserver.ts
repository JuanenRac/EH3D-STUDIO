// =============================================================================
// EH3D-STUDIO - src/simserver.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * A simulated server for the client of the API: a transport (`fetcher`) that answers like EH3D-SERVER from the examples of its answers and fails on purpose when it is
 * told to (the server down, a refusal of the server, a session that expired, a server that accepts the request and says nothing, answers that are not JSON, a link
 * that fails by chance from a seed), so every failure and the recovery can be tried with no server and no machine. Nothing here has talked to a real server or a machine.
 * Copyright (C) 2026 JuanenRac (Electro Hobby 3D). GPL-3.0-or-later.
 */
import fleetExample from "./examples/fleet.json";
import healthExample from "./examples/health.json";
import jobsExample from "./examples/jobs.json";
import sessionExample from "./examples/session.json";
import contractExample from "./data/settings-contract.json";
import { CONTRACT_COPY_HASH } from "./services/contracthash";

/** What the simulated server does with every request. */
export type SimMode =
  | "up" // answers as the examples do
  | "down" // the connection fails (the server is off or the network is out)
  | "hang" // the connection is made and nothing is ever said (until the request is cancelled)
  | "unavailable" // answers 503 with the error of the server
  | "html" // answers 500 with a page that is not JSON (a proxy in front of the server)
  | "flaky"; // the connection fails by chance, `flakyPerMille` in a thousand, from the seed

/** A machine of a plugin as the simulated server holds it, shaped as `WorkMachineInfo` in docs/openapi.json of EH3D-SERVER (the plugins of the machines have only run against simulators). */
export type SimWorkMachine = {
  id: string;
  name: string;
  plugin: string;
  state: "idle" | "busy";
  job: string | null;
  capabilities: Record<string, unknown>;
  detail: Record<string, unknown>;
};

/** The switches of security that the server brings off and lets change while it runs (`PUT /auth/policy`); turning one on is looser than recommended and needs `confirm_weak`. */
export const SIM_POLICY_KEYS = ["mdns_announce", "compat_api", "compat_write", "slice_enabled"] as const;

/** One request as the simulated server saw it. */
export type SimRequest = { method: string; path: string; authorization: string | null };

/** The password the simulated server accepts. */
export const SIM_PASSWORD = "correct horse";

/** A small deterministic generator (xorshift32). It reads no clock. */
export class SimRng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0 || 0x9e3779b9;
  }
  /** A number from 0 up to, not including, `n`. */
  below(n: number): number {
    let x = this.state;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    this.state = x;
    return x % n;
  }
}

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...extra } });
}

/** The tag of a text, as the server makes it: the same text is the same tag (a hash in quotes). */
function tagOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `"${h.toString(16).padStart(8, "0")}${text.length.toString(16)}"`;
}

/** The printers of the simulated server, as `GET /printers` of EH3D-SERVER answers (contract `eh3d.printers.status/1`): simulated ones, read only. */
export const SIM_PRINTERS = {
  schema: "eh3d.printers.status/1",
  read_only: true,
  printers: [
    {
      id: "printer-1", name: "Simulated A", family: "bambu_lan", health: "online", current: true, simulator_only: true, age_s: 1, certificate_seen: "",
      status: {
        state: "printing", temperatures: [{ name: "nozzle", current_c: 219.6, target_c: 220 }, { name: "bed", current_c: 60, target_c: 60 }],
        progress_pct: 42, remaining_s: 4980, remaining_estimated: false, layer: 50, layers: 120, job_name: "simulated", alerts: [], camera: { present: true },
      },
    },
    { id: "printer-2", name: "Simulated B", family: "moonraker", health: "offline", current: false, simulator_only: true, status: null, certificate_seen: "" },
  ],
};

/** The plain words of a simulated printer, as `GET /printers/{id}/access` answers (contract `eh3d.printers.access/1`). */
export function simAccess(id: string) {
  const busy = id === "printer-1";
  return {
    schema: "eh3d.printers.access/1", read_only: true, printer: id, name: busy ? "Simulated A" : "Simulated B", lang: "en", state: busy ? "printing" : "unknown",
    summary: busy ? "Printing. 42% done. About 1 hour 23 minutes left." : "The state is not current.", urgency: "none", sound: "none", speak: "", large_text: false,
    alerts: [], translations_reviewed: false,
  };
}

/** The history of a simulated printer, as `GET /printers/{id}/history` answers (contract `eh3d.printers.history/1`). */
export function simHistory(id: string) {
  return {
    schema: "eh3d.printers.history/1", read_only: true, printer: id, kept: 200,
    events: id === "printer-1" ? [{ at_unix: 1_700_000_100, printer: id, kind: "started", job_name: "simulated", alerts: [] }] : [],
  };
}

export class SimServer {
  mode: SimMode = "up";
  /** In `flaky` mode, the chance in a thousand that a request fails to connect. */
  flakyPerMille = 300;
  /** Every request that reached the server, in order (a request that failed to connect is not in it). */
  requests: SimRequest[] = [];
  /** How many requests were made, those that failed to connect included. */
  attempts = 0;
  /** The bodies of the requests that were sent (a request with no body is null), in the same order as `requests`. */
  bodies: unknown[] = [];
  /** The machines of the plugins: a laser and a CNC machine that are free, and a 3D printer that an emergency stop latched. */
  workMachines: SimWorkMachine[] = [
    { id: "laser-1", name: "Laser", plugin: "laser", state: "idle", job: null, capabilities: { evidence: "simulator", requests: ["gcode", "vector"] }, detail: { evidence: "simulator", simulator_only: true, estop_latched: false, beam_on: false } },
    { id: "cnc-1", name: "Router", plugin: "cnc", state: "idle", job: null, capabilities: { evidence: "simulator", requests: ["gcode"] }, detail: { evidence: "simulator", simulator_only: true, latched: false, state_word: "Idle" } },
    { id: "print-1", name: "Printer", plugin: "printer3d", state: "idle", job: null, capabilities: { evidence: "simulator", requests: ["print", "preheat"] }, detail: { evidence: "simulator", simulator_only: true, latched: true, auto_start_queue: false } },
  ];
  /** The role the simulated server gives a login. The full contract is for an administrator; the light view of the values is for any login. */
  role: "admin" | "operator" | "viewer" = "admin";
  /** The `contract_hash` the server says it has (the hash of the copy by default; set another to simulate a server whose contract is newer or older than the copy). */
  contractHash: string = CONTRACT_COPY_HASH;
  /** An administrator token without the scope of the policy: the full contract is refused, the light view is not. */
  noPolicyScope = false;
  /** How many times the light view was asked for, how many answers were `304`, and the `If-None-Match` of each request (null: none). */
  lightRequests = 0;
  notModified = 0;
  conditional: (string | null)[] = [];
  /** The value of each switch of security the simulated server lets change. All off, as a server starts. */
  policy: Record<string, boolean> = { mdns_announce: false, compat_api: false, compat_write: false, slice_enabled: false };
  private rng: SimRng;
  private tokens = new Set<string>();
  private issued = 0;

  constructor(seed = 1) {
    this.rng = new SimRng(seed);
  }

  /** The server forgets every login (it restarted, or the sessions expired): the tokens given before stop working. */
  expireSessions(): void {
    this.tokens.clear();
  }

  /** The transport to give to the client (`new Api(token, server.fetcher)`). */
  fetcher = (input: string, init?: RequestInit): Promise<Response> => {
    this.attempts += 1;
    if (this.mode === "down" || (this.mode === "flaky" && this.rng.below(1000) < this.flakyPerMille)) {
      return Promise.reject(new TypeError("fetch failed"));
    }
    if (this.mode === "hang") {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    }
    const method = (init?.method ?? "GET").toUpperCase();
    const path = input.replace(/^\/api\/v1/, "").split("?")[0];
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const authorization = headers.authorization ?? null;
    this.requests.push({ method, path, authorization });
    this.bodies.push(typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : null);
    if (this.mode === "unavailable") return Promise.resolve(json(503, { error: "unavailable", detail: "the server is starting" }));
    if (this.mode === "html") return Promise.resolve(new Response("<html><body>Bad gateway</body></html>", { status: 500 }));
    return Promise.resolve(this.answer(method, path, authorization, init?.body, headers["if-none-match"] ?? null));
  };

  /** The emergency stop and the releases, as the plugins answer them: the stop latches a CNC machine, a 3D printer or a laser (whose answer says whether it reached a controller: a simulated one has none), the release lets go of a latch. */
  private operate(id: string, route: string): Response {
    const m = this.workMachines.find((x) => x.id === id);
    if (!m) return json(404, { error: "not_found", detail: id });
    const stopRoute = route === "emergency-stop";
    const mine = stopRoute ? m.plugin === "cnc" || m.plugin === "printer3d" || m.plugin === "laser" : route === "laser/release" ? m.plugin === "laser" : m.plugin === "cnc" || m.plugin === "printer3d";
    if (!mine) return json(404, { error: "not_found", detail: `${route} on ${m.plugin}` });
    const key = m.plugin === "laser" ? "estop_latched" : "latched";
    m.detail = { ...m.detail, [key]: stopRoute };
    if (stopRoute) {
      m.job = null;
      m.state = "idle";
    }
    if (stopRoute && m.plugin === "laser") return json(200, { stopped_job: null, estop_latched: true, controller: { sent: false, detail: "the machine has no link to a controller (simulation)" } });
    return json(200, { ok: true, machine: m.id, latched: stopRoute });
  }

  /** The policy as `GET /auth/policy` answers it: every switch with its value and whether it is as strict as recommended (off is), and the keys that can change. */
  private policyView(): unknown {
    return { switches: Object.entries(this.policy).map(([key, value]) => ({ key, value, safe: value === false })), attention: Object.entries(this.policy).filter(([, value]) => value).map(([key]) => key), extra_apps: [], editable: Object.keys(this.policy) };
  }

  /** A switch of security: a value that is looser than recommended (on) is refused with `weak_confirm_required` until the request says `confirm_weak`. */
  private changePolicy(change: { key?: string; value?: unknown; confirm_weak?: boolean }): Response {
    const key = change.key ?? "";
    if (!(key in this.policy) || typeof change.value !== "boolean") return json(422, { error: "bad_request", detail: key });
    if (change.value && change.confirm_weak !== true) return json(409, { error: "weak_confirm_required", detail: key });
    this.policy[key] = change.value;
    return json(200, this.policyView());
  }

  /** `GET /settings/contract`: the contract of the settings, the value in force of each key that is not a secret (the default, or what the policy holds now) and the version of the server. */
  private contractView(): unknown {
    const doc = contractExample as unknown as { settings: { key: string; default: unknown; secret: boolean }[] };
    const values: Record<string, unknown> = {};
    for (const s of doc.settings) if (!s.secret) values[s.key] = s.key in this.policy ? this.policy[s.key] : s.default;
    return { ...contractExample, values, server_version: "0.0.0-sim", contract_hash: this.contractHash };
  }

  /** `GET /settings/values`: the light view, the way the server builds it: the value in force and its origin for each key, a secret as `***`, a path of the computer kept back. */
  private lightView(): unknown {
    const doc = contractExample as unknown as { settings: { key: string; default: unknown; secret: boolean; format?: string }[] };
    const settings: Record<string, unknown> = {};
    for (const s of doc.settings) {
      const editable = (SIM_POLICY_KEYS as readonly string[]).includes(s.key);
      if (s.secret) settings[s.key] = { v: "***", secret: true, editable };
      else if (s.format === "path") settings[s.key] = { hidden: true, origin: "file", editable };
      else {
        const v = s.key in this.policy ? this.policy[s.key] : s.default;
        settings[s.key] = { v, origin: s.key in this.policy && v !== s.default ? "override" : "file", editable };
      }
    }
    return { schema: "eh3d.settings.values/1", server_version: "0.0.0-sim", contract_hash: this.contractHash, count: Object.keys(settings).length, settings };
  }

  private signedIn(authorization: string | null): boolean {
    const m = /^Bearer (.+)$/.exec(authorization ?? "");
    return m !== null && this.tokens.has(m[1]);
  }

  private answer(method: string, path: string, authorization: string | null, body: BodyInit | null | undefined, ifNoneMatch: string | null = null): Response {
    if (method === "GET" && path === "/health") return json(200, healthExample);
    if (method === "POST" && path === "/auth/login") {
      const sent = JSON.parse(typeof body === "string" ? body : "{}") as { name?: string; password?: string };
      if (sent.password !== SIM_PASSWORD) return json(401, { error: "bad_login", detail: "the name or the password is wrong" });
      this.issued += 1;
      const token = `sim-token-${this.issued}`;
      this.tokens.add(token);
      return json(200, { token, name: sent.name ?? "", role: this.role, expires_s: 3600, app: "studio" });
    }
    if (!this.signedIn(authorization)) return json(401, { error: "unauthorized", detail: "log in first" });
    if (method === "GET" && path === "/session") return json(200, sessionExample);
    if (method === "GET" && path === "/fleet") return json(200, fleetExample);
    if (method === "GET" && path === "/jobs") return json(200, jobsExample);
    if (method === "GET" && path === "/work/machines") return json(200, { machines: this.workMachines });
    if (method === "GET" && path === "/printers") return json(200, SIM_PRINTERS);
    const words = /^\/printers\/([^/]+)\/(access|history)$/.exec(path);
    if (method === "GET" && words) {
      const id = decodeURIComponent(words[1]);
      if (!SIM_PRINTERS.printers.some((p) => p.id === id)) return json(404, { error: "unknown_printer", detail: "no such printer" });
      return json(200, words[2] === "access" ? simAccess(id) : simHistory(id));
    }
    const act = /^\/work\/machines\/([^/]+)\/(emergency-stop|release|laser\/release)$/.exec(path);
    if (method === "POST" && act) return this.operate(decodeURIComponent(act[1]), act[2]);
    if (method === "GET" && path === "/settings/contract") {
      if (this.role !== "admin" || this.noPolicyScope) return json(403, { error: this.role !== "admin" ? "forbidden" : "forbidden_scope", detail: "the contract is for an administrator with admin:policy" });
      return json(200, this.contractView());
    }
    if (method === "GET" && path === "/settings/values") {
      this.lightRequests += 1;
      this.conditional.push(ifNoneMatch);
      const view = this.lightView();
      const tag = tagOf(JSON.stringify(view));
      if (ifNoneMatch !== null && ifNoneMatch.split(",").some((t) => t.trim() === "*" || t.trim() === tag)) {
        this.notModified += 1;
        return new Response(null, { status: 304, headers: { etag: tag, "cache-control": "private, no-cache" } });
      }
      return json(200, view, { etag: tag, "cache-control": "private, no-cache" });
    }
    if (method === "GET" && path === "/auth/policy") {
      return json(200, this.policyView());
    }
    if (method === "PUT" && path === "/auth/policy") return this.changePolicy(JSON.parse(typeof body === "string" ? body : "{}") as { key?: string; value?: unknown; confirm_weak?: boolean });
    return json(404, { error: "not_found", detail: `${method} ${path}` });
  }
}
