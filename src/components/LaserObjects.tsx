// =============================================================================
// EH3D-STUDIO - src/components/LaserObjects.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The panel of the settings of single objects of a laser job: the objects of a vector job (identity, name, layer, strokes, length), the five changes a person may make to each one (power, speed,
 * passes, mode, layer), what the rules would refuse before anything is sent, and the check of the server. The server only checks for now: nothing is applied to a job or sent to a machine, and
 * the panel says so. GPL-3.0-or-later. */
import { useMemo, useState } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import {
  BLANK_EDIT,
  EXAMPLE_DRAWING,
  LaserObjectsClient,
  MODES,
  allowedExcess,
  checkBody,
  codeKey,
  hardenedMax,
  parseDrawing,
  previewRules,
  refusalOf,
} from "../services/laserobjects";
import type { Checked, Drawing, Edit, ObjectList } from "../services/laserobjects";
import type { WorkMachineInfo } from "../services/types";
import { Badge, Card, Field } from "./ui";

interface Loaded {
  machine: string;
  drawing: Drawing;
  list: ObjectList;
}

export function LaserObjects({ machines }: { machines: WorkMachineInfo[] }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const client = useMemo(() => new LaserObjectsClient(sv.http), [sv.http]);
  const [machine, setMachine] = useState("");
  const [text, setText] = useState(() => JSON.stringify(EXAMPLE_DRAWING, null, 2));
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [excess, setExcess] = useState("reject");
  const [maxText, setMaxText] = useState("");
  const [checked, setChecked] = useState<Checked | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = machines.find((m) => m.id === machine)?.id ?? machines[0]?.id ?? "";

  const why = (code: string): string => {
    const key = codeKey(code);
    return key ? t(key) : code;
  };

  const onExcess = loaded ? allowedExcess(loaded.list.limits, excess) : "reject";
  const preview = useMemo(
    () => (loaded ? previewRules(loaded.list, edits, onExcess, hardenedMax(loaded.list.limits.max_overrides, maxText)) : null),
    [loaded, edits, onExcess, maxText],
  );

  const load = async () => {
    setChecked(null);
    setProblem("");
    const parsed = parseDrawing(text);
    if (!parsed.ok) {
      setLoaded(null);
      setProblem(t(parsed.reason === "syntax" ? "lo_bad_json" : "lo_bad_shape"));
      return;
    }
    setBusy(true);
    try {
      const list = await client.list(chosen, parsed.value);
      setLoaded({ machine: chosen, drawing: parsed.value, list });
      setEdits({});
      setExcess("reject");
      setMaxText("");
      if (list.objects.length === 0) setProblem(t("lo_no_objects"));
    } catch (e) {
      setLoaded(null);
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const edit = (id: string, key: keyof Edit, value: string) => {
    setChecked(null);
    setEdits((prev) => ({ ...prev, [id]: { ...(prev[id] ?? BLANK_EDIT), [key]: value } }));
  };

  const send = async () => {
    if (!loaded || !preview || preview.first !== null || preview.overrides.length === 0) return;
    setBusy(true);
    setProblem("");
    try {
      setChecked(await client.check(loaded.machine, checkBody(loaded.drawing, loaded.list, preview, onExcess, maxText)));
    } catch (e) {
      setChecked(null);
      const refusal = refusalOf(e);
      setProblem(refusal ? t("lo_preview_bad", { why: why(refusal.code), id: refusal.object }) : err(e));
    } finally {
      setBusy(false);
    }
  };

  const list = loaded?.list ?? null;
  return (
    <Card title={t("lo_title")} wide>
      <p className="hint">{t("lo_intro")}</p>
      <Field label={t("jobs_machine")}>
        <select value={chosen} onChange={(e) => setMachine(e.target.value)}>
          {machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name || m.id}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("lo_drawing")} hint={t("lo_drawing_hint")}>
        <textarea rows={10} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="form-actions">
        <button type="button" onClick={() => setText(JSON.stringify(EXAMPLE_DRAWING, null, 2))}>
          {t("lo_example")}
        </button>
        <button type="button" className="primary" disabled={busy || chosen === ""} onClick={() => void load()}>
          {t("lo_load")}
        </button>
      </div>
      {problem !== "" && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {loaded && list && preview && (
        <section aria-label="objects">
          <p className="hint">
            {t("lo_limits", { power: list.limits.max_power_pct, speed: list.limits.max_speed, passes: list.limits.max_passes, count: list.limits.max_overrides })}
          </p>
          <p className="hint">{t("lo_layers", { list: list.layers.map((l) => `${l.layer} (${l.power_pct} %, ${l.speed} mm/min)`).join(", ") || "-" })}</p>
          <table className="table">
            <thead>
              <tr>
                <th>{t("lo_col_id")}</th>
                <th>{t("lo_col_name")}</th>
                <th>{t("lo_col_layer")}</th>
                <th>{t("lo_col_strokes")}</th>
                <th>{t("lo_col_length")}</th>
                <th>{t("lo_col_power")}</th>
                <th>{t("lo_col_speed")}</th>
                <th>{t("lo_col_passes")}</th>
                <th>{t("lo_col_mode")}</th>
                <th>{t("lo_col_move")}</th>
              </tr>
            </thead>
            <tbody>
              {list.objects.map((o) => {
                const e = edits[o.id] ?? BLANK_EDIT;
                const refused = preview.first?.object === o.id;
                return (
                  <tr key={o.id} data-object={o.id} className={refused ? "error" : undefined}>
                    <td>
                      <code>{o.id}</code>
                    </td>
                    <td>{o.name}</td>
                    <td>{o.layer}</td>
                    <td>{o.strokes}</td>
                    <td>{o.length_mm}</td>
                    <td>
                      <input aria-label={`${t("lo_col_power")} ${o.id}`} data-field="power" inputMode="decimal" size={6} value={e.power} onChange={(ev) => edit(o.id, "power", ev.target.value)} />
                    </td>
                    <td>
                      <input aria-label={`${t("lo_col_speed")} ${o.id}`} data-field="speed" inputMode="decimal" size={7} value={e.speed} onChange={(ev) => edit(o.id, "speed", ev.target.value)} />
                    </td>
                    <td>
                      <input aria-label={`${t("lo_col_passes")} ${o.id}`} data-field="passes" inputMode="numeric" size={4} value={e.passes} onChange={(ev) => edit(o.id, "passes", ev.target.value)} />
                    </td>
                    <td>
                      <select aria-label={`${t("lo_col_mode")} ${o.id}`} data-field="mode" value={e.mode} onChange={(ev) => edit(o.id, "mode", ev.target.value)}>
                        <option value="">{t("lo_same")}</option>
                        {MODES.map((m) => (
                          <option key={m} value={m}>
                            {t(`lo_mode_${m}` as const)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select aria-label={`${t("lo_col_move")} ${o.id}`} data-field="layer" value={e.layer} onChange={(ev) => edit(o.id, "layer", ev.target.value)}>
                        <option value="">{t("lo_same")}</option>
                        {list.layers.map((l) => (
                          <option key={l.layer} value={l.layer}>
                            {l.layer}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.limits.on_excess.includes("clamp") && (
            <Field label={t("lo_on_excess")}>
              <select value={excess} onChange={(e) => setExcess(e.target.value)}>
                <option value="reject">{t("lo_reject")}</option>
                <option value="clamp">{t("lo_clamp")}</option>
              </select>
            </Field>
          )}
          <Field label={t("lo_max")} hint={t("lo_max_hint")}>
            <input inputMode="numeric" size={6} placeholder={String(list.limits.max_overrides)} value={maxText} onChange={(e) => setMaxText(e.target.value)} />
          </Field>
          {preview.first ? (
            <p className="error" role="status">
              {t("lo_preview_bad", { why: why(preview.first.code), id: preview.first.object })}
            </p>
          ) : preview.overrides.length === 0 ? (
            <p className="hint" role="status">
              {t("lo_preview_none")}
            </p>
          ) : (
            <p role="status">
              <Badge tone="ok">{t("lo_preview_ok")}</Badge>
            </p>
          )}
          {preview.notes.length > 0 && (
            <div>
              <strong>{t("lo_notes")}</strong>
              <ul>
                {preview.notes.map((n, i) => (
                  <li key={i}>
                    <code>{n.object}</code> {why(n.code)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="form-actions">
            <button type="button" className="primary" disabled={busy || preview.first !== null || preview.overrides.length === 0} onClick={() => void send()}>
              {t("lo_check")}
            </button>
          </div>
        </section>
      )}
      {checked && (
        <div role="status" aria-label="checked">
          <p>
            <Badge tone="ok">{t("lo_accepted", { n: checked.count })}</Badge>
          </p>
          {checked.notes.length > 0 && (
            <div>
              <strong>{t("lo_notes")}</strong>
              <ul>
                {checked.notes.map((n, i) => (
                  <li key={i}>
                    <code>{n.object}</code> {why(n.code)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {checked.digestMatches === false && <p className="error">{t("lo_stale")}</p>}
          {(!checked.applied || !checked.forwarded) && <p className="hint">{t("lo_not_applied")}</p>}
        </div>
      )}
    </Card>
  );
}
