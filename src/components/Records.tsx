// =============================================================================
// EH3D-STUDIO - src/components/Records.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The records the server keeps: the processes of pick-and-place boards, the results of laser material tests, the revisions of a project (withdrawn and restored by its owner
 * or an administrator) and the files of a Bambu Lab printer (listed and downloaded, never written). Nothing here moves a machine. A card of records is left out on a server
 * that does not have them. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { atLeast } from "../model";
import { saveBytes, whenText } from "../services/format";
import { bytesText, downloadName } from "../services/store";
import {
  EMPTY_TEST,
  TEST_KINDS,
  addMaterialTest,
  fetchPrinterFile,
  readMaterialTests,
  readPrinterFiles,
  readProcesses,
  readRevisions,
  removeMaterialTest,
  removeProcess,
  routeMissing,
  setWithdrawn,
  testBody,
} from "../services/records";
import type { PhaseState, PrinterFiles, TestForm, TestKind } from "../services/records";
import type { TextKey } from "../i18n";
import { Badge, Card, DangerButton, Empty, Field } from "./ui";

const PHASE_TEXT: Record<PhaseState, TextKey> = { pending: "pp_pending", going: "pp_going", done: "pp_done" };
const PHASE_TONE: Record<PhaseState, "wait" | "run" | "ok"> = { pending: "wait", going: "run", done: "ok" };
const KIND_TEXT: Record<TestKind, TextKey> = { power_speed: "mt_kind_power_speed", interval: "mt_kind_interval", kerf: "mt_kind_kerf", cut: "mt_kind_cut" };

