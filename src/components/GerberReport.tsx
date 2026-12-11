// =============================================================================
// EH3D-STUDIO - src/components/GerberReport.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The layers a Gerber job read and the findings of its check, read only, with filters and pages. Nothing here sends anything to a machine. GPL-3.0-or-later. */
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../api";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { GERBER_PAGE, readGerberFindings, readGerberLayers } from "../services/sharedwork";
import type { FindingSeverity, GerberFindings, GerberLayers } from "../services/sharedwork";
import { Badge } from "./ui";

const mm = (v: number | null) => (v === null ? "-" : v.toFixed(2));
const count = (v: number | null) => (v === null ? "-" : String(v));

export function GerberReport({ job }: { job: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <div data-gerber={job}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t(open ? "gb_hide" : "gb_show")}
      </button>
      {open && <Report job={job} />}
    </div>
  );
}

function Report({ job }: { job: string }) {
  const { t, err } = useApp();
  const sv = useServices();
  const [layers, setLayers] = useState<GerberLayers | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [onlyLayers, setOnlyLayers] = useState(false);
  const [severity, setSeverity] = useState<FindingSeverity | "">("");
  const [layer, setLayer] = useState("");
  const [rule, setRule] = useState("");
  const [page, setPage] = useState<GerberFindings | null>(null);
  const [shown, setShown] = useState<GerberFindings["findings"]>([]);
  const [busy, setBusy] = useState(false);

  const findings = useCallback(
    async (offset: number, filter: { severity: FindingSeverity | ""; layer: string; rule: string }) => {
      setBusy(true);
      try {
        const p = await readGerberFindings(sv.http, job, { ...filter, limit: GERBER_PAGE, offset });
        setPage(p);
        setShown((old) => (offset === 0 ? p.findings : [...old, ...p.findings]));
        setProblem(null);
        setOnlyLayers(false);
      } catch (e) {
        // a job that only loaded the files has no findings: that is said in words, not as a failure
        if (e instanceof ApiError && e.code === "not_in_state") setOnlyLayers(true);
        else setProblem(e);
        setPage(null);
        setShown([]);
      } finally {
        setBusy(false);
      }
    },
    [sv, job],
  );

  useEffect(() => {
    let alive = true;
    readGerberLayers(sv.http, job).then(
      (l) => {
        if (!alive) return;
        setLayers(l);
        if (l.kind !== "load") void findings(0, { severity: "", layer: "", rule: "" });
        else setOnlyLayers(true);
      },
      (e) => alive && setProblem(e),
    );
    return () => {
      alive = false;
    };
  }, [sv, job, findings]);

  const apply = (next: Partial<{ severity: FindingSeverity | ""; layer: string; rule: string }>) => {
    const f = { severity, layer, rule, ...next };
    if (next.severity !== undefined) setSeverity(next.severity);
    if (next.layer !== undefined) setLayer(next.layer);
    if (next.rule !== undefined) setRule(next.rule);
    void findings(0, f);
  };

  if (problem != null) {
    return (
      <p className="error" role="alert">
        {err(problem)}
      </p>
    );
  }
  if (!layers) return <p className="muted">{t("svc_loading")}</p>;
  return (
    <div className="stack">
      <h4>{t("gb_layers")}</h4>
      {layers.board && layers.board.widthMm !== null && layers.board.heightMm !== null && <p>{t("gb_board", { w: mm(layers.board.widthMm), h: mm(layers.board.heightMm) })}</p>}
      <table className="table">
        <thead>
          <tr>
            <th>{t("gb_layer")}</th>
            <th>{t("gb_function")}</th>
            <th>{t("gb_units")}</th>
            <th>{t("gb_size")}</th>
            <th>{t("gb_tracks")}</th>
            <th>{t("gb_pads")}</th>
            <th>{t("gb_regions")}</th>
            <th>{t("gb_holes")}</th>
          </tr>
        </thead>
        <tbody>
          {layers.layers.map((l) => (
            <tr key={l.name}>
              <td>{l.name}</td>
              <td>{l.func}</td>
              <td>{l.units}</td>
              <td>{l.widthMm === null || l.heightMm === null ? "-" : `${mm(l.widthMm)} × ${mm(l.heightMm)}`}</td>
              <td>{count(l.tracks)}</td>
              <td>{count(l.flashes)}</td>
              <td>{count(l.regions)}</td>
              <td>{count(l.holes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {onlyLayers && <p className="hint">{t("gb_only_layers")}</p>}
      {!onlyLayers && (
        <>
          <h4>{t("gb_findings")}</h4>
          {page?.verdict && <Badge tone={page.verdict === "pass" ? "ok" : "bad"}>{t(page.verdict === "pass" ? "gb_verdict_pass" : "gb_verdict_fail")}</Badge>}
          <div className="filters">
            <label>
              {t("gb_sev")}
              <select value={severity} onChange={(e) => apply({ severity: e.target.value as FindingSeverity | "" })}>
                <option value="">{t("jobs_all")}</option>
                <option value="error">{t("gb_sev_error")}</option>
                <option value="warning">{t("gb_sev_warning")}</option>
              </select>
            </label>
            <label>
              {t("gb_layer")}
              <select value={layer} onChange={(e) => apply({ layer: e.target.value })}>
                <option value="">{t("jobs_all")}</option>
                {layers.layers.map((l) => (
                  <option key={l.name} value={l.name}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("gb_rule")}
              <input type="text" value={rule} maxLength={60} onChange={(e) => setRule(e.target.value)} onBlur={() => apply({ rule })} />
            </label>
          </div>
          {page && <p className="hint">{t("gb_matched", { n: page.matched })}</p>}
          {page?.truncated && page.total !== null && <p className="hint">{t("gb_cut", { n: page.total })}</p>}
          {page && shown.length === 0 ? (
            <p className="muted">{t("gb_none")}</p>
          ) : (
            shown.length > 0 && (
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("gb_sev")}</th>
                    <th>{t("gb_rule")}</th>
                    <th>{t("gb_layer")}</th>
                    <th>{t("gb_at")}</th>
                    <th>{t("gb_value")}</th>
                    <th>{t("gb_limit")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((f, i) => (
                    <tr key={i}>
                      <td>{f.severity === "" ? "-" : <Badge tone={f.severity === "error" ? "bad" : "wait"}>{t(f.severity === "error" ? "gb_sev_error" : "gb_sev_warning")}</Badge>}</td>
                      <td>{f.rule}</td>
                      <td>{f.layer}</td>
                      <td>
                        {mm(f.x)}, {mm(f.y)}
                      </td>
                      <td>{f.value === null ? "-" : f.value}</td>
                      <td>{f.limit === null ? "-" : f.limit}</td>
                      <td>{f.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}
          {page?.more && (
            <button type="button" disabled={busy} onClick={() => void findings(shown.length, { severity, layer, rule })}>
              {t("gb_more")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
