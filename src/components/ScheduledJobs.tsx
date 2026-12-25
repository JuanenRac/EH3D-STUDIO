// =============================================================================
// EH3D-STUDIO - src/components/ScheduledJobs.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The jobs scheduled for a time of day: the field that schedules the request of the form of the queue, and the list of what waits and what became of it. At its time the
 * server only queues the job; a person starts it. Shown only while the server has the switch on (or keeps records). GPL-3.0-or-later. */
import { useState } from "react";
import { ApiError } from "../api";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { whenText } from "../services/format";
import { browserZone, instantOfLocal, makeSchedule, removeSchedule } from "../services/schedules";
import type { Schedule, ScheduleState } from "../services/schedules";
import { Badge, Card, DangerButton, Empty, Field } from "./ui";
import type { TextKey } from "../i18n";

const STATE_TEXT: Record<ScheduleState, TextKey> = { pending: "sc_st_pending", firing: "sc_st_firing", queued: "sc_st_queued", missed: "sc_st_missed", failed: "sc_st_failed" };
const TONE: Record<ScheduleState, "ok" | "run" | "wait" | "bad" | "dim"> = { pending: "wait", firing: "run", queued: "ok", missed: "bad", failed: "bad" };
const REASONS: Record<string, TextKey> = { late: "sc_reason_late", interrupted: "sc_reason_interrupted", owner: "sc_reason_owner" };

export function ScheduleField({ machine, name, request, scheduled }: { machine: string; name: string; request: unknown; scheduled: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);
  const at = instantOfLocal(when);
  const bad = when !== "" && (at === null || at * 1000 <= Date.now());

  const schedule = async () => {
    if (at === null || !machine || request === null) return;
    setBusy(true);
    try {
      await makeSchedule(sv.http, { machine, request, at, zone: browserZone(), name: name.trim() || undefined });
      say(t("sc_done"), "ok");
      setWhen("");
      scheduled();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="row-actions">
      <Field label={t("sc_when")} hint={t("sc_zone", { zone: browserZone() })}>
        <input type="datetime-local" value={when} aria-invalid={bad} onChange={(e) => setWhen(e.target.value)} />
      </Field>
      <button disabled={busy || bad || at === null || !machine || request === null} onClick={() => void schedule()}>
        {t("sc_schedule")}
      </button>
      {bad && (
        <p className="error" role="alert">
          {t("err_bad_schedule_time")}
        </p>
      )}
    </div>
  );
}

export function ScheduledJobsCard({ items, reload }: { items: Schedule[]; reload: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const canRemove = sv.allowed("jobs.cancel");
  const remove = async (id: string) => {
    try {
      await removeSchedule(sv.http, id);
      reload();
    } catch (e) {
      say(err(e), "error");
    }
  };
  return (
    <Card title={t("sc_title")} actions={<button onClick={reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("sc_note")}</p>
      {items.length === 0 ? (
        <Empty>{t("sc_none")}</Empty>
      ) : (
        <ul className="notices">
          {items.map((s) => (
            <li key={s.id} data-schedule={s.id}>
              <Badge tone={TONE[s.state]}>{t(STATE_TEXT[s.state])}</Badge> <strong>{s.name}</strong> · {s.machine} · {whenText(s.at)}
              {s.zone && s.zone !== browserZone() ? ` (${s.zone})` : ""}
              {s.reason && <span> · {REASONS[s.reason] ? t(REASONS[s.reason]) : err(refusalOf(s.reason))}</span>}{" "}
              {canRemove && s.state !== "firing" && <DangerButton label={t("sc_remove")} onConfirm={() => void remove(s.id)} />}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** The code of a refusal as the error it was, so that it is told with its sentence. */
function refusalOf(code: string): ApiError {
  return new ApiError(409, code, "");
}
