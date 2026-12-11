// =============================================================================
// EH3D-STUDIO - src/components/BambuState.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What a Bambu Lab printer says, read through the server when the person asks for it: it is asked again only after the time the server names, and no longer once the person
 * stops, leaves the page or the server refuses. What the printer did not say is a dash. Nothing here sends an order. GPL-3.0-or-later. */
import { Fragment, useEffect, useState } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { parseBambuReading, readBambuState } from "../services/bambustate";
import type { BambuHealth, BambuLinkError, BambuReading, BambuSeverity } from "../services/bambustate";
import { remainingParts, stateKey, stateTone, temperatureText } from "../services/printers";
import type { TextKey } from "../i18n";
import { Badge, Progress } from "./ui";

const HEALTH_TEXT: Record<BambuHealth, TextKey> = { ok: "bbs_health_ok", ended: "bbs_health_ended", no_report: "bbs_health_none", source_error: "bbs_health_error" };
const LINK_TEXT: Record<BambuLinkError, TextKey> = { lost: "bbs_link_lost", untrusted: "bbs_link_untrusted", refused: "bbs_link_refused", certificate_changed: "err_bambu_certificate_changed", other: "bbs_link_other" };
const SEVERITY_TEXT: Record<BambuSeverity, TextKey> = { error: "bbs_sev_error", warning: "bbs_sev_warning", info: "bbs_sev_info" };
const HEATER_TEXT = { nozzle: "pr_nozzle", bed: "pr_bed", chamber: "pr_chamber" } as const;

export function BambuStatePanel({ machine }: { machine: string }) {
  const { t, err } = useApp();
  const sv = useServices();
  const [following, setFollowing] = useState(false);
  const [reading, setReading] = useState<BambuReading | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!following) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      try {
        const parsed = parseBambuReading(await readBambuState(sv.http, machine));
        if (!alive) return;
        if (parsed === null) {
          setProblem(t("err_bad_response"));
          setFollowing(false);
          return;
        }
        setReading(parsed);
        setProblem(null);
        timer = setTimeout(() => void ask(), parsed.waitS * 1000);
      } catch (e) {
        // a refusal (a switch off, another certificate) is not asked again by itself
        if (!alive) return;
        setProblem(err(e));
        setReading(null);
        setFollowing(false);
      }
    };
    void ask();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
    // the sentences are read when the answer comes; a change of language does not ask the printer again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [following, machine, sv.http]);

  if (!sv.allowed("machines.view")) return null;
  return (
    <div className="bambu-state" data-bambu-state={machine}>
      <button
        type="button"
        onClick={() => {
          setProblem(null);
          setFollowing((f) => !f);
        }}
      >
        {t(following ? "bbs_stop" : "bbs_read")}
      </button>
      {problem !== null && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {following && reading === null && <p className="muted">{t("svc_loading")}</p>}
      {reading && <Reading r={reading} old={!following} />}
    </div>
  );
}

function Reading({ r, old }: { r: BambuReading; old: boolean }) {
  const { t } = useApp();
  const left = r.job?.remainingS == null ? null : remainingParts(r.job.remainingS);
  const pct = (v: number | null) => (v === null ? "-" : `${v} %`);
  return (
    <div>
      <p>
        <Badge tone={stateTone(r.state)}>{t(stateKey(r.state))}</Badge> <Badge tone={r.health === "ok" ? "ok" : r.health === "source_error" ? "bad" : "wait"}>{t(HEALTH_TEXT[r.health])}</Badge>{" "}
        {r.evidence === "simulator" && <Badge tone="wait">{t("sim_only")}</Badge>} {r.evidence !== "simulator" && <Badge tone="dim">{t("pr_unvalidated")}</Badge>}
      </p>
      {r.ageS !== null && <p className="hint">{t("pr_age", { s: r.ageS })}</p>}
      {old && <p className="hint">{t("bbs_stopped")}</p>}
      {r.linkError && (
        <p className="error" role="alert">
          {t(LINK_TEXT[r.linkError])}
        </p>
      )}
      {r.alerts.length > 0 && (
        <ul className="printer-warnings" aria-label={t("pr_warnings")}>
          {r.alerts.map((a) => (
            <li key={a.code} className={a.severity === "error" ? "error" : "hint"}>
              {t(SEVERITY_TEXT[a.severity])} <code>{a.code}</code>
            </li>
          ))}
        </ul>
      )}
      <dl className="facts">
        {r.temperatures.map((x) => (
          <Fragment key={x.name}>
            <dt>{t(HEATER_TEXT[x.name])}</dt>
            <dd>{temperatureText(x)}</dd>
          </Fragment>
        ))}
        <dt>{t("bbs_fans")}</dt>
        <dd>{`${t("bbs_fan_part")} ${pct(r.fans.part)} · ${t("bbs_fan_aux")} ${pct(r.fans.aux)} · ${t("pr_chamber")} ${pct(r.fans.chamber)}`}</dd>
        <dt>{t("bbs_nozzle_size")}</dt>
        <dd>{r.nozzleMm === null ? "-" : `${r.nozzleMm} mm`}</dd>
        <dt>Wi-Fi</dt>
        <dd>{r.wifiDbm === null ? "-" : `${r.wifiDbm} dBm`}</dd>
        {r.lights.map((l) => (
          <Fragment key={l.node}>
            <dt>
              {t("bbs_light")} <small className="muted">{l.node}</small>
            </dt>
            <dd>{l.mode}</dd>
          </Fragment>
        ))}
      </dl>
      {r.job && (
        <div>
          {r.job.name && <div>{r.job.name}</div>}
          {r.job.progress !== null && (
            <>
              <Progress percent={r.job.progress} tone={r.state === "paused" ? "wait" : r.state === "finished" ? "ok" : "run"} />
              <small>{Math.floor(r.job.progress)} %</small>
            </>
          )}
          {left && <small className="muted machine-facts">{left.h > 0 ? t("pr_left_hm", { h: left.h, m: left.m }) : t("pr_left_m", { m: left.m })}</small>}
          {r.job.layers !== null && <small className="muted machine-facts">{t("pr_layers", { layer: r.job.layer ?? "-", layers: r.job.layers })}</small>}
        </div>
      )}
      {r.trays.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>{t("bbs_tray")}</th>
              <th>{t("bbs_material")}</th>
              <th>{t("bbs_left")}</th>
            </tr>
          </thead>
          <tbody>
            {r.trays.map((s) => (
              <tr key={`${s.unit}-${s.slot}`}>
                <td>
                  AMS {s.unit + 1} · {s.slot + 1} {s.active && <Badge tone="run">{t("bbs_in_use")}</Badge>}
                </td>
                <td>{[s.material, s.brand].filter(Boolean).join(" · ") || "-"}</td>
                <td>{pct(s.remainPct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
