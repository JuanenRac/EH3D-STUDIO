// =============================================================================
// EH3D-STUDIO - src/components/BambuOrders.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The orders of the Bambu Lab machines of the server. A control is drawn only for a group the machine names as open and for what the role allows; heating, pause and stop are
 * asked twice. Nothing is drawn when there is no such machine. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { Card, DangerButton, Field } from "./ui";
import { BambuStatePanel } from "./BambuState";
import { PrinterFilesPanel } from "./Records";
import { bambuFan, bambuForgetCertificate, bambuLight, bambuOrders, bambuPrint, bambuTemperature, certificateRemembered, wholeWithin } from "../services/bambu";
import type { Heater } from "../services/bambu";
import type { WorkMachineInfo } from "../services/types";

export function BambuOrdersCard({ machines, reload }: { machines: WorkMachineInfo[]; reload: () => void }) {
  const { t } = useApp();
  const mine = machines.filter((m) => m.plugin === "bambu");
  if (mine.length === 0) return null;
  return (
    <Card title={t("bb_title")}>
      <p className="muted">{t("bb_help")}</p>
      {mine.map((m) => (
        <BambuMachine key={m.id} machine={m} reload={reload} />
      ))}
    </Card>
  );
}

function BambuMachine({ machine, reload }: { machine: WorkMachineInfo; reload: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const state = bambuOrders(machine);
  const [busy, setBusy] = useState(false);
  const [fan, setFan] = useState("");
  const [heater, setHeater] = useState<Heater>("nozzle");
  const [target, setTarget] = useState("");
  const [seconds, setSeconds] = useState("");
  const canStart = sv.allowed("jobs.start");
  const canCancel = sv.allowed("jobs.cancel");
  const shown = state.groups.filter((g) => (g === "print_control" ? canCancel : canStart));

  const send = async (order: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await order();
      say(t("bb_sent"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      reload();
    }
  };

  // a stop, and a heater put to 0, leave whatever else is on its way, and do not free the buttons that order holds
  const sendNow = async (order: () => Promise<unknown>) => {
    try {
      await order();
      say(t("bb_sent"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      reload();
    }
  };

  const forget = async () => {
    setBusy(true);
    try {
      const answer = await bambuForgetCertificate(sv.http, machine.id);
      say(t(answer?.forgotten === false ? "bb_cert_none" : "bb_cert_forgotten"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      reload();
    }
  };

  const max = heater === "nozzle" ? state.nozzleMaxC : state.bedMaxC;
  const targetC = wholeWithin(target, 0, max);
  const time = wholeWithin(seconds, 1, state.heatMaxS);
  const percent = wholeWithin(fan, 0, 100);

  return (
    <section aria-label={machine.name}>
      <h4>{machine.name}</h4>
      <BambuStatePanel machine={machine.id} />
      {machine.detail?.source === "network" && <PrinterFilesPanel machine={machine.id} />}
      {state.groups.length === 0 ? (
        <p className="hint">{t("bb_off")}</p>
      ) : shown.length === 0 ? (
        <p className="hint">{t("bb_role")}</p>
      ) : null}
      {shown.includes("light_fan") && (
        <div className="row">
          <button type="button" disabled={busy} onClick={() => void send(() => bambuLight(sv.http, machine.id, true))}>
            {t("bb_light_on")}
          </button>
          <button type="button" disabled={busy} onClick={() => void send(() => bambuLight(sv.http, machine.id, false))}>
            {t("bb_light_off")}
          </button>
          <Field label={t("bb_fan")}>
            <input inputMode="numeric" value={fan} onChange={(e) => setFan(e.target.value)} />
          </Field>
          <button type="button" disabled={busy || percent === null} onClick={() => void send(() => bambuFan(sv.http, machine.id, percent as number))}>
            {t("bb_fan_set")}
          </button>
        </div>
      )}
      {shown.includes("temperature") && (
        <div className="row">
          <Field label={t("bb_heater")}>
            <select value={heater} onChange={(e) => setHeater(e.target.value as Heater)}>
              <option value="nozzle">{t("pr_nozzle")}</option>
              <option value="bed">{t("pr_bed")}</option>
            </select>
          </Field>
          <Field label={t("bb_target", { max: String(max) })}>
            <input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label={t("bb_seconds", { max: String(state.heatMaxS) })}>
            <input inputMode="numeric" value={seconds} onChange={(e) => setSeconds(e.target.value)} />
          </Field>
          <DangerButton
            label={t("bb_heat")}
            deliberate
            disabled={targetC === null || (targetC !== 0 && (busy || time === null))}
            onConfirm={() => void (targetC === 0 ? sendNow : send)(() => bambuTemperature(sv.http, machine.id, heater, targetC as number, time ?? 0))}
          />
        </div>
      )}
      {shown.includes("print_control") && (
        <div className="row">
          <DangerButton label={t("bb_pause")} disabled={busy} onConfirm={() => void send(() => bambuPrint(sv.http, machine.id, "pause"))} />
          <DangerButton label={t("bb_stop")} onConfirm={() => void sendNow(() => bambuPrint(sv.http, machine.id, "stop"))} />
        </div>
      )}
      {certificateRemembered(machine) && (
        <div className="row" data-certificate={machine.id}>
          <span className="hint">{t(sv.allowed("machines.manage") ? "bb_cert_kept" : "bb_cert_admin")}</span>
          {sv.allowed("machines.manage") && <DangerButton label={t("bb_cert_forget")} deliberate disabled={busy} onConfirm={() => void forget()} />}
        </div>
      )}
    </section>
  );
}