export function PnpProcessesCard() {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const canRead = sv.allowed("machines.view");
  const read = usePolled(() => (canRead ? readProcesses(sv.http) : Promise.resolve(null)), refreshS, [canRead]);
  const [busy, setBusy] = useState(false);
  if (!canRead || routeMissing(read.error)) return null;
  const drop = async (id: string) => {
    setBusy(true);
    try {
      await removeProcess(sv.http, id);
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      read.reload();
    }
  };
  const list = read.data;
  return (
    <Card title={t("pp_title")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("pp_note")}</p>
      {read.error != null && (
        <p className="error" role="alert">
          {err(read.error)}
        </p>
      )}
      {list === null ? (
        read.error == null && <p className="muted">{t("svc_loading")}</p>
      ) : list.length === 0 ? (
        <Empty>{t("pp_empty")}</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t("jobs_name")}</th>
              <th>{t("pp_job")}</th>
              <th>{t("pp_phases")}</th>
              <th>{t("sw_revision")}</th>
              <th>{t("jobs_by")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} data-process={p.id}>
                <td>
                  <strong>{p.name || p.id}</strong>
                </td>
                <td>{p.job || "-"}</td>
                <td>
                  <ol>
                    {p.phases.map((f, i) => (
                      <li key={i}>
                        {f.name} {f.state && <Badge tone={PHASE_TONE[f.state]}>{t(PHASE_TEXT[f.state])}</Badge>} <code>{f.tasks.join(", ")}</code>
                      </li>
                    ))}
                  </ol>
                </td>
                <td>{p.revision ?? "-"}</td>
                <td>
                  {p.by} {p.updated === null ? "" : whenText(p.updated)}
                </td>
                <td>{sv.allowed("jobs.prepare") && <DangerButton label={t("act_delete")} disabled={busy} onConfirm={() => void drop(p.id)} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

export function MaterialTestsCard() {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const canRead = sv.allowed("machines.view");
  const canWrite = sv.allowed("jobs.prepare");
  const [material, setMaterial] = useState("");
  const read = usePolled(() => (canRead ? readMaterialTests(sv.http, material) : Promise.resolve(null)), refreshS, [canRead, material.trim()]);
  const [form, setForm] = useState<TestForm>(EMPTY_TEST);
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!canRead || routeMissing(read.error)) return null;

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      read.reload();
    }
  };
  const add = () => {
    const body = testBody(form);
    setBad(body === null);
    if (body === null) return;
    void run(async () => {
      await addMaterialTest(sv.http, body);
      setForm(EMPTY_TEST);
      say(t("mt_added"), "ok");
    });
  };
  const input = (key: Exclude<keyof TestForm, "kind">, label: TextKey) => (
    <Field label={t(label)}>
      <input name={key} value={form[key]} maxLength={key === "note" ? 500 : 80} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </Field>
  );
  const shown = (v: number | null) => (v === null ? "-" : v);
  const list = read.data;
  return (
    <Card title={t("mt_title")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("mt_note")}</p>
      <div className="filters">
        <label>
          {t("mt_filter")}
          <input type="search" value={material} maxLength={80} onChange={(e) => setMaterial(e.target.value)} />
        </label>
      </div>
      {read.error != null && (
        <p className="error" role="alert">
          {err(read.error)}
        </p>
      )}
      {list === null ? (
        read.error == null && <p className="muted">{t("svc_loading")}</p>
      ) : list.length === 0 ? (
        <Empty>{t("mt_empty")}</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t("mt_material")}</th>
              <th>{t("mt_thickness")}</th>
              <th>{t("mt_kind")}</th>
              <th>{t("mt_power")}</th>
              <th>{t("mt_speed")}</th>
              <th>{t("mt_passes")}</th>
              <th>{t("mt_interval")}</th>
              <th>{t("mt_kerf")}</th>
              <th>{t("mt_machine")}</th>
              <th>{t("mt_comment")}</th>
              <th>{t("jobs_by")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id} data-test={m.id}>
                <td>{m.material}</td>
                <td>{shown(m.thicknessMm)}</td>
                <td>{m.kind ? t(KIND_TEXT[m.kind]) : "-"}</td>
                <td>{shown(m.powerPct)}</td>
                <td>{shown(m.speedMmMin)}</td>
                <td>{shown(m.passes)}</td>
                <td>{shown(m.intervalMm)}</td>
                <td>{shown(m.kerfMm)}</td>
                <td>{m.machine || "-"}</td>
                <td>{m.note}</td>
                <td>
                  {m.by} {m.created === null ? "" : whenText(m.created)}
                </td>
                <td>{canWrite && <DangerButton label={t("act_delete")} disabled={busy} onConfirm={() => void run(() => removeMaterialTest(sv.http, m.id))} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canWrite && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div className="form-grid">
            {input("material", "mt_material")}
            <Field label={t("mt_kind")}>
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: TEST_KINDS.find((k) => k === e.target.value) ?? "power_speed" })}>
                {TEST_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(KIND_TEXT[k])}
                  </option>
                ))}
              </select>
            </Field>
            {input("thickness", "mt_thickness")}
            {input("power", "mt_power")}
            {input("speed", "mt_speed")}
            {input("passes", "mt_passes")}
            {input("interval", "mt_interval")}
            {input("kerf", "mt_kerf")}
            {input("machine", "mt_machine")}
            {input("note", "mt_comment")}
          </div>
          {bad && (
            <p className="error" role="alert">
              {t("mt_bad")}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" disabled={busy}>
              {t("mt_add")}
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

/** The revisions of one project. Withdrawn ones are left out until the person asks for them. */
export function ProjectRevisions({ project, owner, changed }: { project: string; owner: string; changed: () => void }) {
  const { t, err, say, session, refreshS } = useApp();
  const sv = useServices();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const read = usePolled(() => readRevisions(sv.http, project, all), refreshS, [project, all]);
  const manages = sv.allowed("projects.write") && (atLeast(session.role, "admin") || session.name === owner);
  const mark = async (number: number, withdraw: boolean) => {
    setBusy(true);
    try {
      await setWithdrawn(sv.http, project, number, withdraw);
      say(t(withdraw ? "rv_done_withdraw" : "rv_done_restore"), "ok");
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
      read.reload();
      changed();
    }
  };
  const data = read.data;
  return (
    <div className="stack" data-revisions={project}>
      <p className="hint">{t("rv_note")}</p>
      {read.error != null && (
        <p className="error" role="alert">
          {err(read.error)}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
        {t("rv_show_withdrawn")}
        {data && data.withdrawnCount > 0 ? ` (${data.withdrawnCount})` : ""}
      </label>
      {data === null ? (
        read.error == null && <p className="muted">{t("svc_loading")}</p>
      ) : data.revisions.length === 0 ? (
        <p className="muted">{t("rv_none")}</p>
      ) : (
        <ul>
          {data.revisions.map((r) => (
            <li key={r.number} data-revision={r.number}>
              <strong>{r.number}</strong> · <code>{r.artifact}</code> · {r.by} {r.at === null ? "" : whenText(r.at)}{" "}
              {r.withdrawn && <Badge tone="bad">{t("rv_withdrawn_by", { who: r.withdrawn.by, when: r.withdrawn.at === null ? "-" : whenText(r.withdrawn.at) })}</Badge>}{" "}
              {manages && <DangerButton label={t(r.withdrawn ? "rv_restore" : "rv_withdraw")} disabled={busy} onConfirm={() => void mark(r.number, !r.withdrawn)} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The files of the printer of a machine whose source is the network: asked for when the person asks, listed and downloaded. */
export function PrinterFilesPanel({ machine }: { machine: string }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const [listing, setListing] = useState<PrinterFiles | null>(null);
  const [busy, setBusy] = useState(false);
  if (!sv.allowed("machines.view") || !atLeast(sv.who.role, "operator")) return null;
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const list = () =>
    run(async () => {
      setListing(null);
      setListing(await readPrinterFiles(sv.http, machine));
    });
  // the name comes from the printer: it is only a name for the file the browser saves, cleaned of everything else
  const download = (name: string) => run(async () => saveBytes(await fetchPrinterFile(sv.http, machine, name, listing?.maxBytes ?? null), downloadName(name)));
  return (
    <div className="stack" data-printer-files={machine}>
      <button type="button" disabled={busy} onClick={() => void list()}>
        {t("bf_list")}
      </button>
      {listing && (
        <>
          {listing.files.length === 0 ? (
            <p className="muted">{t("bf_empty")}</p>
          ) : (
            <ul>
              {listing.files.map((f) => (
                <li key={f.name}>
                  <code>{f.name}</code> · {f.bytes === null ? "-" : bytesText(f.bytes)}{" "}
                  <button type="button" disabled={busy} onClick={() => void download(f.name)}>
                    {t("act_download")}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {listing.skipped > 0 && <p className="hint">{t("bf_skipped", { n: listing.skipped })}</p>}
          {listing.maxBytes !== null && <p className="hint">{t("bf_max", { size: bytesText(listing.maxBytes) })}</p>}
        </>
      )}
    </div>
  );
}
