// =============================================================================
// EH3D-STUDIO - src/components/CncPosition.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* Where the CNC machines of the server are, read only and only while the person keeps it open. The jog is in HandMove.tsx. Nothing is drawn without such a machine. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { readPosition } from "../services/machineops";
import type { Xyz } from "../services/machineops";
import type { WorkMachineInfo } from "../services/types";
import { Badge, Card } from "./ui";

export function CncPositionCard({ machines }: { machines: WorkMachineInfo[] }) {
  const { t } = useApp();
  const sv = useServices();
  const mine = machines.filter((m) => m.plugin === "cnc");
  if (mine.length === 0 || !sv.allowed("machines.view")) return null;
  return (
    <Card title={t("cp_title")}>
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
        {t(open ? "cp_hide" : "cp_show")}
      </button>
      {open && <Position machine={id} />}
    </section>
  );
}

const mm = (v: number | null) => (v === null ? "-" : v.toFixed(3));

function Position({ machine }: { machine: string }) {
  const { t, err, refreshS } = useApp();
  const sv = useServices();
  const read = usePolled(() => readPosition(sv.http, machine), refreshS, [machine]);
  const p = read.data;
  const row = (label: string, at: Xyz) => (
    <tr>
      <th scope="row">{label}</th>
      <td>{mm(at.x)}</td>
      <td>{mm(at.y)}</td>
      <td>{mm(at.z)}</td>
    </tr>
  );
  return (
    <div data-position={machine}>
      {read.error != null && (
        <p className="error" role="alert">
          {p ? `${t("pr_old")} ` : ""}
          {err(read.error)}
        </p>
      )}
      {p === null ? (
        read.error == null && <p className="muted">{t("svc_loading")}</p>
      ) : (
        <>
          <p>
            <Badge tone={p.latched || p.state === "Alarm" ? "bad" : p.state === "Run" ? "run" : "ok"}>{p.state || "-"}</Badge>
            {p.latched && <Badge tone="bad">{t("il_latched")}</Badge>}
          </p>
          <table className="table">
            <thead>
              <tr>
                <th>mm</th>
                <th>X</th>
                <th>Y</th>
                <th>Z</th>
              </tr>
            </thead>
            <tbody>
              {row(t("cp_machine"), p.machine)}
              {row(t("cp_work"), p.work)}
            </tbody>
          </table>
          <p className="hint">
            {t("cp_spindle", { rpm: p.spindleRpm ?? "-" })} · {t("cp_overrides", { feed: p.feedPct ?? "-", rapid: p.rapidPct ?? "-", spindle: p.spindlePct ?? "-" })}
          </p>
        </>
      )}
    </div>
  );
}
