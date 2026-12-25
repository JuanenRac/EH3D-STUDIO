// =============================================================================
// EH3D-STUDIO - src/services/hand.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * Moving a CNC machine by hand and the test fire of a laser from Studio. The person types the password again (the server checks it: `POST /auth/motion-unlock`), and then
 * each move or pulse goes only while a button is held: the server gives a hold (`POST /work/machines/{id}/hold`), this page beats it while the button is down and lets it
 * go when it comes up, and the jog or the fire names it. When the beats stop (the page froze or closed, the network went) the server ends the hold by itself and stops the
 * machine. No React here. GPL-3.0-or-later.
 */
import { ApiError } from "../api";
import type { ServiceHttp } from "./http";

/** The routes of the two orders that need the button, under `/work/machines/{id}/`. */
export const JOG_ROUTE = "jog";
export const FIRE_ROUTE = "laser/test-fire";

/** The plugins whose machine moves by hand (CNC) or fires a test pulse (laser). */
export const jogs = (plugin: string) => plugin === "cnc";
export const fires = (plugin: string) => plugin === "laser";

/** A hold the server gave: its id, how long a beat keeps it alive and how long it may last at the most. */
export interface HoldTicket {
  hold: string;
  beatMs: number;
  maxS: number;
}

/** What the server says after the password: how long the unlock lasts without use. */
export interface Unlocked {
  timeoutS: number;
}

const clamp = (v: unknown, low: number, high: number, standard: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : standard);
const machinePath = (machine: string) => `/work/machines/${encodeURIComponent(machine)}`;

export class HandClient {
  constructor(private http: ServiceHttp) {}

  /** Whether the server takes a jog or a test fire at all (its switch `hand_motion_enabled`). A server that does not say has no such switch. */
  enabled = async (): Promise<boolean> => {
    const r = await this.http.json<{ enabled?: unknown } | null>("GET", "/auth/motion-unlock");
    return r?.enabled !== false;
  };
  unlock = async (password: string): Promise<Unlocked> => {
    const r = await this.http.json<{ timeout_s?: unknown } | null>("POST", "/auth/motion-unlock", { json: { password } });
    return { timeoutS: clamp(r?.timeout_s, 30, 1800, 300) };
  };
  /** Locks the login again; the server lets its holds go. `keepalive` lets the request leave a page that is being closed. */
  lock = (keepalive = false) => this.http.json<unknown>("DELETE", "/auth/motion-unlock", { keepalive });

  arm = async (machine: string): Promise<HoldTicket> => {
    const r = await this.http.json<{ hold?: unknown; beat_ms?: unknown; max_s?: unknown } | null>("POST", `${machinePath(machine)}/hold`, { json: { confirm: true } });
    if (typeof r?.hold !== "string" || r.hold === "") throw new ApiError(0, "hold_required", "");
    return { hold: r.hold, beatMs: clamp(r.beat_ms, 100, 2000, 500), maxS: clamp(r.max_s, 5, 600, 60) };
  };
  beat = (machine: string, hold: string) => this.http.json<unknown>("POST", `${machinePath(machine)}/hold/${encodeURIComponent(hold)}/beat`);
  release = (machine: string, hold: string) => this.http.json<unknown>("DELETE", `${machinePath(machine)}/hold/${encodeURIComponent(hold)}`, { keepalive: true });
  order = (machine: string, route: string, body: Record<string, unknown>) => this.http.json<unknown>("POST", `${machinePath(machine)}/${route}`, { json: body });
}

export type HoldEnd = "released" | "too_long" | "failed";

export interface HoldEvents {
  /** The button is held (true) or not any more. */
  held: (on: boolean) => void;
  /** Why the hold ended when the person did not end it, and the refusal when there is one. */
  failed: (why: HoldEnd, error?: unknown) => void;
  /** The order was taken by the server. */
  done: () => void;
  /** The server took an order or a beat: the unlock starts its time again. */
  used: () => void;
}

interface Run {
  machine: string;
  ticket: HoldTicket | null;
  over: boolean;
  timers: ReturnType<typeof setTimeout>[];
}

/**
 * The button that is held. One press at a time. `press` asks for the hold, beats it twice in each window of the server and sends the order once; `release` ends it, at any
 * moment (also while the hold is still being asked for: the order is then never sent). A beat that fails, or that gets no answer within one window, ends it too.
 */
