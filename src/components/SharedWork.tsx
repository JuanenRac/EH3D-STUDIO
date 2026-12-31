// =============================================================================
// EH3D-STUDIO - src/components/SharedWork.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The projects and artifacts of the server and who they are shared with, and the computing tasks. None of it moves a machine. What the role does not allow is not offered, a
 * switch the server has off is told with the sentence of its refusal, and every sharing is asked twice. GPL-3.0-or-later. */
import { useCallback, useEffect, useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { bytesText } from "../services/store";
import { whenText } from "../services/format";
import {
  TASK_ACTIVE,
  addShare,
  cancelTask,
  checkNewTask,
  idempotencyKey,
  listArtifacts,
  listShares,
  listSharedProjects,
  listTasks,
  makeSharedProject,
  makeTask,
  readTaskKinds,
  removeArtifact,
  removeShare,
  removeTask,
  shareTarget,
} from "../services/sharedwork";
import type { Share, ShareAccess, ShareWhat, TaskInfo, TaskState } from "../services/sharedwork";
import { Badge, Card, DangerButton, Empty, Field, Progress, StartButton } from "./ui";
import { ProjectRevisions } from "./Records";
import type { TextKey } from "../i18n";

const TASK_TEXT: Record<TaskState, TextKey> = { queued: "wk_st_queued", running: "job_running", done: "job_done", failed: "job_failed", cancelled: "job_cancelled" };
const TASK_TONE: Record<TaskState, "ok" | "run" | "wait" | "bad" | "dim"> = { queued: "wait", running: "run", done: "ok", failed: "bad", cancelled: "dim" };

/** Who a project or an artifact is shared with, and the form to add or take back a sharing. `known` is false when the server does not tell this person who. */
function Sharing({ what, id, shares, known, canEdit, changed }: { what: ShareWhat; id: string; shares: Share[]; known: boolean; canEdit: boolean; changed: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const [who, setWho] = useState("");
  const [access, setAccess] = useState<ShareAccess>("read");
  const [problem, setProblem] = useState(false);
  const [busy, setBusy] = useState(false);

  const add = async () => {
    const target = shareTarget(who);
    if (!target) {
      setProblem(true);
      return;
    }
    setProblem(false);
    setBusy(true);
    try {
      await addShare(sv.http, what, id, target, what === "artifacts" ? "read" : access);
      say(t("sw_shared_done"), "ok");
      setWho("");
      changed();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const take = async (w: string) => {
    setBusy(true);
    try {
      await removeShare(sv.http, what, id, w);
      say(t("sw_unshared_done"), "ok");
      changed();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack" data-sharing={id}>
      {!known ? (
        <p className="hint">{t("sw_shares_unknown")}</p>
      ) : shares.length === 0 ? (
        <p className="muted">{t("sw_no_shares")}</p>
      ) : (
        <ul>
          {shares.map((s) => (
            <li key={s.who}>
              <code>{s.who}</code> · {t(s.access === "write" ? "sw_write" : "sw_read")}{" "}
              {canEdit && <DangerButton label={t("sw_unshare")} disabled={busy} onConfirm={() => void take(s.who)} />}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="row-actions">
          <Field label={t("sw_share_with")} hint={t("sw_share_hint")}>
            <input type="text" value={who} maxLength={80} onChange={(e) => setWho(e.target.value)} />
          </Field>
          {what === "projects" && (
            <Field label={t("sw_access")}>
              <select value={access} onChange={(e) => setAccess(e.target.value === "write" ? "write" : "read")}>
                <option value="read">{t("sw_read")}</option>
                <option value="write">{t("sw_write")}</option>
              </select>
            </Field>
          )}
          <StartButton label={t("sw_share")} disabled={busy || who.trim() === ""} onConfirm={() => void add()} />
        </div>
      )}
      {problem && (
        <p className="error" role="alert">
          {t("sw_bad_target")}
        </p>
      )}
    </div>
  );
}

export function SharedProjectsCard() {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const canRead = sv.allowed("projects.read");
  const canWrite = sv.allowed("projects.write");
  const read = usePolled(() => (canRead ? listSharedProjects(sv.http) : Promise.resolve(null)), refreshS, [canRead]);
  const [name, setName] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [history, setHistory] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!canRead) return null;
  const make = async () => {
    setBusy(true);
    try {
      await makeSharedProject(sv.http, name.trim());
      setName("");
      read.reload();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const list = read.data;
  return (
    <Card title={t("sw_projects")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      {read.error != null && (
        <p className="error" role="alert">
          {err(read.error)}
        </p>
      )}
      {list === null ? (
        read.error == null && <p className="muted">{t("svc_loading")}</p>
      ) : list.length === 0 ? (
        <Empty>{t("sw_pr_empty")}</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t("jobs_name")}</th>
              <th>{t("pj_owner")}</th>
              <th>{t("sw_revision")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.name || p.id}</strong> {p.deleted && <Badge tone="dim">{t("pj_hidden")}</Badge>}
                  {open === p.id && <Sharing what="projects" id={p.id} shares={p.shares ?? []} known={p.shares !== null} canEdit={canWrite && p.shares !== null} changed={read.reload} />}
                  {history === p.id && <ProjectRevisions project={p.id} owner={p.owner} changed={read.reload} />}
                </td>
                <td>{p.owner}</td>
                <td>{p.head ?? "-"}</td>
                <td>
                  <button type="button" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                    {t("sw_shares_open")}
                  </button>{" "}
                  <button type="button" aria-expanded={history === p.id} onClick={() => setHistory(history === p.id ? null : p.id)}>
                    {t("rv_open")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canWrite && (
        <div className="row-actions">
          <Field label={t("sw_pr_name")}>
            <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button type="button" disabled={busy || name.trim() === ""} onClick={() => void make()}>
            {t("act_create")}
          </button>
        </div>
      )}
    </Card>
  );
}

export function ArtifactsCard() {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const canRead = sv.allowed("artifacts.read");
  const canWrite = sv.allowed("artifacts.write");
  const [format, setFormat] = useState("");
  const read = usePolled(() => (canRead ? listArtifacts(sv.http, { format: format.trim() }) : Promise.resolve(null)), refreshS, [canRead, format.trim()]);
  const [open, setOpen] = useState<string | null>(null);
  const [shares, setShares] = useState<{ id: string; list: Share[] | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const loadShares = useCallback(
    (id: string) => {
      listShares(sv.http, "artifacts", id).then(
        (list) => setShares({ id, list }),
        // the server tells the list only to the owner and the administrators
        () => setShares({ id, list: null }),
      );
    },
    [sv],
  );
  useEffect(() => {
    if (open) loadShares(open);
    else setShares(null);
  }, [open, loadShares]);
  if (!canRead) return null;
  const drop = async (id: string) => {
    setBusy(true);
    try {
      await removeArtifact(sv.http, id);
      setOpen(null);
      read.reload();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const list = read.data;
  return (
    <Card title={t("sw_artifacts")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      <div className="filters">
        <label>
          {t("sw_art_format")}
          <input type="search" value={format} maxLength={80} onChange={(e) => setFormat(e.target.value)} />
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
        <Empty>{t("sw_art_empty")}</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t("jobs_name")}</th>
              <th>{t("sw_art_format")}</th>
              <th>{t("sw_art_size")}</th>
              <th>{t("pj_owner")}</th>
              <th>{t("sw_art_kept")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id}>
                <td>
                  <strong>{a.name || a.id}</strong>
                  <br />
                  <small className="muted">
                    <code>{a.id}</code>
                  </small>
                  {open === a.id && shares?.id === a.id && <Sharing what="artifacts" id={a.id} shares={shares.list ?? []} known={shares.list !== null} canEdit={canWrite && shares.list !== null} changed={() => loadShares(a.id)} />}
                </td>
                <td>{a.format}</td>
                <td>{a.size === null ? "-" : bytesText(a.size)}</td>
                <td>{a.owner}</td>
                <td>{a.retention || "-"}</td>
                <td>
                  <div className="row-actions">
                    <button type="button" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>
                      {t("sw_shares_open")}
                    </button>
                    {sv.allowed("artifacts.delete") && <DangerButton label={t("act_delete")} disabled={busy} onConfirm={() => void drop(a.id)} />}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

export function TasksCard() {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const canRead = sv.allowed("tasks.read");
  const canRun = sv.allowed("tasks.run");
  const read = usePolled(() => (canRead ? listTasks(sv.http) : Promise.resolve(null)), refreshS, [canRead]);
  const kinds = usePolled(() => (canRead ? readTaskKinds(sv.http) : Promise.resolve(null)), 0, [canRead]);
  const [kind, setKind] = useState("");
  const [name, setName] = useState("");
  const [params, setParams] = useState("");
  const [project, setProject] = useState("");
  const [problem, setProblem] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(() => idempotencyKey());
  if (!canRead) return null;
  const engines = (kinds.data ?? []).filter((k) => k.available);
  const make = async () => {
    const checked = checkNewTask({ kind: kind || engines[0]?.kind || "", name, params, project });
    if (!checked.ok) {
      setProblem(`sw_task_bad_${checked.reason}` as TextKey);
      return;
    }
    if (!engines.some((k) => k.kind === checked.body.kind)) {
      setProblem("sw_task_bad_kind");
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      await makeTask(sv.http, checked.body, attempt);
      say(t("sw_task_made"), "ok");
      setAttempt(idempotencyKey());
      read.reload();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const act = async (task: TaskInfo, what: "cancel" | "remove") => {
    // cancelling is never held back by another order, and does not free the buttons that order holds
    const holds = what !== "cancel";
    if (holds) setBusy(true);
    try {
      if (what === "cancel") await cancelTask(sv.http, task.id);
      else await removeTask(sv.http, task.id);
      read.reload();
    } catch (e) {
      say(err(e), "error");
    } finally {
      if (holds) setBusy(false);
    }
  };
  // the server says in a refusal that the tasks are off: the card says it once and offers nothing
  const failure = read.error ?? kinds.error;
  const list = read.data;
  return (
    <Card title={t("sw_tasks")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("sw_task_note")}</p>
      {failure != null && (
        <p className="error" role="alert">
          {err(failure)}
        </p>
      )}
      {kinds.data && <p className="hint">{t("sw_task_engines", { list: kinds.data.map((k) => `${k.kind}${k.available ? "" : " (-)"}`).join(", ") || "-" })}</p>}
      {list === null ? (
        failure == null && <p className="muted">{t("svc_loading")}</p>
      ) : list.length === 0 ? (
        <Empty>{t("sw_task_none")}</Empty>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>{t("jobs_name")}</th>
              <th>{t("sw_task_kind")}</th>
              <th>{t("jobs_state")}</th>
              <th>{t("jobs_progress")}</th>
              <th>{t("pj_owner")}</th>
              <th>{t("job_created")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((k) => {
              const active = TASK_ACTIVE.includes(k.state);
              const pct = k.progressTotal && k.progressDone !== null ? Math.round((100 * k.progressDone) / k.progressTotal) : k.state === "done" ? 100 : 0;
              return (
                <tr key={k.id}>
                  <td>
                    <strong>{k.name || k.id}</strong>
                    {k.message && <small className="muted"> · {k.message}</small>}
                  </td>
                  <td>{k.kind}</td>
                  <td>
                    <Badge tone={TASK_TONE[k.state]}>{t(TASK_TEXT[k.state])}</Badge>
                  </td>
                  <td className="cell-bar">
                    <Progress percent={pct} tone={k.state === "failed" ? "bad" : k.state === "done" ? "ok" : "run"} />
                  </td>
                  <td>{k.owner}</td>
                  <td>{k.created === null ? "-" : whenText(k.created)}</td>
                  <td>
                    {canRun && (active ? <DangerButton label={t("sw_task_cancel")} onConfirm={() => void act(k, "cancel")} /> : <DangerButton label={t("act_delete")} disabled={busy} onConfirm={() => void act(k, "remove")} />)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {canRun && engines.length > 0 && (
        <div className="stack">
          <h4>{t("sw_task_new")}</h4>
          <Field label={t("sw_task_kind")}>
            <select value={kind || engines[0].kind} onChange={(e) => setKind(e.target.value)}>
              {engines.map((k) => (
                <option key={k.kind} value={k.kind}>
                  {k.kind}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("sw_task_name")}>
            <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t("sw_task_params")}>
            <textarea rows={3} value={params} onChange={(e) => setParams(e.target.value)} spellCheck={false} />
          </Field>
          <Field label={t("sw_task_project")}>
            <input type="text" value={project} maxLength={80} onChange={(e) => setProject(e.target.value)} />
          </Field>
          {problem && (
            <p className="error" role="alert">
              {t(problem)}
            </p>
          )}
          <div className="row-actions">
            <button type="button" disabled={busy} onClick={() => void make()}>
              {t("sw_task_create")}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
