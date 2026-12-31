// =============================================================================
// EH3D-STUDIO - src/components/LaserAdjust.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The panel of the live adjustment of a laser job that runs or is held: it is offered only when the machine says the adjustment is on (`detail.live_adjust.enabled`) and a job is active,
 * its fields take whole percents of what the job was planned with inside the bounds the server gave, and what the server answers is what is shown. Simulator only. GPL-3.0-or-later. */
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { LaserAdjustClient, adjustBody, readLiveAdjust } from "../services/laseradjust";
import type { Adjusted } from "../services/laseradjust";
import type { WorkMachineInfo } from "../services/types";
import { Badge, Card, Field, StartButton } from "./ui";

export function LaserAdjust({ machines }: { machines: WorkMachineInfo[] }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const client = useMemo(() => new LaserAdjustClient(sv.http), [sv.http]);
  const [machine, setMachine] = useState("");
  const [power, setPower] = useState("");
  const [speed, setSpeed] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState<Adjusted | null>(null);
  const [busy, setBusy] = useState(false);
  const chosen = machines.find((m) => m.id === machine) ?? (machine === "" ? machines[0] : undefined);
  const live = chosen ? readLiveAdjust(chosen.detail) : null;

  // the machine shown is kept as the chosen one; when it goes, what was typed for it goes too and nothing is selected
  const first = machines[0]?.id ?? "";
  const gone = machine !== "" && !machines.some((m) => m.id === machine);
  useEffect(() => {
    if (machine === "" && first !== "" && (power !== "" || speed !== "")) setMachine(first);
  }, [machine, first, power, speed]);
  useEffect(() => {
    if (!gone) return;
    setPower("");
    setSpeed("");
    setProblem("");
    setDone(null);
  }, [gone]);

  const send = async () => {
    if (!chosen || !live) return;
    setDone(null);
    const r = adjustBody(power, speed, live);
    if (!r.ok) {
      setProblem(t(`la_bad_${r.problem}` as const));
      return;
    }
    setProblem("");
    setBusy(true);
    try {
      setDone(await client.adjust(chosen.id, r.body));
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const range = (b: { min: number; max: number } | null) => (b ? `${b.min}-${b.max} %` : "-");
  return (
    <Card title={t("la_title")} wide>
      <p className="hint">{t("la_intro")}</p>
      <Field label={t("jobs_machine")}>
        <select value={chosen?.id ?? ""} onChange={(e) => setMachine(e.target.value)}>
          {!chosen && <option value="">-</option>}
          {machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name || m.id}
            </option>
          ))}
        </select>
      </Field>
      {!chosen ? null : !live ? (
        <p className="hint" role="status">
          {t("la_unknown")}
        </p>
      ) : !live.enabled ? (
        <p className="hint" role="status">
          {t("la_off")}
        </p>
      ) : !live.job ? (
        <p className="hint" role="status">
          {t("la_no_job")}
        </p>
      ) : (
        <section aria-label="adjust">
          <p>
            <Badge tone="run">{t("la_job", { job: live.job })}</Badge>{" "}
            <small className="muted">{t("la_now", { power: live.powerPct ?? "-", speed: live.speedPct ?? "-" })}</small>
          </p>
          <Field label={`${t("la_power")} (${range(live.power)})`} hint={t("la_hint_power")}>
            <input data-field="power" inputMode="numeric" size={5} value={power} placeholder={String(live.powerPct ?? 100)} onChange={(e) => setPower(e.target.value)} />
          </Field>
          <Field label={`${t("la_speed")} (${range(live.speed)})`} hint={t("la_hint_speed")}>
            <input data-field="speed" inputMode="numeric" size={5} value={speed} placeholder={String(live.speedPct ?? 100)} onChange={(e) => setSpeed(e.target.value)} />
          </Field>
          {problem !== "" && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <div className="form-actions">
            <StartButton label={t("la_send")} disabled={busy} onConfirm={() => void send()} />
          </div>
          {done && (
            <p role="status" aria-label="adjusted">
              <Badge tone="ok">{t("la_done", { power: done.powerPct ?? "-", speed: done.speedPct ?? "-" })}</Badge>{" "}
              <small className="muted">{t(done.appliedTo === "controller" ? "la_on_controller" : "la_on_simulator")}</small>
            </p>
          )}
        </section>
      )}
    </Card>
  );
}
