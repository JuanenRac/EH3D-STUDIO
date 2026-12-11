// =============================================================================
// EH3D-STUDIO - src/components/PnpFeeders.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The feeders of the pick-and-place machines of the server: which part is in each slot and how many are left, and for an operator, declaring, refilling or emptying one (the
 * server refuses it while a job runs). Nothing is drawn without such a machine. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { clearFeeder, readFeeders, setFeeder } from "../services/machineops";
import type { Feeders } from "../services/machineops";
import { wholeWithin } from "../services/bambu";
import type { WorkMachineInfo } from "../services/types";
import { Badge, Card, DangerButton, Empty, Field } from "./ui";

export function PnpFeedersCard({ machines }: { machines: WorkMachineInfo[] }) {
  const { t } = useApp();
  const sv = useServices();
  const mine = machines.filter((m) => m.plugin === "pnp");
  if (mine.length === 0 || !sv.allowed("machines.view")) return null;
  return (
    <Card title={t("fd_title")}>
      {mine.map((m) => (
        <Machine key={m.id} id={m.id} name={m.name || m.id} />
      ))}
    </Card>
  );
}

function Machine({ id, name }: { id: string; name: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={name}>
      <h4>{name}</h4>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t(open ? "fd_hide" : "fd_show")}
      </button>
      {open && <List machine={id} />}
    </section>
  );
}

function List({ machine }: { machine: string }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const read = usePolled(() => readFeeders(sv.http, machine), 0, [machine]);
  // the answer of a change is the new list: it is shown at once
  const [changed, setChanged] = useState<Feeders | null>(null);
  const [slot, setSlot] = useState("");
  const [part, setPart] = useState("");
  const [count, setCount] = useState("");
  const [busy, setBusy] = useState(false);
  const data = changed ?? read.data;
  const canEdit = sv.allowed("jobs.prepare");

  const send = async (change: () => Promise<Feeders>) => {
    setBusy(true);
    try {
      setChanged(await change());
      say(t("fd_saved"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  if (data === null) {
    return read.error != null ? (
      <p className="error" role="alert">
        {err(read.error)}
      </p>
    ) : (
      <p className="muted">{t("svc_loading")}</p>
    );
  }
  const slotNumber = wholeWithin(slot, 1, data.slots);
  const parts = wholeWithin(count, 0, 999999);
  return (
    <div data-feeders={machine}>
      <button
        type="button"
        onClick={() => {
          setChanged(null);
          read.reload();
        }}
      >
        {t("act_refresh")}
      </button>
      {data.feeders.length === 0 ? (
        <Empty>{t("fd_none")}</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t("fd_slot")}</th>
              <th>{t("fd_part")}</th>
              <th>{t("fd_count")}</th>
              {canEdit && <th />}
            </tr>
          </thead>
          <tbody>
            {data.feeders.map((f) => (
              <tr key={f.slot}>
                <td>{f.slot}</td>
                <td>{f.part}</td>
                <td>
                  {f.count ?? "-"} {f.empty && <Badge tone="bad">{t("fd_empty")}</Badge>}
                </td>
                {canEdit && (
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setSlot(String(f.slot));
                          setPart(f.part);
                          setCount("");
                        }}
                      >
                        {t("fd_refill")}
                      </button>
                      <DangerButton label={t("fd_clear")} disabled={busy} onConfirm={() => void send(() => clearFeeder(sv.http, machine, f.slot))} />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canEdit && (
        <div className="form-grid">
          <Field label={t("fd_slot_of", { max: data.slots })}>
            <input inputMode="numeric" value={slot} aria-invalid={slot !== "" && slotNumber === null} onChange={(e) => setSlot(e.target.value)} />
          </Field>
          <Field label={t("fd_part")}>
            <input value={part} maxLength={64} onChange={(e) => setPart(e.target.value)} />
          </Field>
          <Field label={t("fd_count")}>
            <input inputMode="numeric" value={count} aria-invalid={count !== "" && parts === null} onChange={(e) => setCount(e.target.value)} />
          </Field>
          <button
            type="button"
            className="primary"
            disabled={busy || slotNumber === null || parts === null || part.trim() === ""}
            onClick={() => void send(() => setFeeder(sv.http, machine, slotNumber as number, part.trim(), parts as number))}
          >
            {t("fd_save")}
          </button>
        </div>
      )}
    </div>
  );
}
