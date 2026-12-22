// =============================================================================
// EH3D-STUDIO - src/services/printeraccess.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * What a printer says in plain words and how its prints went: `GET /api/v1/printers/{id}/access?lang=` (contract `eh3d.printers.access/1`) and
 * `GET /api/v1/printers/{id}/history?limit=` (contract `eh3d.printers.history/1`) of EH3D-SERVER. Both are **read only**: the server only turns what the printers already
 * said into words and keeps a bounded list of how the prints ended; nothing is asked of a printer. The words come from the server in the language asked for, so Studio does not
 * rewrite them; it only reads them field by field, cuts what is long and drops what is of another kind. The server decides what is worth a sound or a voice (`sound`, `speak`,
 * `large_text`); Studio decides whether to play or to speak. Everything seen here was seen against a simulator: nothing has run on a real printer. GPL-3.0-or-later.
 */
import { ApiError } from "../api";

export const ACCESS_SCHEMA = "eh3d.printers.access/1";
export const HISTORY_SCHEMA = "eh3d.printers.history/1";

export const URGENCIES = ["none", "info", "attention", "urgent"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const SOUNDS = ["none", "soft", "alarm"] as const;
export type Sound = (typeof SOUNDS)[number];

export const HISTORY_KINDS = ["started", "paused", "resumed", "finished", "failed", "cancelled", "error", "emergency"] as const;
export type HistoryKind = (typeof HISTORY_KINDS)[number];

/** The most events asked for (the server keeps 200 and refuses nothing above, it only cuts). */
export const HISTORY_LIMIT = 50;
const MAX_ALERTS = 32;
const MAX_EVENTS = 200;
const MAX_TEXT = 400;

export interface AccessAlert {
  source: string;
  code: string;
  severity: string;
  urgency: Urgency;
  sound: Sound;
  plain: string;
  detail: string;
}

export interface PrinterAccess {
  printer: string;
  name: string;
  lang: string;
  state: string;
  summary: string;
  urgency: Urgency;
  sound: Sound;
  /** What a voice may read; empty when nothing is worth reading. */
  speak: string;
  largeText: boolean;
  /** Whether the server can read the `speak` text aloud with its own voice program (`GET /printers/{id}/access/voice`); false when it says nothing, as an older server. */
  voiceOffered: boolean;
  alerts: AccessAlert[];
  /** False when no native speaker has reviewed the words of the server. */
  reviewed: boolean;
}

export interface HistoryEvent {
  atUnix: number;
  printer: string;
  kind: HistoryKind;
  job: string;
  alerts: string[];
}

export interface PrinterHistory {
  printer: string;
  kept: number;
  events: HistoryEvent[];
}

type Record_ = Record<string, unknown>;

function record(v: unknown): Record_ | null {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record_) : null;
}

function text(v: unknown, max = MAX_TEXT): string {
  if (typeof v !== "string") return "";
  // control characters and the ones that turn the reading order around are not shown
  return [...v.replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, "")].slice(0, max).join("");
}

function oneOf<T extends string>(v: unknown, words: readonly T[], otherwise: T): T {
  return typeof v === "string" && (words as readonly string[]).includes(v) ? (v as T) : otherwise;
}

/** The plain words of an answer. An answer that is not the contract is refused: an empty text must not be taken for "nothing to say". */
export function parseAccess(v: unknown): PrinterAccess {
  const d = record(v);
  if (!d || d.schema !== ACCESS_SCHEMA) throw new ApiError(0, "bad_response", ACCESS_SCHEMA);
  const alerts: AccessAlert[] = [];
  if (Array.isArray(d.alerts)) {
    for (const entry of d.alerts.slice(0, MAX_ALERTS)) {
      const a = record(entry);
      if (!a) continue;
      alerts.push({
        source: text(a.source, 32),
        code: text(a.code, 64),
        severity: text(a.severity, 16),
        urgency: oneOf(a.urgency, URGENCIES, "attention"),
        sound: oneOf(a.sound, SOUNDS, "none"),
        plain: text(a.plain),
        detail: text(a.detail, 128),
      });
    }
  }
  const urgency = oneOf(d.urgency, URGENCIES, "none");
  return {
    printer: text(d.printer, 128),
    name: text(d.name, 128),
    lang: text(d.lang, 8),
    state: text(d.state, 32),
    summary: text(d.summary),
    // an urgency that is not known is not taken as calm
    urgency: typeof d.urgency === "string" && (URGENCIES as readonly string[]).includes(d.urgency) ? urgency : "attention",
    sound: oneOf(d.sound, SOUNDS, "none"),
    speak: text(d.speak, 1000),
    largeText: d.large_text === true,
    voiceOffered: record(d.voice)?.offered === true,
    alerts,
    reviewed: d.translations_reviewed === true,
  };
}

