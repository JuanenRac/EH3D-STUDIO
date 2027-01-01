// =============================================================================
// EH3D-STUDIO - src/components/HeadOutputs.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The paste dispenser, the generic actuators and the check of a head node. The server has a switch for them, off by default. Whatever switches something on is offered only
 * after the person says the head is in view, is asked twice and, when the server says the login is locked, asks for the password; nothing is sent again by itself after the
 * password. Switching off and stopping are always offered, also when the head cannot be read. Seen only against a simulator. GPL-3.0-or-later.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import { HandClient } from "../services/hand";
import type { HeadOutputs, HeadSelftest, PnpNode } from "../services/pnp";
import { whenText } from "../services/format";
import { Badge, Card, Field, StartButton } from "./ui";

const ACTUATORS = [1, 2, 3, 4] as const;

export function HeadOutputsCard({ node, onClose, onChecked }: { node: PnpNode; onClose: () => void; onChecked: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const hand = useMemo(() => new HandClient(sv.http), [sv.http]);
  const [data, setData] = useState<HeadOutputs | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [off, setOff] = useState(false);
  const [seen, setSeen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<Record<number, string>>({});
  const [check, setCheck] = useState<HeadSelftest | null>(node.last_selftest ?? null);
  const alive = useRef(true);
  const unlockedHere = useRef(false);

  const read = useCallback(async () => {
    try {
      const answer = await sv.pnp.outputs(node.id);
      if (!alive.current) return;
      setData(answer);
      setProblem(null);
    } catch (e) {
      if (!alive.current) return;
      setData(null);
      setOff(e instanceof ApiError && e.code === "pnp_head_outputs_off");
      setProblem(err(e));
    }
    // `err` is made anew with each draw; it only words the refusal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sv.pnp, node.id]);

  useEffect(() => {
    alive.current = true;
    void read();
    return () => {
      alive.current = false;
      // a login this card unlocked is locked again when the card is left
      if (unlockedHere.current) void hand.lock(true).catch(() => undefined);
    };
  }, [read, hand]);

  const send = async (order: () => Promise<unknown>, after?: (answer: unknown) => void) => {
    setBusy(true);
    try {
      const answer = await order();
      if (!alive.current) return;
      after?.(answer);
      say(t("ho_sent"), "ok");
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.code === "motion_locked") setLocked(true);
      say(err(e), "error");
    } finally {
      if (alive.current) {
        setBusy(false);
        void read();
      }
    }
  };

  // switching off leaves whatever else is on its way, and does not free the buttons that order holds
  const switchOff = async (order: () => Promise<unknown>) => {
    try {
      await order();
      if (alive.current) say(t("ho_sent"), "ok");
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.code === "motion_locked") setLocked(true);
      say(err(e), "error");
    } finally {
      if (alive.current) void read();
    }
  };

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    if (password === "" || busy) return;
    setBusy(true);
    try {
      await hand.unlock(password);
      unlockedHere.current = true;
      if (!alive.current) {
        void hand.lock(true).catch(() => undefined);
        return;
      }
      setLocked(false);
      say(t("ho_unlocked"), "ok");
    } catch (x) {
      if (alive.current) say(err(x), "error");
    } finally {
      if (alive.current) {
        setPassword("");
        setBusy(false);
      }
    }
  };

  const onBlocked = busy || !seen;
  const percentOf = (id: number) => {
    const typed = percent[id] ?? "100";
    const n = Number(typed);
    return typed.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
  };

  return (
    <Card title={t("ho_title", { name: node.name })} actions={<button type="button" onClick={onClose}>{t("ho_close")}</button>}>
      <p className="muted">
        {t("ho_help")} {node.evidence === "simulator" && <Badge tone="wait">{t("sim_only")}</Badge>}
      </p>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {locked && (
        <form className="stack" onSubmit={(e) => void unlock(e)}>
          <Field label={t("hm_password")}>
            <input type="password" name="head-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy || password === ""}>
              {t("hm_unlock")}
            </button>
          </div>
        </form>
      )}
      {!off && (
        <label className="check">
          <input type="checkbox" name="head-seen" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> {t("ho_confirm")}
        </label>
      )}
      <table className="table">
        <tbody>
          {ACTUATORS.map((id) => {
            const a = data?.actuators.find((x) => x.id === id);
            const pct = percentOf(id);
            return (
              <tr key={id}>
                <td>{t("ho_actuator", { n: id })}</td>
                <td>{a ? (a.configured ? <Badge tone={a.percent > 0 ? "run" : "dim"}>{`${a.percent} %`}</Badge> : <small className="muted">{t("ho_not_configured")}</small>) : "-"}</td>
                <td>
                  <div className="row-actions">
                    {a?.configured && a.mode === "pwm" && (
                      <input
                        type="number"
                        name={`percent-${id}`}
                        aria-label={t("ho_percent")}
                        min={1}
                        max={100}
                        value={percent[id] ?? "100"}
                        onChange={(e) => setPercent((p) => ({ ...p, [id]: e.target.value }))}
                      />
                    )}
                    {a?.configured && (
                      <StartButton label={t("ho_on")} disabled={onBlocked || pct === null} onConfirm={() => void send(() => sv.pnp.actuator(node.id, id, a.mode === "pwm" ? (pct ?? 0) : 100))} />
                    )}
                    <button type="button" name={`off-${id}`} onClick={() => void switchOff(() => sv.pnp.actuator(node.id, id, 0))}>
                      {t("ho_off")}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
          <tr>
            <td>{t("ho_dispenser")}</td>
            <td>
              {data ? (data.dispenser.configured ? <Badge tone={data.dispenser.busy ? "run" : "dim"}>{t(`ho_phase_${data.dispenser.phase}`)}</Badge> : <small className="muted">{t("ho_not_configured")}</small>) : "-"}
            </td>
            <td>
              <div className="row-actions">
                {data?.dispenser.configured && (
                  <>
                    <StartButton label={t("ho_pulse")} disabled={onBlocked} onConfirm={() => void send(() => sv.pnp.dispenser(node.id, "pulse"))} />
                    <StartButton label={t("ho_prime")} disabled={onBlocked} onConfirm={() => void send(() => sv.pnp.dispenser(node.id, "prime"))} />
                  </>
                )}
                <button type="button" name="dispenser-stop" onClick={() => void switchOff(() => sv.pnp.dispenser(node.id, "stop"))}>
                  {t("ho_stop")}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      {!off && (
        <>
          <p className="hint">{t("ho_check_help")}</p>
          <StartButton
            label={t("ho_check")}
            disabled={onBlocked || data === null}
            onConfirm={() =>
              void send(
                () => sv.pnp.selftest(node.id),
                (answer) => {
                  setCheck((answer as { selftest: HeadSelftest }).selftest);
                  onChecked();
                },
              )
            }
          />
        </>
      )}
      {check && (
        <div role="status">
          <p>
            <Badge tone={check.ok ? "ok" : "bad"}>{t(check.ok ? "ho_check_ok" : "ho_check_failed")}</Badge>
            {check.at_unix !== undefined && <small className="muted"> {t("ho_last", { when: whenText(check.at_unix) })}</small>}
          </p>
          <ul>
            {check.checks.map((c) => (
              <li key={c.n}>
                {t("ho_nozzle", { n: c.n, result: c.ok ? c.result : `${c.code} ${c.result}` })}
              </li>
            ))}
            {!check.lights_ok && <li>{t("ho_lights_failed")}</li>}
          </ul>
        </div>
      )}
    </Card>
  );
}
