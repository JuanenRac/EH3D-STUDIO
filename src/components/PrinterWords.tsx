// =============================================================================
// EH3D-STUDIO - src/components/PrinterWords.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What each printer of the server says in plain words (state, alerts, how urgent it is) and how its last prints went, from `GET /printers/{id}/access` and
 * `GET /printers/{id}/history`. Read only: nothing is sent to a printer. The server says what is worth a sound or a voice; this page plays one note when something new is
 * worth it (and the person has the sounds on) and offers to read the text aloud with the voice of the browser, when it has one. When the server says it has a voice of its own
 * (`voice.offered`, its switch `voice_engine`, off by default), a second button plays the WAV it makes (`GET /printers/{id}/access/voice`); a box, off at every start, plays it
 * by itself for the urgent notices that are new. A voice that the server refuses or cannot make falls back on the voice of the browser and is told in a sentence. A server that
 * does not have the routes yet is told in a sentence, never as an error. Simulator only: no voice program of a real server was heard. GPL-3.0-or-later. */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ApiError } from "../api";
import { useApp } from "../context";
import { beep } from "../attention";
import { useServices } from "../services/context";
import { kindKey, momentText, urgencyKey } from "../services/printeraccess";
import type { PrinterAccess, PrinterHistory, Urgency } from "../services/printeraccess";
import { printerKey } from "../services/printers";
import type { Printer } from "../services/printers";
import { Badge, Card } from "./ui";

interface Words {
  key: string;
  id: string;
  access: PrinterAccess | null;
  history: PrinterHistory | null;
  /** The server has no such route (an older server). */
  missing: boolean;
  failed: unknown;
}

// the most printers read in one round
const MAX_ROUND = 16;

const URGENCY_TONE: Record<Urgency, "ok" | "dim" | "wait" | "bad"> = { none: "ok", info: "dim", attention: "wait", urgent: "bad" };

function absent(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 404 || e.status === 501) && e.code !== "printers_off" && e.code !== "unknown_printer";
}

