// =============================================================================
// EH3D-STUDIO - src/components/RestartWaitingBox.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The new version is installed but the server was not restarted, because the helper could not tell whether a job runs. A person looks at what a restart would discard and
 * confirms it. The confirmation names exactly what was shown and is never sent again by itself: when the server answers that it changed, the person looks again. */
import { useState } from "react";
import { useApp } from "../context";
import { ROWS } from "../texts";
import type { TextKey } from "../i18n";
import type { RestartWaiting } from "../types";

export function RestartWaitingBox({ waiting, onDone }: { waiting: RestartWaiting; onDone: () => void }) {
  const { api, session, t, err, say } = useApp();
  // what the person is looking at: a later reading of the view does not change it under their eyes
  const [shown, setShown] = useState<RestartWaiting | null>(null);
  const [busy, setBusy] = useState(false);
  const stateName = (state: string) => {
    const key = [`job_${state}`, `wk_st_${state}`].find((k) => k in ROWS);
    return key ? t(key as TextKey) : state;
  };
  const confirm = async (what: RestartWaiting) => {
    setBusy(true);
    try {
      await api.restartServer(
        what.id,
        what.discards.jobs.map((j) => j.id),
      );
      say(t("up_asked"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      setShown(null);
      setBusy(false);
      onDone();
    }
  };
  return (
    <div className="warn-box" role="alert" data-testid="restart-waiting">
      <p>
        <strong>{t("rs_title")}</strong> {t(waiting.why === "old" ? "rs_why_old" : "rs_why_damaged")}
      </p>
      {typeof waiting.mark_jobs === "number" && typeof waiting.mark_age_s === "number" && <p className="hint">{t("rs_mark", { n: waiting.mark_jobs, s: waiting.mark_age_s })}</p>}
      {session.is_token ? (
        <p className="hint">{t("rs_person")}</p>
      ) : !shown ? (
        <button type="button" onClick={() => setShown(waiting)}>
          {t("rs_open")}
        </button>
      ) : (
        <div>
          {!shown.discards.jobs_known && <p className="error">{t("rs_unknown")}</p>}
          {shown.discards.jobs.length > 0 ? (
            <>
              <p>{t("rs_stops")}</p>
              <ul>
                {shown.discards.jobs.map((j) => (
                  <li key={j.id}>
                    {j.machine}: {j.name || j.id} ({stateName(j.state)})
                  </li>
                ))}
              </ul>
            </>
          ) : (
            shown.discards.jobs_known && <p>{t("rs_none")}</p>
          )}
          {shown.discards.logins_end && <p>{t("rs_logins")}</p>}
          <p>{t("rs_look")}</p>
          <div className="form-actions">
            <button type="button" className="danger" disabled={busy} onClick={() => void confirm(shown)}>
              {t("rs_confirm")}
            </button>
            <button type="button" onClick={() => setShown(null)}>
              {t("act_cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