export class HeldOrder {
  private run: Run | null = null;

  constructor(private client: HandClient, private events: HoldEvents) {}

  get active(): boolean {
    return this.run !== null;
  }

  press(machine: string, route: string, body: (hold: string) => Record<string, unknown>): void {
    if (this.run) return;
    const run: Run = { machine, ticket: null, over: false, timers: [] };
    this.run = run;
    this.events.held(true);
    void this.go(run, route, body);
  }

  /** The button came up, the page was left or hidden, the network went: the hold ends and the server stops what it may still be moving. */
  release(): void {
    const run = this.run;
    if (run) this.end(run, "released");
  }

  private end(run: Run, why: HoldEnd, error?: unknown): void {
    if (run.over) return;
    run.over = true;
    run.timers.forEach(clearTimeout);
    if (this.run === run) this.run = null;
    this.letGo(run);
    this.events.held(false);
    if (why !== "released") this.events.failed(why, error);
  }

  private letGo(run: Run): void {
    // if this does not arrive the beats have stopped anyway, and the server ends the hold by itself
    if (run.ticket) void this.client.release(run.machine, run.ticket.hold).catch(() => undefined);
  }

  private async go(run: Run, route: string, body: (hold: string) => Record<string, unknown>): Promise<void> {
    try {
      const ticket = await this.client.arm(run.machine);
      run.ticket = ticket;
      if (run.over) {
        this.letGo(run);
        return;
      }
      this.events.used();
      run.timers.push(setTimeout(() => this.end(run, "too_long"), ticket.maxS * 1000));
      this.beatLater(run, ticket);
      await this.client.order(run.machine, route, body(ticket.hold));
      if (!run.over) this.events.done();
      this.events.used();
    } catch (e) {
      this.end(run, "failed", e);
    }
  }

  private beatLater(run: Run, ticket: HoldTicket): void {
    run.timers.push(
      setTimeout(() => {
        if (run.over) return;
        const late = setTimeout(() => this.end(run, "failed", new ApiError(0, "timeout", `${ticket.beatMs} ms`)), ticket.beatMs);
        run.timers.push(late);
        this.client.beat(run.machine, ticket.hold).then(
          () => {
            clearTimeout(late);
            if (run.over) return;
            this.events.used();
            this.beatLater(run, ticket);
          },
          (e) => {
            clearTimeout(late);
            this.end(run, "failed", e);
          },
        );
      }, Math.max(50, ticket.beatMs / 2)),
    );
  }
}

/** The settings of the hand of this browser: the three steps of a jog (mm), its feed (mm/min) and the power (%) and length (s) of a test fire. The server holds every jog and
 * every fire to its own tops whatever is written here. The same defaults and ranges as the phone app. */
export interface HandSettings {
  stepsMm: [number, number, number];
  feed: number;
  firePct: number;
  fireSeconds: number;
}

export const HAND_DEFAULTS: HandSettings = { stepsMm: [0.1, 1, 10], feed: 600, firePct: 1, fireSeconds: 0.2 };
export const HAND_KEY = "eh3d-studio.hand";

const inside = (v: unknown, low: number, high: number) => typeof v === "number" && Number.isFinite(v) && v >= low && v <= high;

export function validHand(s: HandSettings): boolean {
  return Array.isArray(s.stepsMm) && s.stepsMm.length === 3 && s.stepsMm.every((v) => inside(v, 0.001, 1000)) && inside(s.feed, 1, 30000) && inside(s.firePct, 0.1, 100) && inside(s.fireSeconds, 0.01, 10);
}

/** A number as a person writes it, with a point or a comma; NaN when it is none. */
export function parseHandNumber(text: string): number {
  const t = text.trim().replace(",", ".");
  return t === "" ? Number.NaN : Number(t);
}

export function readHand(): HandSettings {
  try {
    const kept = { ...HAND_DEFAULTS, ...(JSON.parse(window.localStorage.getItem(HAND_KEY) ?? "{}") as Partial<HandSettings>) };
    return validHand(kept) ? kept : HAND_DEFAULTS;
  } catch {
    return HAND_DEFAULTS;
  }
}

export function saveHand(s: HandSettings): boolean {
  if (!validHand(s)) return false;
  try {
    window.localStorage.setItem(HAND_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