export function speak(a: Pick<PrinterAccess, "speak" | "lang">): boolean {
  try {
    const synth = (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    const Utterance = (globalThis as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance }).SpeechSynthesisUtterance;
    if (!synth || !Utterance || a.speak === "") return false;
    const u = new Utterance(a.speak);
    u.lang = a.lang;
    synth.cancel();
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

/** Plays the WAV of the voice of the server: true when it started. Nothing is played without the browser having an Audio and a way to give it the bytes. */
export async function playWav(wav: Uint8Array): Promise<boolean> {
  try {
    const g = globalThis as { Audio?: typeof Audio; URL?: typeof URL; Blob?: typeof Blob };
    if (!g.Audio || !g.URL || typeof g.URL.createObjectURL !== "function" || !g.Blob) return false;
    const url = g.URL.createObjectURL(new g.Blob([wav as unknown as BlobPart], { type: "audio/wav" }));
    const done = () => g.URL!.revokeObjectURL(url);
    const audio = new g.Audio(url);
    audio.addEventListener("ended", done);
    audio.addEventListener("error", done);
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

export function canSpeak(): boolean {
  const g = globalThis as { speechSynthesis?: unknown; SpeechSynthesisUtterance?: unknown };
  return !!g.speechSynthesis && !!g.SpeechSynthesisUtterance;
}

/** The words and the history of the printers of a reading of the list: asked again every time the list is read again, and not at all while there is no list. */
export function PrinterWordsCard({ printers }: { printers: readonly Printer[] | null }) {
  const { t, err, lang, alerts } = useApp();
  const sv = useServices();
  const allowed = sv.allowed("machines.view");
  const [rows, setRows] = useState<Words[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tick, setTick] = useState(0);
  const told = useRef<Map<string, string>>(new Map());
  // the voice of the server by itself for the urgent notices that are new: off at every start, never kept
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = auto;
  const [voiceNote, setVoiceNote] = useState<{ id: string; text: string } | null>(null);

  /** One voice of the server for one printer; a refusal or a failure is said and the voice of the browser reads the text instead. */
  const hear = async (a: PrinterAccess, id: string) => {
    try {
      const wav = await sv.printers.voice(id, lang);
      if (wav === null) {
        setVoiceNote({ id, text: t("pw_voice_nothing") });
        return;
      }
      if (await playWav(wav)) setVoiceNote(null);
      else {
        setVoiceNote({ id, text: t("pw_voice_no_audio") });
        speak(a);
      }
    } catch (e) {
      setVoiceNote({ id, text: err(e) });
      speak(a);
    }
  };
  const hearRef = useRef(hear);
  hearRef.current = hear;

  useEffect(() => {
    if (!allowed || printers === null) return;
    let alive = true;
    const round = async (): Promise<Words[]> =>
      Promise.all(
        printers.slice(0, MAX_ROUND).map(async (p): Promise<Words> => {
          const [a, h] = await Promise.allSettled([sv.printers.access(p.id, lang), sv.printers.history(p.id)]);
          const reason = a.status === "rejected" ? a.reason : h.status === "rejected" ? h.reason : null;
          return {
            key: printerKey(p),
            id: p.id,
            access: a.status === "fulfilled" ? a.value : null,
            history: h.status === "fulfilled" ? h.value : null,
            missing: (a.status === "rejected" && absent(a.reason)) || (h.status === "rejected" && absent(h.reason)),
            failed: reason !== null && !absent(reason) ? reason : null,
          };
        }),
      );
    round().then(
      (r) => {
        if (!alive) return;
        setRows(r);
        setError(null);
        // one note for what is new and worth a sound; what was already there when the page opened is not played
        const first = told.current.size === 0;
        let play = false;
        for (const w of r) {
          if (!w.access) continue;
          const mark = `${w.access.urgency}|${w.access.summary}|${w.access.alerts.map((x) => x.code).join(",")}`;
          const fresh = !first && told.current.get(w.key) !== mark;
          if (fresh && w.access.sound !== "none") play = true;
          // the voice of the server only when the person turned it on, the server offers it and the notice is urgent
          if (fresh && autoRef.current && alerts && w.access.voiceOffered && w.access.urgency === "urgent" && w.access.speak !== "") void hearRef.current(w.access, w.id);
          told.current.set(w.key, mark);
        }
        if (play && alerts) beep();
      },
      (e) => {
        if (alive) setError(e);
      },
    );
    return () => {
      alive = false;
    };
  }, [printers, allowed, lang, alerts, sv, tick]);

  if (!allowed || printers === null || printers.length === 0) return null;

  return (
    <Card title={t("pw_title")} actions={<button onClick={() => setTick((n) => n + 1)}>{t("act_refresh")}</button>}>
      <p className="muted">{t("pw_help")}</p>
      {(rows ?? []).some((w) => w.access?.voiceOffered) && (
        <p>
          <label>
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> {t("pw_voice_auto")}
          </label>
        </p>
      )}
      {error != null && (
        <p className="error" role="alert">
          {err(error)}
        </p>
      )}
      {rows === null && error == null && <p className="muted">{t("svc_loading")}</p>}
      {(rows ?? []).map((w) => (
        <PrinterWords key={w.key} w={w} onHear={hear} note={voiceNote?.id === w.id ? voiceNote.text : null} />
      ))}
    </Card>
  );
}

function PrinterWords({ w, onHear, note }: { w: Words; onHear: (a: PrinterAccess, id: string) => Promise<void>; note: ReactNode }) {
  const { t, err, lang } = useApp();
  const a = w.access;
  return (
    <section data-printer-words={w.id} aria-label={a?.name || w.id}>
      <h4>{a?.name || w.id}</h4>
      {w.missing && (
        <p className="muted">{t("pw_missing")}</p>
      )}
      {w.failed != null && (
        <p className="error" role="alert">
          {err(w.failed)}
        </p>
      )}
      {a && (
        <>
          <p style={a.largeText ? { fontSize: "1.5em", fontWeight: 600 } : undefined}>
            <Badge tone={URGENCY_TONE[a.urgency]}>{t(urgencyKey(a.urgency))}</Badge> {a.summary}
            {a.speak !== "" && canSpeak() && (
              <>
                {" "}
                <button onClick={() => speak(a)}>{t("pw_read_aloud")}</button>
              </>
            )}
            {a.speak !== "" && a.voiceOffered && (
              <>
                {" "}
                <button onClick={() => void onHear(a, w.id)}>{t("pw_voice_server")}</button>
              </>
            )}
          </p>
          {note != null && note !== "" && (
            <p className="muted" role="status">
              {note}
            </p>
          )}
          {a.alerts.length > 0 && (
            <ul aria-label={t("pw_alerts")}>
              {a.alerts.map((x, i) => (
                <li key={`${x.code}-${i}`}>
                  <Badge tone={URGENCY_TONE[x.urgency]}>{t(urgencyKey(x.urgency))}</Badge> {x.plain}
                  {x.code !== "" && <small className="muted machine-facts"> {x.code}</small>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {w.history && (
        <>
          <h5>{t("pw_history")}</h5>
          {w.history.events.length === 0 ? (
            <p className="muted">{t("pw_history_none")}</p>
          ) : (
            <ul aria-label={t("pw_history")}>
              {w.history.events.map((e, i) => (
                <li key={`${e.atUnix}-${i}`}>
                  {momentText(e.atUnix, lang)}: {t(kindKey(e.kind))}
                  {e.job !== "" ? ` (${e.job})` : ""}
                  {e.alerts.length > 0 ? ` - ${t("pw_event_alerts", { codes: e.alerts.join(", ") })}` : ""}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
