// =============================================================================
// EH3D-STUDIO - src/components/SliceFarm.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The small slicer of the server (it only makes a G-code program) and the placing of copies of a print in the queues of the free 3D printers (a copy waits there: a person starts
 * it from the list of jobs, and the server starts nothing by itself here). Neither is drawn without a 3D printer of the server or for a role that may not prepare jobs, and the
 * placing is asked twice. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { boundedNumber, checkFarm, placeFarm, sliceFileOk, sliceMesh, toBase64 } from "../services/sharedwork";
import type { FarmResult, SliceOutcome } from "../services/sharedwork";
import type { WorkMachineInfo } from "../services/types";
import { Card, Field, StartButton } from "./ui";
import type { TextKey } from "../i18n";

const printersOf = (machines: WorkMachineInfo[]) => machines.filter((m) => m.plugin === "printer3d");

function timeText(seconds: number | null): string {
  if (seconds === null) return "-";
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function SliceCard({ machines }: { machines: WorkMachineInfo[] }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const printers = printersOf(machines);
  const [file, setFile] = useState<File | null>(null);
  const [artifact, setArtifact] = useState("");
  const [printer, setPrinter] = useState("");
  const [layer, setLayer] = useState("");
  const [infill, setInfill] = useState("");
  const [keep, setKeep] = useState(false);
  const [problem, setProblem] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SliceOutcome | null>(null);
  if (!sv.allowed("jobs.prepare")) return null;
  if (printers.length === 0) return null;

  const run = async () => {
    setResult(null);
    const machine = printer || printers[0].id;
    let layerMm: number | null = null;
    let infillPct: number | null = null;
    if (layer.trim() !== "") {
      layerMm = boundedNumber(layer, 0.05, 1);
      if (layerMm === null) return setProblem("sl_bad_layer");
    }
    if (infill.trim() !== "") {
      infillPct = boundedNumber(infill, 0, 100);
      if (infillPct === null) return setProblem("sl_bad_infill");
    }
    const id = artifact.trim();
    if (!file && id === "") return setProblem("sl_need_source");
    if (!file && !/^[A-Za-z0-9_.-]{1,80}$/.test(id)) return setProblem("sl_need_source");
    if (file) {
      const ok = sliceFileOk(file.name, file.size);
      if (ok === "kind") return setProblem("sl_bad_kind");
      if (ok === "size") return setProblem("sl_bad_size");
      if (ok === "empty") return setProblem("sl_bad_empty");
    }
    setProblem(null);
    setBusy(true);
    try {
      const base64 = file ? toBase64(new Uint8Array(await file.arrayBuffer())) : undefined;
      const r = await sliceMesh(sv.http, { machine, base64, artifact: file ? undefined : id, layerMm, infillPct, keep, artifactName: file ? `${file.name.replace(/\.[^.]*$/, "")}.gcode` : undefined });
      setResult(r);
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!result?.gcode) return;
    const url = URL.createObjectURL(new Blob([result.gcode], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${file ? file.name.replace(/\.[^.]*$/, "") : "program"}.gcode`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card title={t("sl_title")}>
      <p className="hint">{t("sl_note")}</p>
      <Field label={t("sl_file")}>
        <input type="file" accept=".stl,.3mf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </Field>
      <Field label={t("sl_artifact")}>
        <input type="text" value={artifact} maxLength={80} disabled={file !== null} onChange={(e) => setArtifact(e.target.value)} />
      </Field>
      <Field label={t("sl_printer")}>
        <select value={printer || printers[0].id} onChange={(e) => setPrinter(e.target.value)}>
          {printers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name || m.id}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("sl_layer")}>
        <input type="text" inputMode="decimal" value={layer} maxLength={6} onChange={(e) => setLayer(e.target.value)} />
      </Field>
      <Field label={t("sl_infill")}>
        <input type="text" inputMode="decimal" value={infill} maxLength={6} onChange={(e) => setInfill(e.target.value)} />
      </Field>
      <label className="check">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
        {t("sl_keep")}
      </label>
      {problem && (
        <p className="error" role="alert">
          {t(problem)}
        </p>
      )}
      <div className="row-actions">
        <button type="button" disabled={busy} onClick={() => void run()}>
          {busy ? t("sl_working") : t("sl_go")}
        </button>
      </div>
      {result && (
        <div data-slice-result>
          <p>{t("sl_result", { layers: result.layers ?? "-", time: timeText(result.estimateS), filament: result.filamentMm === null ? "-" : (result.filamentMm / 1000).toFixed(2) })}</p>
          {result.openLayers ? <p className="hint">{t("sl_open", { n: result.openLayers })}</p> : null}
          {result.artifactId && <p className="hint">{t("sl_kept", { id: result.artifactId })}</p>}
          {result.gcode !== null && (
            <button type="button" onClick={download}>
              {t("sl_download")}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

export function FarmCard({ machines, reload }: { machines: WorkMachineInfo[]; reload: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const printers = printersOf(machines);
  const [request, setRequest] = useState('{\n  "kind": "gcode",\n  "text": "G28"\n}');
  const [name, setName] = useState("");
  const [copies, setCopies] = useState("1");
  const [chosen, setChosen] = useState<string[]>([]);
  const [problem, setProblem] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FarmResult | null>(null);
  if (!sv.allowed("jobs.prepare")) return null;
  if (printers.length === 0) return null;

  const place = async () => {
    const checked = checkFarm({ request, copies, name, machines: chosen });
    if (!checked.ok) {
      setProblem(`fm_bad_${checked.reason === "machines" ? "request" : checked.reason}` as TextKey);
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      setResult(await placeFarm(sv.http, checked.body));
      reload();
    } catch (e) {
      setResult(null);
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={t("fm_title")}>
      <p className="hint">{t("fm_note")}</p>
      <Field label={t("fm_request")}>
        <textarea rows={5} value={request} onChange={(e) => setRequest(e.target.value)} spellCheck={false} />
      </Field>
      <Field label={t("fm_name")}>
        <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t("fm_copies")}>
        <input type="text" inputMode="numeric" value={copies} maxLength={2} onChange={(e) => setCopies(e.target.value)} />
      </Field>
      <fieldset>
        <legend>{t("fm_printers")}</legend>
        {printers.map((m) => (
          <label key={m.id} className="check">
            <input type="checkbox" checked={chosen.includes(m.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, m.id] : chosen.filter((x) => x !== m.id))} />
            {m.name || m.id}
          </label>
        ))}
      </fieldset>
      {problem && (
        <p className="error" role="alert">
          {t(problem)}
        </p>
      )}
      <div className="row-actions">
        <StartButton label={t("fm_go")} disabled={busy} onConfirm={() => void place()} />
      </div>
      {result && (
        <div data-farm-result>
          <p>{t("fm_placed", { n: result.placed.length })}</p>
          <ul>
            {result.placed.map((p) => (
              <li key={p.jobId}>
                {p.machine} · <code>{p.jobId}</code>
              </li>
            ))}
          </ul>
          {result.unplaced > 0 && <p className="hint">{t("fm_unplaced", { n: result.unplaced })}</p>}
          {result.tried.length > 0 && (
            <>
              <h4>{t("fm_tried")}</h4>
              <ul>
                {result.tried.map((x, i) => (
                  <li key={i}>
                    {x.machine} · {x.code} {x.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
