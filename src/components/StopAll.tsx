// =============================================================================
// EH3D-STUDIO - src/components/StopAll.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The stop of every machine, on every page: one request (`POST /stop-all`) and the report of how each machine ended. Nothing is called stopped unless the server says `stopped`; with no
 * report every machine this page can list is asked one by one and the page says that nothing is confirmed. A software stop, not a hardware emergency stop. GPL-3.0-or-later. */
import { useState } from "react";
import { ApiError } from "../api";
import type { StopAllMachine, StopAllReport } from "../api";
import { useApp } from "../context";
import type { TextKey } from "../i18n";
import { useServices } from "../services/context";
import { readStop, stopRoute } from "../services/safety";
import { DangerButton } from "./ui";

const WORDS: Record<string, TextKey> = { idle: "sa_idle", asked: "sa_asked", not_reached: "sa_not_reached", refused: "sa_refused", error: "sa_error", no_answer: "sa_no_answer" };

/** The text of one machine of the report; an outcome this page does not know reads as a failure. */
export function stopWordKey(m: Pick<StopAllMachine, "outcome" | "evidence">): TextKey {
  if (m.outcome === "stopped") return m.evidence === "simulator" ? "sa_simulator" : "sa_stopped";
  return WORDS[m.outcome] ?? "sa_error";
}

/** What was left when there was no report: `listed` is false when the machines could not even be listed, `lost` names those whose stop did not get there. */
interface Unconfirmed {
  listed: boolean;
  lost: string[];
}

export function StopAll() {
  const { api, t, err, say } = useApp();
  const sv = useServices();
  const [waiting, setWaiting] = useState(false);
  const [report, setReport] = useState<StopAllReport | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<Unconfirmed | null>(null);

  const oneByOne = async (): Promise<Unconfirmed> => {
    const lost: string[] = [];
    let listed = true;
    const ask = async <M extends { name: string }>(list: Promise<M[]>, stop: (m: M) => Promise<boolean>) => {
      let machines: M[];
      try {
        machines = await list;
      } catch {
        listed = false;
        return;
      }
      await Promise.all(machines.map((m) => stop(m).then((got) => (got ? undefined : void lost.push(m.name)), () => void lost.push(m.name))));
    };
    await Promise.all([
      ask(api.fleet().then((f) => f.machines), (m) => api.stopMachine(m.id).then((answer) => readStop(answer).kind !== "lost")),
      // with no route of its own and no job there is nothing to ask
      ask(sv.work.machines(), (m) => (stopRoute(m.plugin) === null && !m.job ? Promise.resolve(true) : sv.work.emergencyStop(m.id, m.plugin, m.job).then((answer) => readStop(answer).kind !== "lost"))),
    ]);
    return { listed, lost };
  };

  const stopEverything = async () => {
    setReport(null);
    setUnconfirmed(null);
    setWaiting(true);
    try {
      setReport(await api.stopAll());
    } catch (e) {
      // a login that ended takes the person back to the sign-in, and the stop is still asked machine by machine first
      setUnconfirmed(await oneByOne());
      if (e instanceof ApiError && e.status === 401) {
        say(t("stop_not_sent"), "error");
        err(e);
      }
    } finally {
      setWaiting(false);
    }
  };

  const bad = unconfirmed !== null || report?.needs_attention === true;
  return (
    <div className="stopall">
      <div className="stopall-bar" title={t("sa_hint")}>
        <DangerButton label={t("sa_button")} onConfirm={() => void stopEverything()} />
      </div>
      {waiting && (
        <p className="stopall-waiting" role="status">
          {t("sa_waiting")}
        </p>
      )}
      {(report !== null || unconfirmed !== null) && (
        <div className={`stopall-report${bad ? " bad" : ""}`} role={bad ? "alert" : "status"}>
          <strong>{t("sa_title")}</strong>
          {unconfirmed && <p className="error">{t("sa_no_report")}</p>}
          {unconfirmed && !unconfirmed.listed && <p className="error">{t("stop_not_sent")}</p>}
          {unconfirmed && unconfirmed.lost.length > 0 && <p className="error">{t("sa_lost", { names: unconfirmed.lost.join(", ") })}</p>}
          {report && report.machines.length === 0 && <p>{t("sa_none")}</p>}
          {report && (
            <ul>
              {report.machines.map((m) => (
                <li key={m.id} className={m.outcome === "stopped" || m.outcome === "idle" ? "" : "error"}>
                  {m.name || m.id}: {t(stopWordKey(m))}
                  {m.outcome !== "stopped" && m.outcome !== "idle" && m.detail ? ` (${m.detail})` : ""}
                </li>
              ))}
            </ul>
          )}
          <p className="muted">{t("sa_note")}</p>
          <button
            type="button"
            onClick={() => {
              setReport(null);
              setUnconfirmed(null);
            }}
          >
            {t("act_close")}
          </button>
        </div>
      )}
    </div>
  );
}