/** The history of an answer, the newest first as the server sends it. */
export function parseHistory(v: unknown): PrinterHistory {
  const d = record(v);
  if (!d || d.schema !== HISTORY_SCHEMA || !Array.isArray(d.events)) throw new ApiError(0, "bad_response", HISTORY_SCHEMA);
  const events: HistoryEvent[] = [];
  for (const entry of d.events.slice(0, MAX_EVENTS)) {
    const e = record(entry);
    // an event of a kind this version does not know is not shown as another kind
    if (!e || typeof e.at_unix !== "number" || !Number.isFinite(e.at_unix) || e.at_unix < 0) continue;
    if (typeof e.kind !== "string" || !(HISTORY_KINDS as readonly string[]).includes(e.kind)) continue;
    events.push({
      atUnix: e.at_unix,
      printer: text(e.printer, 128),
      kind: e.kind as HistoryKind,
      job: text(e.job_name, 128),
      alerts: Array.isArray(e.alerts) ? e.alerts.slice(0, MAX_ALERTS).map((c) => text(c, 64)).filter((c) => c !== "") : [],
    });
  }
  return { printer: text(d.printer, 128), kept: typeof d.kept === "number" && Number.isFinite(d.kept) ? d.kept : 0, events };
}

export function accessPath(id: string): string {
  return `/printers/${encodeURIComponent(id)}/access`;
}

/** The voice of the server for the notice of a printer: a WAV, `204` when there is nothing to say, `409 voice_off` and `502 voice_failed` when it cannot. */
export function voicePath(id: string): string {
  return `/printers/${encodeURIComponent(id)}/access/voice`;
}

/** The most bytes of a voice that Studio keeps (the server's program decides its length; a WAV of a short notice is far smaller). */
export const MAX_VOICE_BYTES = 4 * 1024 * 1024;

/** The WAV of an answer of the voice route: null for `204` (nothing worth saying); an answer that is not a WAV file is refused, so that no page plays something else. */
export function parseVoice(reply: { status: number; body: Uint8Array }): Uint8Array | null {
  if (reply.status === 204 || reply.body.length === 0) return null;
  const b = reply.body;
  const tag = (at: number) => String.fromCharCode(b[at] ?? 0, b[at + 1] ?? 0, b[at + 2] ?? 0, b[at + 3] ?? 0);
  if (b.length < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new ApiError(0, "bad_response", "audio/wav");
  return b;
}

export function historyPath(id: string): string {
  return `/printers/${encodeURIComponent(id)}/history`;
}

/** The number of events asked for, kept between 1 and what the server keeps. */
export function historyLimit(limit: number): number {
  return Math.min(MAX_EVENTS, Math.max(1, Math.floor(limit)));
}

export function urgencyKey(u: Urgency): `pw_urgency_${Urgency}` {
  return `pw_urgency_${u}`;
}

export function kindKey(k: HistoryKind): `pw_kind_${HistoryKind}` {
  return `pw_kind_${k}`;
}

/** The moment of an event as the person's own date and time. */
export function momentText(atUnix: number, lang: string): string {
  try {
    return new Date(atUnix * 1000).toLocaleString(lang, { dateStyle: "short", timeStyle: "short" });
  } catch {
    return new Date(atUnix * 1000).toISOString();
  }
}
