// =============================================================================
// EH3D-STUDIO - src/components/PrinterMachines.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The 3D printers that are machines of the server: their heaters and layer, read while the person keeps them open; a target for a heater (asked twice, never above the limit
 * the server gives); and, for an administrator, the key that lets a program written for Moonraker or OctoPrint talk to one. Nothing is drawn without such a machine.
 * GPL-3.0-or-later. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { copyText } from "../clipboard";
import { heaterTarget, makeCompatKey, readCompatKey, readHeaters, readLayer, removeCompatKey, setHeater } from "../services/machineops";
import type { HeaterName, NewCompatKey, PrinterHeater } from "../services/machineops";
import { remainingParts, temperatureText } from "../services/printers";
import type { TextKey } from "../i18n";
import type { WorkMachineInfo } from "../services/types";
import { Card, DangerButton, Field } from "./ui";

const HEATER_TEXT: Record<HeaterName, TextKey> = { hotend: "pr_nozzle", bed: "pr_bed", chamber: "pr_chamber" };

export function PrinterMachinesCard({ machines }: { machines: WorkMachineInfo[] }) {
  const { t } = useApp();
  const sv = useServices();
  const mine = machines.filter((m) => m.plugin === "printer3d");
  if (mine.length === 0 || !sv.allowed("machines.view")) return null;
  return (
    <Card title={t("pm_title")}>
      {mine.map((m) => (
        <section key={m.id} aria-label={m.name}>
          <h4>{m.name || m.id}</h4>
          <Heaters machine={m.id} />
          {sv.allowed("machines.manage") && <CompatKey machine={m.id} />}
        </section>
      ))}
    </Card>
  );
}

function Heaters({ machine }: { machine: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t(open ? "pm_hide_heaters" : "pm_show_heaters")}
      </button>
      {open && <HeaterTable machine={machine} />}
    </div>
  );
}

function HeaterTable({ machine }: { machine: string }) {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const heaters = usePolled(() => readHeaters(sv.http, machine), refreshS, [machine]);
  const layer = usePolled(() => readLayer(sv.http, machine), refreshS, [machine]);
  const [name, setName] = useState<HeaterName>("hotend");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const list: PrinterHeater[] = heaters.data ?? [];
  const chosen = list.find((h) => h.name === name) ?? list[0];
  const target = chosen ? heaterTarget(typed, chosen.limit) : null;

  const send = async (heater: HeaterName, value: number) => {
    setBusy(true);
    try {
      await setHeater(sv.http, machine, heater, value);
      say(t("pm_target_set"), "ok");
      setTyped("");
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      heaters.reload();
    }
  };

  // a heater put to 0 leaves whatever else is on its way, and does not free the buttons that order holds. It is a stop: the server takes it also with the orders to
  // printers switched off and on a latched machine, so its button is never off
  const switchOff = async (heater: HeaterName) => {
    try {
      await setHeater(sv.http, machine, heater, 0);
      say(t("pm_target_set"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      heaters.reload();
    }
  };

  if (heaters.data === null) {
    return heaters.error != null ? (
      <p className="error" role="alert">
        {err(heaters.error)}
      </p>
    ) : (
      <p className="muted">{t("svc_loading")}</p>
    );
  }
  const l = layer.data;
  const left = l?.etaS == null ? null : remainingParts(l.etaS);
  return (
    <div>
      {heaters.error != null && (
        <p className="error" role="alert">
          {t("pr_old")} {err(heaters.error)}
        </p>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>{t("bb_heater")}</th>
            <th>{t("pr_temperatures")}</th>
            <th>{t("pm_power")}</th>
            <th>{t("pm_limit")}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((h) => (
            <tr key={h.name}>
              <td>{t(HEATER_TEXT[h.name])}</td>
              <td>{temperatureText(h)}</td>
              <td>{h.powerPct === null ? "-" : `${Math.round(h.powerPct)} %`}</td>
              <td>{h.limit === null ? "-" : `${h.limit} °C`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {l && (l.layer !== null || l.zMm !== null) && (
        <p className="hint">
          {l.layer !== null && l.layers !== null ? t("pr_layers", { layer: l.layer, layers: l.layers }) : ""}
          {l.zMm !== null ? ` · Z ${l.zMm} mm` : ""}
          {l.progress !== null ? ` · ${Math.floor(l.progress)} %` : ""}
          {left ? ` · ${left.h > 0 ? t("pr_left_hm", { h: left.h, m: left.m }) : t("pr_left_m", { m: left.m })} (${t("pr_estimated")})` : ""}
        </p>
      )}
      {sv.allowed("jobs.start") && chosen && (
        <div className="form-grid">
          <Field label={t("bb_heater")}>
            <select value={chosen.name} onChange={(e) => setName(e.target.value as HeaterName)}>
              {list.map((h) => (
                <option key={h.name} value={h.name}>
                  {t(HEATER_TEXT[h.name])}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("bb_target", { max: chosen.limit === null ? "-" : String(chosen.limit) })}>
            <input inputMode="decimal" value={typed} aria-invalid={typed !== "" && target === null} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <DangerButton deliberate label={t("pm_set_target")} disabled={target === null || (busy && target !== 0)} onConfirm={() => void (target === 0 ? switchOff(chosen.name) : send(chosen.name, target as number))} />
          <button type="button" onClick={() => void switchOff(chosen.name)}>
            {t("pm_heater_off")}
          </button>
        </div>
      )}
    </div>
  );
}

function CompatKey({ machine }: { machine: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t(open ? "ck_hide" : "ck_show")}
      </button>
      {open && <CompatKeyBody machine={machine} />}
    </div>
  );
}

function CompatKeyBody({ machine }: { machine: string }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const state = usePolled(() => readCompatKey(sv.http, machine), 0, [machine]);
  const [write, setWrite] = useState(false);
  const [made, setMade] = useState<NewCompatKey | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      state.reload();
    }
  };
  const make = () =>
    run(async () => {
      setMade(await makeCompatKey(sv.http, machine, write));
    });
  const remove = () =>
    run(async () => {
      await removeCompatKey(sv.http, machine);
      setMade(null);
      say(t("ck_removed"), "ok");
    });
  const copy = async (key: string) => {
    const copied = await copyText(key);
    say(t(copied ? "ck_copied" : "ck_copy_failed"), copied ? "ok" : "error");
  };

  return (
    <div data-compat={machine}>
      <p className="hint">{t("ck_help")}</p>
      {state.error != null && (
        <p className="error" role="alert">
          {err(state.error)}
        </p>
      )}
      {state.data && <p>{t(!state.data.set ? "ck_none" : state.data.write ? "ck_writes" : "ck_reads")}</p>}
      {made && (
        <div className="warn" role="status">
          <p>{t("ck_once", { header: made.header })}</p>
          <code>{made.key}</code>{" "}
          <button type="button" onClick={() => void copy(made.key)}>
            {t("ck_copy")}
          </button>{" "}
          <button type="button" onClick={() => setMade(null)}>
            {t("ck_done")}
          </button>
        </div>
      )}
      {state.data && (
        <div className="row-actions">
          <label className="check">
            <input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} />
            {t("ck_may_write")}
          </label>
          {state.data.set ? (
            <>
              <DangerButton deliberate label={t("ck_replace")} disabled={busy} onConfirm={() => void make()} />
              <DangerButton label={t("ck_remove")} disabled={busy} onConfirm={() => void remove()} />
            </>
          ) : (
            <DangerButton deliberate label={t("ck_make")} disabled={busy} onConfirm={() => void make()} />
          )}
        </div>
      )}
    </div>
  );
}
