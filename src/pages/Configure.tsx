// =============================================================================
// EH3D-STUDIO - src/pages/Configure.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The group Configure: the machines of the server (each with how to reach it, its stations and its configuration files), the people and the tokens of the programs,
 * and the settings of the server itself, drawn from its contract. */
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useApp, usePolled } from "../context";
import { Badge, Card, DangerButton, Empty, Field, ReadError } from "../components/ui";
import { ReleaseUpload } from "../components/ReleaseUpload";
import { RestartWaitingBox } from "../components/RestartWaitingBox";
import { SystemCards } from "../components/SystemCards";
import { cfgKeys, tokenDays, tokenState, connectionBody, dollarSwitchShown, dollarLocked, connectionKey, DEFAULT_BAUD, emptyMachine, machineProblems, parseReleaseNotes, reloadAfterUpdate, splitStep, studioReplaced, toInput, updatable, lastKnown, nodePanelUrl, reloginReady, updatePhase, updatesBusy, UPDATE_LOST_AFTER_MS, validName, validPassword } from "../model";
import type { MachineProblem, UpdatePhase } from "../model";
import { copyId, isWebLink, machineExport, machineImport, unknownMachineMembers } from "../jobtools";
import { copyText } from "../clipboard";
import { provisioningScopes, roleScopes, scopesForRole } from "../services/scopes";
import { ApiError } from "../api";
import type { AccountProof, ConnectionKind, Machine, MachineInput, Role, TokenInfo, UserInfo } from "../types";
import { useProofGate, widensAccount } from "../components/ProofGate";
import { CONNECTION_KINDS, ROLES } from "../types";
import { errorText } from "../i18n";
import type { TextKey } from "../i18n";

/** The settings of the server, drawn from its contract; in a chunk of its own because the copy of the contract is large. */
const ServerSettings = lazy(() => import("../components/ServerSettings"));

const MODELS = ["ccd-mtc", "ccd-atc", "ccd2-mtc", "ccd2-atc", "ccd-premium-mtc", "ccd-premium-atc"];

/** The link to the web panel of a node, in a new tab that gets nothing of this page; nothing when the address is not one. Studio only links: it sends the node nothing. */
function NodePanelLink({ address }: { address: string | undefined }) {
  const { t } = useApp();
  const url = nodePanelUrl(address);
  if (url === null) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
      {t("mach_panel_link")}
    </a>
  );
}

/** The members of a machine that have a name on the form; another one is told by its own name. */
const MACHINE_LABELS: Partial<Record<string, TextKey>> = { name: "mach_name", model: "mach_model", station: "mach_station", connection: "mach_connection", cfg: "mach_cfg", keepouts: "mach_keepouts", keepout_margin_mm: "mach_keepout_margin" };

/** The members that are not the same in what was read when the form was opened and in what the server has now. */
function changedMembers(base: string | undefined, now: Machine): string[] {
  const before = JSON.parse(base ?? "{}") as Record<string, unknown>;
  const after = now as unknown as Record<string, unknown>;
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}

export function MachinesPage() {
  const { api, session, t, err, say } = useApp();
  const { data, error, reload } = usePolled(() => api.machines(), 0);
  // `base` is the machine as it was read when its form was opened: what is saved goes over that, not over what another person saved since
  // `theirs` is what the server has when somebody else saved it meanwhile: what was typed stays until the person chooses
  const [form, setForm] = useState<{ isNew: boolean; m: MachineInput; base?: string; theirs?: Machine } | null>(null);
  const [saving, setSaving] = useState(false);

  const problems: MachineProblem[] = form ? machineProblems(form.m) : [];
  const set = (patch: Partial<MachineInput>) => setForm((f) => (f ? { ...f, m: { ...f.m, ...patch } } : f));
  const setConn = (patch: Partial<MachineInput["connection"]>) => setForm((f) => (f ? { ...f, m: { ...f.m, connection: { ...f.m.connection, ...patch } } } : f));

  /** `over` is the version the person chose to write over, after being told that it changed. */
  const save = async (over?: Machine) => {
    if (!form || problems.length) return;
    const base = over ? JSON.stringify(over) : form.base;
    setSaving(true);
    try {
      const body: MachineInput = { ...form.m, connection: connectionBody(form.m.connection) };
      // the switch of the `$` lines is the administrator's own; a connection that takes no G-code never turns it on
      body.allow_dollar = dollarSwitchShown(body.connection.kind, session.role) && form.m.allow_dollar === true;
      if (form.m.keepouts) body.keepouts = form.m.keepouts.map((line) => line.trim()).filter((line) => line !== "");
      if (form.isNew) await api.addMachine(body);
      else {
        const id = form.m.id;
        const refuse = (theirs: Machine) => {
          setForm((f) => (f ? { ...f, base, theirs } : f));
          say(t("mach_changed"), "error");
          reload();
        };
        const now = await api.readMachine(id);
        // a server of before takes no tag, so what it has is also compared with what was read
        if (JSON.stringify(now.machine) !== base) {
          refuse(now.machine);
          return;
        }
        try {
          await api.updateMachine(id, body, now.tag);
        } catch (e) {
          if (!(e instanceof ApiError) || (e.status !== 412 && e.status !== 428)) throw e;
          if (e.status === 412) refuse((await api.readMachine(id)).machine);
          else say(t("mach_no_tag"), "error");
          return;
        }
      }
      say(t("mach_saved"), "ok");
      setForm(null);
      reload();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setSaving(false);
    }
  };
  const remove = async (id: string) => {
    try {
      await api.deleteMachine(id);
      say(t("mach_deleted"), "ok");
      reload();
    } catch (e) {
      say(err(e), "error");
    }
  };
  const exportAll = () => {
    const url = URL.createObjectURL(new Blob([machineExport(data ?? [])], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "eh3d-machines.json";
    a.click();
    URL.revokeObjectURL(url);
    // the tokens of the nodes and the permission of the `$` lines stay on this server
    if ((data ?? []).some((m) => m.allow_dollar === true || m.connection.token_set)) say(t("mach_export_left"), "ok");
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const read = await file.text();
    const list = machineImport(read);
    if (!list) {
      say(t("mach_import_bad"), "error");
      return;
    }
    const have = new Set((data ?? []).map((m) => m.id));
    let made = 0;
    let skipped = 0;
    for (const m of list) {
      if (have.has(m.id) || machineProblems(m).length > 0) {
        skipped += 1;
        continue;
      }
      try {
        await api.addMachine(m);
        made += 1;
      } catch (e) {
        say(err(e), "error");
        skipped += 1;
      }
    }
    const left = unknownMachineMembers(read);
    const said = t("mach_imported", { n: made, skipped });
    say(left.length > 0 ? `${said} ${t("mach_import_left", { names: left.join(", ") })}` : said, skipped > 0 && made === 0 ? "error" : "ok");
    reload();
  };
  const problemText = (p: MachineProblem) => t(`mach_problem_${p}` as TextKey);
  // a server of before gives no boxes and would ignore them, so its machines have no fields for them
  const zones = !data?.length || data.some((m) => m.keepouts !== undefined);

  return (
    <div className="stack">
      <Card title={t("nav_machines")} wide actions={
        <>
          <label className="button">
            {t("mach_import")}
            <input type="file" accept=".json,application/json" hidden onChange={(e) => void importFile(e.target.files?.[0])} />
          </label>
          <button disabled={!data || data.length === 0} onClick={exportAll}>
            {t("mach_export")}
          </button>
          <button className="primary" onClick={() => setForm({ isNew: true, m: emptyMachine() })}>
            {t("mach_new")}
          </button>
        </>
      }>
        {error != null && <p className="error">{err(error)}</p>}
        {data && data.length === 0 && <Empty>{t("mach_empty")}</Empty>}
        {data && data.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>{t("mach_name")}</th>
                <th>{t("mach_station")}</th>
                <th>{t("mach_connection")}</th>
                <th>{t("mach_cfg")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    <small>
                      {m.id} · {m.model}
                    </small>
                  </td>
                  <td>{m.station || "-"}</td>
                  <td>
                    <Badge tone={m.connection.kind === "demo" ? "dim" : "run"}>{t(connectionKey(m.connection.kind))}</Badge>
                    {m.connection.kind === "node" && <small>{m.connection.address}</small>}
                    {m.connection.kind === "node" && nodePanelUrl(m.connection.address) !== null && (
                      <small>
                        <NodePanelLink address={m.connection.address} />
                      </small>
                    )}
                    {m.allow_dollar === true && <small className="warn">{t("mach_dollar_on")}</small>}
                    {m.connection.kind === "grbl" && (
                      <small>
                        {m.connection.port ?? m.connection.address} · {m.connection.baud ?? DEFAULT_BAUD}
                      </small>
                    )}
                  </td>
                  <td>{cfgKeys(m.cfg).length}</td>
                  <td className="row-actions">
                    <button onClick={() => setForm({ isNew: false, m: toInput(m), base: JSON.stringify(m) })}>{t("act_edit")}</button>
                    <button onClick={() => setForm({ isNew: true, m: { ...toInput(m), allow_dollar: false, id: copyId(m.id, (data ?? []).map((x) => x.id)), name: `${m.name} (${t("mach_copy")})` } })}>{t("act_copy")}</button>
                    <DangerButton label={t("act_delete")} onConfirm={() => void remove(m.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {form && (
        <Card title={form.isNew ? t("mach_new") : t("mach_edit", { name: form.m.name })} wide>
          <div className="form-grid">
            <Field label={t("mach_id")} hint={t("mach_id_hint")}>
              <input value={form.m.id} disabled={!form.isNew} onChange={(e) => set({ id: e.target.value })} aria-invalid={problems.includes("id")} />
            </Field>
            <Field label={t("mach_name")}>
              <input value={form.m.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={problems.includes("name")} />
            </Field>
            <Field label={t("mach_model")} hint={t("mach_model_hint")}>
              <input list="models" value={form.m.model} onChange={(e) => set({ model: e.target.value })} />
              <datalist id="models">
                {MODELS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </Field>
            <Field label={t("mach_station")} hint={t("mach_station_hint")}>
              <input value={form.m.station} onChange={(e) => set({ station: e.target.value })} aria-invalid={problems.includes("station")} />
            </Field>
            <Field label={t("mach_connection")}>
              <select value={form.m.connection.kind} onChange={(e) => setConn({ kind: e.target.value as ConnectionKind })}>
                {CONNECTION_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(connectionKey(k))}
                  </option>
                ))}
              </select>
            </Field>
            {form.m.connection.kind === "grbl" && (
              <>
                <Field label={t("mach_port")} hint={t("mach_port_hint")}>
                  <input value={form.m.connection.port ?? ""} placeholder="/dev/ttyUSB0" onChange={(e) => setConn({ port: e.target.value })} aria-invalid={problems.includes("port")} />
                </Field>
                <Field label={t("mach_baud")} hint={t("mach_baud_hint")}>
                  <input type="number" min={1200} max={2000000} step={1} value={form.m.connection.baud ?? DEFAULT_BAUD} onChange={(e) => setConn({ baud: Number(e.target.value) })} aria-invalid={problems.includes("baud")} />
                </Field>
                <p className="hint grid-note">{t("mach_grbl_note")}</p>
              </>
            )}
            {form.m.connection.kind === "node" && (
              <>
                <Field label={t("mach_address")} hint="192.168.0.50:5800">
                  <input value={form.m.connection.address ?? ""} onChange={(e) => setConn({ address: e.target.value })} aria-invalid={problems.includes("address")} />
                </Field>
                <Field label={t("mach_token")} hint={t("mach_token_hint")}>
                  <input type="password" autoComplete="off" value={form.m.connection.token ?? ""} onChange={(e) => setConn({ token: e.target.value })} />
                </Field>
                {nodePanelUrl(form.m.connection.address) !== null && (
                  <p className="hint grid-note">
                    <NodePanelLink address={form.m.connection.address} /> {t("mach_panel_hint")}
                  </p>
                )}
              </>
            )}
            {form.m.connection.kind !== "node" && (
              <Field label={t("mach_tool_head")} hint={t("mach_tool_head_hint")}>
                <select value={form.m.tool_head ?? ""} onChange={(e) => set({ tool_head: e.target.value })}>
                  <option value="">{t("mach_tool_head_unsaid")}</option>
                  <option value="spindle">{t("mach_tool_head_spindle")}</option>
                  <option value="laser">{t("mach_tool_head_laser")}</option>
                </select>
              </Field>
            )}
          </div>
          {dollarSwitchShown(form.m.connection.kind, session.role) && (
            <label className="check-row">
              {dollarLocked(form.isNew ? undefined : data?.find((x) => x.id === form.m.id)?.allow_dollar) ? (
                <input type="checkbox" checked={false} disabled readOnly />
              ) : (
                <input type="checkbox" checked={form.m.allow_dollar === true} onChange={(e) => set({ allow_dollar: e.target.checked })} />
              )}
              <span>
                <strong>{t("mach_allow_dollar")}</strong>
                <small className="hint">{t("mach_allow_dollar_hint")}</small>
                {dollarLocked(form.isNew ? undefined : data?.find((x) => x.id === form.m.id)?.allow_dollar) && <small className="hint">{t("limit_locked")}</small>}
              </span>
            </label>
          )}
          <div className="form-grid wide-fields">
            <Field label={t("mach_dcf")}>
              <textarea rows={6} value={form.m.dcf} onChange={(e) => set({ dcf: e.target.value })} />
            </Field>
            <Field label={t("mach_rcf")}>
              <textarea rows={6} value={form.m.rcf} onChange={(e) => set({ rcf: e.target.value })} />
            </Field>
            <Field label={t("mach_cfg")} hint={t("mach_cfg_hint")}>
              <textarea rows={6} value={form.m.cfg} onChange={(e) => set({ cfg: e.target.value })} spellCheck={false} />
            </Field>
          </div>
          {zones && (
            <div className="form-grid wide-fields">
              <Field label={t("mach_keepouts")} hint={t("mach_keepouts_hint")}>
                <textarea rows={4} spellCheck={false} data-field="keepouts" value={(form.m.keepouts ?? []).join("\n")} onChange={(e) => set({ keepouts: e.target.value.split("\n") })} />
              </Field>
              <Field label={t("mach_keepout_margin")} hint={t("mach_keepout_margin_hint")}>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  data-field="keepout-margin"
                  value={form.m.keepout_margin_mm ?? ""}
                  onChange={(e) => set({ keepout_margin_mm: e.target.value === "" ? 1 : Number(e.target.value) })}
                />
              </Field>
            </div>
          )}
          {problems.length > 0 && <p className="error">{problems.map(problemText).join(" · ")}</p>}
          {form.theirs && (
            <div className="warn-box" role="alert" data-conflict="machine">
              <p className="error">{t("mach_changed")}</p>
              <p>{t("mach_changed_what", { names: changedMembers(form.base, form.theirs).map((k) => (MACHINE_LABELS[k] ? t(MACHINE_LABELS[k]) : k)).join(", ") })}</p>
              <div className="form-actions">
                <button className="danger" disabled={saving || problems.length > 0} onClick={() => void save(form.theirs)}>
                  {t("mach_keep_mine")}
                </button>
                <button disabled={saving} onClick={() => setForm({ isNew: false, m: toInput(form.theirs!), base: JSON.stringify(form.theirs) })}>
                  {t("mach_take_theirs")}
                </button>
              </div>
            </div>
          )}
          <div className="form-actions">
            <button className="primary" disabled={saving || problems.length > 0 || form.theirs !== undefined} onClick={() => void save()}>
              {t("act_save")}
            </button>
            <button onClick={() => setForm(null)}>{t("act_cancel")}</button>
          </div>
        </Card>
      )}
    </div>
  );
}

export function AccessPage() {
  const { api, session, t, err, say } = useApp();
  const users = usePolled(() => api.users(), 0);
  const tokens = usePolled(() => api.tokens(), 0);
  const [nu, setNu] = useState({ name: "", role: "operator" as Role, password: "" });
  const [nt, setNt] = useState({ name: "", role: "operator" as Role, days: "" });
  const [limit, setLimit] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [shown, setShown] = useState<{ name: string; token: string } | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  // the token that waits for the confirmation of a new secret, and whether one is being asked for now
  const [asked, setAsked] = useState<TokenInfo | null>(null);
  const [rotating, setRotating] = useState(false);
  // what makes or widens a way into an account asks for the person of the login again
  const gate = useProofGate();
  const tokenGate = useProofGate();

  // a refusal for the scopes of a limited session says what the request needs, and then what the server said
  const refused = (denied: TextKey) => (e: unknown) => {
    if (e instanceof ApiError && e.code === "forbidden_scope") say(e.detail ? `${t(denied)} (${e.detail})` : t(denied), "error");
    else say(err(e), "error");
  };
  const guard = async (what: () => Promise<unknown>, done: () => void, denied: TextKey = "acc_scope_users_denied") => {
    try {
      await what();
      done();
    } catch (e) {
      refused(denied)(e);
    }
  };
  const proved = (what: string, send: (proof?: AccountProof) => Promise<unknown>, done: () => void, denied: TextKey = "acc_scope_users_denied") =>
    (denied === "acc_scope_users_denied" ? gate : tokenGate).ask({ what, warning: t("acc_proof_warn"), send, done, failed: refused(denied) });
  // lowering a role or disabling a person only takes away: it asks nothing
  const changeUser = (u: UserInfo, change: { role?: Role; disabled?: boolean }, what: string) => {
    if (widensAccount(u, change)) proved(`${what}: ${u.name}`, (proof) => api.updateUser(u.name, change, proof), users.reload);
    else void guard(() => api.updateUser(u.name, change), users.reload);
  };
  // the present secret stops working at once, so the new one is only asked for after a confirmation and while no other secret is on the screen
  const rotate = (k: TokenInfo) => {
    setAsked(null);
    let fresh = "";
    tokenGate.ask({
      what: `${t("acc_tokens")}: ${k.name}`,
      warning: t("acc_proof_warn"),
      send: async (proof) => {
        setRotating(true);
        try {
          fresh = (await api.rotateToken(k.id, proof)).token;
        } catch (e) {
          // with no answer the server may have changed the secret already, and nobody saw the new one
          if (e instanceof ApiError && e.status === 0) say(t("acc_rotate_unsure"), "error");
          throw e;
        } finally {
          setRotating(false);
        }
      },
      done: () => {
        setShown({ name: k.name, token: fresh });
        setCopied(null);
        tokens.reload();
      },
      failed: (e) => {
        refused("acc_scope_rotate_denied")(e);
        tokens.reload();
      },
    });
  };
  // a token that expires opens no account: say it while a program that creates users is being given days
  const expiringProvisioner = nt.role === "admin" && nt.days.trim() !== "" && (!limit || chosen.includes("admin:users"));
  const userOk = validName(nu.name) && validPassword(nu.password);
  const wanted = scopesForRole(chosen, nt.role);
  const preset = (role: "viewer" | "operator") => {
    setNt({ ...nt, role: "admin" });
    setLimit(true);
    setChosen(provisioningScopes(role));
  };

  return (
    <div className="stack">
      <Card title={t("acc_users")} wide>
        {users.error != null && <p className="error">{err(users.error)}</p>}
        <table className="table">
          <thead>
            <tr>
              <th>{t("acc_name")}</th>
              <th>{t("acc_role")}</th>
              <th>{t("acc_status")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(users.data ?? []).map((u) => (
              <tr key={u.name}>
                <td>
                  <strong>{u.name}</strong>
                  {u.name === session.name && <small>{t("acc_you")}</small>}
                </td>
                <td>
                  <select value={u.role} onChange={(e) => changeUser(u, { role: e.target.value as Role }, t("acc_role"))}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t(`role_${r}` as TextKey)}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <Badge tone={u.disabled ? "bad" : "ok"}>{t(u.disabled ? "acc_disabled" : "acc_active")}</Badge>
                  {u.totp && <small> {t("tf_user_on")}</small>}
                </td>
                <td className="row-actions">
                  <button onClick={() => changeUser(u, { disabled: !u.disabled }, t(u.disabled ? "acc_enable" : "acc_disable"))}>{t(u.disabled ? "acc_enable" : "acc_disable")}</button>
                  {u.totp && u.name !== session.name && <DangerButton label={t("tf_reset")} onConfirm={() => proved(`${t("tf_reset")}: ${u.name}`, (proof) => api.resetTotp(u.name, proof), users.reload)} />}
                  <DangerButton label={t("act_delete")} onConfirm={() => void guard(() => api.deleteUser(u.name), users.reload)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hint">{t("acc_deleted_name")}</p>
        {gate.question}
        <h4>{t("acc_user_new")}</h4>
        <div className="form-grid">
          <Field label={t("acc_name")} hint={t("mach_id_hint")}>
            <input value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} />
          </Field>
          <Field label={t("acc_role")}>
            <select value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as Role })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`role_${r}` as TextKey)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("acc_password")} hint={t("password_rule")}>
            <input type="password" autoComplete="new-password" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
          </Field>
        </div>
        <div className="form-actions">
          <button className="primary" disabled={!userOk || gate.open} onClick={() => proved(`${t("acc_user_new")}: ${nu.name}`, (proof) => api.addUser(nu.name, nu.role, nu.password, proof), () => { setNu({ name: "", role: "operator", password: "" }); users.reload(); })}>
            {t("act_create")}
          </button>
        </div>
      </Card>

      <Card title={t("acc_tokens")} wide>
        <p className="hint">{t("acc_tokens_help")}</p>
        {shown && (
          <div className="secret" role="alert">
            <strong>{t("acc_token_once", { name: shown.name })}</strong>
            <code>{shown.token}</code>
            <button onClick={() => void copyText(shown.token).then(setCopied)}>{t("act_copy")}</button>
            {copied !== null && <span role="status">{copied ? t("act_copied") : t("act_copy_failed")}</span>}
            <button onClick={() => { setShown(null); setCopied(null); }}>{t("act_close")}</button>
          </div>
        )}
        {tokenGate.question}
        {tokens.error != null && <ReadError error={tokens.error} retry={tokens.reload} />}
        {tokens.data && tokens.data.length === 0 && <Empty>{t("acc_tokens_empty")}</Empty>}
        {tokens.data && tokens.data.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>{t("acc_name")}</th>
                <th>{t("acc_role")}</th>
                <th>{t("acc_scopes")}</th>
                <th>{t("acc_created")}</th>
                <th>{t("acc_last_used")}</th>
                <th>{t("acc_expires")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tokens.data.map((k) => {
                const state = tokenState(k, Math.floor(Date.now() / 1000));
                return (
                <tr key={k.id}>
                  <td>{k.name}</td>
                  <td>{t(`role_${k.role}` as TextKey)}</td>
                  <td>
                    {k.scopes ? <code>{k.scopes.join(", ")}</code> : t("acc_scopes_all")}
                    {k.template && <small className="muted"> {k.template}</small>}
                  </td>
                  <td>{new Date(k.created * 1000).toLocaleString()}</td>
                  <td>
                    {k.last_used != null ? new Date(k.last_used * 1000).toLocaleString() : t("acc_unused")}
                    {state === "stale" && <Badge tone="wait">{t("acc_stale")}</Badge>}
                  </td>
                  <td>
                    {k.expires != null ? new Date(k.expires * 1000).toLocaleString() : t("acc_never")}
                    {state === "expired" && <Badge tone="bad">{t("acc_expired")}</Badge>}
                  </td>
                  <td className="row-actions">
                    <button type="button" disabled={rotating || shown !== null || state === "expired"} onClick={() => setAsked(k)}>
                      {t("acc_rotate")}
                    </button>
                    <DangerButton label={t("act_delete")} onConfirm={() => void guard(() => api.deleteToken(k.id), tokens.reload, "acc_scope_tokens_denied")} />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {asked && (
          <p role="alert" className="warn">
            {t("acc_rotate_confirm", { name: asked.name })}{" "}
            <button type="button" className="danger" onClick={() => void rotate(asked)}>
              {t("act_confirm")}
            </button>{" "}
            <button type="button" onClick={() => setAsked(null)}>
              {t("act_cancel")}
            </button>
          </p>
        )}
        <div className="form-grid">
          <Field label={t("acc_token_name")} hint={t("acc_token_name_hint")}>
            <input value={nt.name} onChange={(e) => setNt({ ...nt, name: e.target.value })} />
          </Field>
          <Field label={t("acc_role")}>
            <select value={nt.role} onChange={(e) => setNt({ ...nt, role: e.target.value as Role })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`role_${r}` as TextKey)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("acc_token_days")} hint={t("acc_token_days_hint")}>
            <input inputMode="numeric" value={nt.days} onChange={(e) => setNt({ ...nt, days: e.target.value })} />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={limit} onChange={(e) => setLimit(e.target.checked)} />
          {t("acc_limit")}
        </label>
        <p className="hint">{t("acc_limit_help")}</p>
        <div className="row-actions">
          <button type="button" onClick={() => preset("viewer")}>
            {t("acc_preset_viewers")}
          </button>
          <button type="button" onClick={() => preset("operator")}>
            {t("acc_preset_operators")}
          </button>
        </div>
        <p className="hint">{t("acc_preset_help")}</p>
        {expiringProvisioner && <p className="warn">{t("acc_expiring_accounts")}</p>}
        {limit && (
          <fieldset>
            <legend>{t("acc_scopes")}</legend>
            {roleScopes(nt.role).map((s) => (
              <label className="check" key={s}>
                <input type="checkbox" checked={chosen.includes(s)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, s] : c.filter((x) => x !== s)))} />
                <code>{s}</code>
              </label>
            ))}
            {wanted.length === 0 && <p className="error">{t("acc_scopes_none_chosen")}</p>}
          </fieldset>
        )}
        <div className="form-actions">
          <button
            className="primary"
            disabled={nt.name.trim() === "" || tokenDays(nt.days) === null || (limit && wanted.length === 0)}
            onClick={() =>
              proved(
                `${t("acc_tokens")}: ${nt.name.trim()}`,
                async (proof) => {
                  const r = await api.addToken(nt.name.trim(), nt.role, tokenDays(nt.days) ?? undefined, limit ? wanted : undefined, proof);
                  setShown({ name: nt.name.trim(), token: r.token }); setCopied(null);
                },
                () => {
                  setNt({ name: "", role: "operator", days: "" });
                  setLimit(false);
                  setChosen([]);
                  tokens.reload();
                },
                "acc_scope_tokens_denied",
              )
            }
          >
            {t("act_create")}
          </button>
        </div>
      </Card>
    </div>
  );
}

/** The short description of the main settings of `server.cfg`, kept for the table of the security page; the page of the server draws all of them from the contract of the server (components/ServerSettings.tsx). */
export const SERVER_SETTINGS: { key: string; value: string; text: TextKey }[] = [
  { key: "listen", value: "127.0.0.1:18200", text: "srv_listen" },
  { key: "network_open", value: "false", text: "srv_network_open" },
  { key: "data_dir", value: "data", text: "srv_data_dir" },
  { key: "session_hours", value: "12", text: "srv_session_hours" },
  { key: "max_body_mb", value: "8", text: "srv_max_body_mb" },
  { key: "keep_jobs", value: "200", text: "srv_keep_jobs" },
  { key: "studio_dir", value: "-", text: "srv_studio_dir" },
  { key: "updates_dir", value: "-", text: "srv_updates_dir" },
  { key: "update_allow_unsigned", value: "false", text: "srv_update_allow_unsigned" },
  { key: "update_allow_upload", value: "false", text: "srv_update_allow_upload" },
  { key: "app_update_offer", value: "false", text: "srv_app_update_offer" },
  { key: "update_keep_logins", value: "false", text: "srv_update_keep_logins" },
  { key: "gcode_finish_wait_s", value: "900", text: "srv_gcode_finish_wait_s" },
  { key: "exit_on_panic", value: "true", text: "srv_exit_on_panic" },
  { key: "trust_forwarded_for", value: "false", text: "srv_trust_forwarded_for" },
  { key: "persist_sessions", value: "false", text: "srv_persist_sessions" },
  { key: "token_default_days", value: "0", text: "srv_token_default_days" },
  { key: "events_ping_s", value: "30", text: "srv_events_ping_s" },
  { key: "events_idle_s", value: "90", text: "srv_events_idle_s" },
  { key: "audit_file", value: "true", text: "srv_audit_file" },
  { key: "job_log", value: "true", text: "srv_job_log" },
  { key: "log_max_kb", value: "1024", text: "srv_log_max_kb" },
];

/** The switches the running server reports (`features` of the health check), in the order they are shown: the ones that change what it trusts or what happens on a failure first. */
export const SWITCHES_SHOWN = ["trust_forwarded_for", "exit_on_panic", "persist_sessions", "url_token", "local_until_setup"] as const;

export function ServerPage() {
  const { api, t } = useApp();
  const health = usePolled(() => api.health(), 0);
  return (
    <div className="stack">
      <Card title={t("nav_server")} wide>
        <dl className="facts">
          <dt>{t("ov_version")}</dt>
          <dd>{health.data ? `${health.data.name} ${health.data.version}` : "-"}</dd>
          <dt>{t("srv_address")}</dt>
          <dd>{window.location.host}</dd>
        </dl>
      </Card>
      {health.data?.features && (
        <Card title={t("srv_in_force")} wide>
          <p className="hint">{t("srv_in_force_help")}</p>
          <dl className="facts">
            {SWITCHES_SHOWN.filter((k) => health.data?.features && k in health.data.features).map((k) => (
              <div key={k} style={{ display: "contents" }}>
                <dt>
                  <code>{k}</code>
                </dt>
                <dd>
                  <Badge tone={health.data?.features?.[k] ? "ok" : "dim"}>{t(health.data?.features?.[k] ? "srv_on" : "srv_off")}</Badge>
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      <SystemCards />
      <Suspense fallback={<p className="muted">{t("svc_loading")}</p>}>
        <ServerSettings />
      </Suspense>
    </div>
  );
}

const STEP_TEXT: Record<string, TextKey> = { download: "up_step_download", verify: "up_step_verify", install: "up_step_install", restart: "up_step_restart", restore: "up_step_restore" };

function Bar({ percent, tone }: { percent: number; tone: string }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className={`up-bar ${tone}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}>
      <i style={{ width: `${p}%` }} />
    </div>
  );
}

/** The text of each phase of an update (the ones of the helper and the refusals have texts of their own; a lost server says what the client says when nothing answers). */
const PHASE_TEXT: Record<Exclude<UpdatePhase, "idle">, TextKey> = {
  started: "up_asked",
  applying: "up_state_updating",
  restarting: "up_waiting",
  done: "up_state_done",
  failed: "up_state_error",
  lost: "err_unreachable",
  signed_out: "up_signed_out",
};

/** The box to sign in again inside the page of the updates: the restart of the server ended the login while the update goes on without us. It asks for the name and the password with
 * the same call as the sign-in (`api.login`), and the page goes on where it was. The password lives only in the state of this form while the request goes: it is emptied when the
 * answer comes, whatever it is, and it is never written to any store. */
function ReloginBox({ onDone }: { onDone: () => void }) {
  const { api, session, lang, t, afterRelogin } = useApp();
  const [name, setName] = useState(session.name);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // the server said this person signs in with a second step: the field of the code appears, as on the sign-in page
  const [asksCode, setAsksCode] = useState(false);
  const [otp, setOtp] = useState("");
  const ok = reloginReady(name, password) && (!asksCode || otp.trim() !== "");
  const submit = async () => {
    setBusy(true);
    setProblem("");
    let again = false;
    try {
      if (asksCode) await api.login(name.trim(), password, false, otp.trim());
      else await api.login(name.trim(), password);
      await afterRelogin?.();
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === "totp_required") {
        // the password was right: it stays for the request that carries the code
        again = true;
        setAsksCode(true);
      }
      // not the `err` of the application: it takes the person out of the page on a refusal 401, and a wrong password is one
      else setProblem(errorText(lang, e));
    } finally {
      if (!again) setPassword("");
      setOtp("");
      setBusy(false);
    }
  };
  return (
    <form
      className="up-relogin"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok && !busy) void submit();
      }}
    >
      <Field label={t("acc_name")}>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" />
      </Field>
      <Field label={t("acc_password")}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </Field>
      {asksCode && (
        <Field label={t("tf_code")} hint={t("tf_code_hint")}>
          <input value={otp} onChange={(e) => setOtp(e.target.value)} autoComplete="one-time-code" autoFocus />
        </Field>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <button className="primary" type="submit" disabled={!ok || busy}>
        {t("login_signin")}
      </button>
    </form>
  );
}

/** The updates of the installed services from the releases of GitHub: what is installed and what is the latest (with what changes in it), a button for each service or for all,
 * and, while the helper works, the steps of the job with a bar each, the bar of the whole, the log, and the earlier jobs. */
export function UpdatesPage() {
  const { api, t, err, say } = useApp();
  const [fast, setFast] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const { data: live, error, reload } = usePolled(() => api.updates(), fast ? 1 : 10);
  // the last answer is kept: while the login is asked for again the steps, the bars and the log stay on the page as the last the server said
  const [kept, setKept] = useState(live);
  if (live !== null && live !== kept) setKept(live);
  const data = lastKnown(kept, live);
  // an update is being followed from the moment the helper is seen busy; the server restarting in the middle of it cuts the requests (and, unless the logins are kept
  // across restarts, ends the login), so the answer that is held is old: what the page says comes from the last answer AND the last failure
  const followingRef = useRef(false);
  const failedSince = useRef<number | null>(null);
  const [lost, setLost] = useState(false);
  const stale = data ? updatesBusy(data) : false;
  useEffect(() => {
    if (stale) followingRef.current = true;
  }, [stale]);
  useEffect(() => {
    if (error == null) {
      failedSince.current = null;
      setLost(false);
      return;
    }
    if (failedSince.current === null) failedSince.current = Date.now();
    if (Date.now() - failedSince.current >= UPDATE_LOST_AFTER_MS) setLost(true);
  }, [error]);
  const phase = updatePhase({
    view: data,
    failure: error != null && stale ? { status: error instanceof ApiError ? error.status : 0 } : null,
    lost,
  });
  // the helper is not busy any more when the server stopped answering for good or the login ended: the buttons come back
  const busy = stale && phase !== "lost" && phase !== "signed_out";
  // while the helper works the page asks every second; when the server itself restarts the requests fail for a while and then answer again
  if (busy !== fast) setFast(busy);
  const reloadNow = reloadAfterUpdate(followingRef.current, data) && phase === "done";
  useEffect(() => {
    if (!reloadNow) return;
    const id = setTimeout(() => window.location.reload(), 3000);
    return () => clearTimeout(id);
  }, [reloadNow]);
  const ask = async (what: () => Promise<unknown>) => {
    try {
      await what();
      say(t("up_asked"), "ok");
      setFast(true);
      reload();
    } catch (e) {
      say(err(e), "error");
    }
  };
  if (error != null && !data) return <p className="error">{err(error)}</p>;
  if (!data) return <Empty>…</Empty>;
  if (!data.enabled) {
    return (
      <Card title={t("nav_updates")} wide>
        <p className="hint">{t("up_off")}</p>
      </Card>
    );
  }
  const todo = updatable(data);
  const steps = data.steps ?? [];
  const history = data.history ?? [];
  const nameOf = (id: string) => data.components.find((c) => c.id === id)?.name ?? id;
  const stepLabel = (id: string) => {
    const { component, step } = splitStep(id);
    const key = STEP_TEXT[step];
    return `${nameOf(component)}: ${key ? t(key) : step}`;
  };
  const toggle = (id: string) =>
    setOpen((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const stateTone = data.state === "error" ? "bad" : data.state === "done" ? "ok" : data.state === "idle" ? "dim" : "run";
  const showJob = data.state !== "idle" || steps.length > 0;
  return (
    <div className="stack">
      <Card
        title={t("nav_updates")}
        wide
        actions={
          <>
            <button disabled={busy} onClick={() => void ask(() => api.checkUpdates())}>
              {t("up_check")}
            </button>
            <button className="primary" disabled={busy || todo.length === 0} onClick={() => void ask(() => api.applyUpdates(todo))}>
              {t("up_apply", { n: todo.length })}
            </button>
          </>
        }
      >
        <p className="hint">{t("up_help")}</p>
        {phase !== "idle" && (
          <p className={`up-phase ${phase}`} role="status" data-phase={phase}>
            <Badge tone={phase === "failed" || phase === "lost" ? "bad" : phase === "done" ? "ok" : "run"}>{t(PHASE_TEXT[phase])}</Badge>
            {phase === "lost" && (
              <>
                {" "}
                <button onClick={() => window.location.reload()}>{t("up_reload")}</button>
              </>
            )}
            {reloadNow && (
              <>
                {" "}
                <span className="hint">{t("up_reload_help")}</span>
              </>
            )}
          </p>
        )}
        {phase === "signed_out" && <ReloginBox onDone={reload} />}
        {data.restart && <RestartWaitingBox key={data.restart.id} waiting={data.restart} onDone={reload} />}
        <table className="table">
          <thead>
            <tr>
              <th>{t("up_component")}</th>
              <th>{t("up_installed")}</th>
              <th>{t("up_latest")}</th>
              <th>{t("up_status")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.components.flatMap((c) => [
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>
                  <code>{c.installed ?? "-"}</code>
                </td>
                <td>
                  {isWebLink(c.url) ? (
                    <a href={c.url} target="_blank" rel="noreferrer">
                      <code>{c.latest ?? "-"}</code>
                    </a>
                  ) : (
                    <code>{c.latest ?? "-"}</code>
                  )}
                </td>
                <td>
                  <Badge tone={c.latest == null ? "dim" : c.newer ? "wait" : "ok"}>{c.latest == null ? t("up_unknown") : c.newer ? t("up_newer") : t("up_current")}</Badge>
                </td>
                <td className="up-actions">
                  <button className={c.newer ? "primary" : ""} disabled={busy || c.latest == null} onClick={() => void ask(() => api.applyUpdates([c.id]))}>
                    {c.newer ? t("up_update") : t("up_reinstall")}
                  </button>
                  {c.can_undo === true && (
                    <button
                      disabled={busy}
                      title={t("up_undo_help")}
                      onClick={() => {
                        const to = c.previous ?? t("up_undo_earlier");
                        if (window.confirm(t("up_undo_ask", { name: c.name, v: to }))) void ask(() => api.undoUpdates([c.id]));
                      }}
                    >
                      {c.previous ? t("up_undo_to", { v: c.previous }) : t("up_undo")}
                    </button>
                  )}
                  {c.latest != null && (
                    <button aria-expanded={open.has(c.id)} onClick={() => toggle(c.id)}>
                      {open.has(c.id) ? t("up_changes_hide") : t("up_changes")}
                    </button>
                  )}
                </td>
              </tr>,
              ...(open.has(c.id) && c.latest != null
                ? [
                    <tr key={`${c.id}-notes`} className="up-notes-row">
                      <td colSpan={5}>
                        <div className="up-notes" role="region" aria-label={t("up_changes_in", { v: c.latest })}>
                          <strong>{t("up_changes_in", { v: c.latest })}</strong>
                          {parseReleaseNotes(c.notes ?? "").length === 0 ? (
                            <p className="hint">{t("up_changes_none")}</p>
                          ) : (
                            <ul>
                              {parseReleaseNotes(c.notes ?? "").map((line, i) => (
                                <li key={i} className={line.kind === "text" ? "up-note-text" : ""}>
                                  {line.text}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                    </tr>,
                  ]
                : []),
            ])}
          </tbody>
        </table>
        {todo.length === 0 && data.components.some((c) => c.latest != null) && <p className="hint">{t("up_nothing")}</p>}
        <p className="hint">{t("up_restart")}</p>
      </Card>
      <ReleaseUpload data={data} busy={busy} ask={ask} reload={reload} />
      {showJob && (
        <Card
          title={t("up_job")}
          wide
          actions={
            <button onClick={() => void copyText(data.log.join("\n")).then((ok) => say(t(ok ? "act_copied" : "act_copy_failed"), ok ? "ok" : "error"))}>{t("act_copy")}</button>
          }
        >
          <p>
            <Badge tone={stateTone}>{t(`up_state_${data.state}` as TextKey)}</Badge> {data.message}
          </p>
          {phase === "signed_out" && (
            <p className="hint" data-stale="true">
              {t("up_stale")}
            </p>
          )}
          {steps.length > 0 && (
            <>
              <div className="up-total">
                <span>{t("up_total")}</span>
                <Bar percent={data.percent ?? 0} tone={stateTone} />
                <span>{data.percent ?? 0} %</span>
              </div>
              <ul className="up-steps">
                {steps.map((st) => (
                  <li key={st.id} className={st.state}>
                    <span>{stepLabel(st.id)}</span>
                    <Bar percent={st.state === "done" || st.state === "skipped" ? 100 : st.percent} tone={st.state} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {error != null && busy && <p className="hint">{t("up_waiting")}</p>}
          {studioReplaced(data) && (
            <p>
              <button className="primary" onClick={() => window.location.reload()}>
                {t("up_reload")}
              </button>{" "}
              <span className="hint">{t("up_reload_help")}</span>
            </p>
          )}
          {data.log.length > 0 && <pre className="log">{data.log.join("\n")}</pre>}
        </Card>
      )}
      {history.length > 0 && (
        <Card
          title={t("up_history")}
          wide
          actions={
            <button disabled={busy} onClick={() => window.confirm(t("up_history_clear_ask")) && void ask(() => api.clearUpdateHistory())}>
              {t("up_history_clear")}
            </button>
          }
        >
          <ul className="up-history">
            {[...history].reverse().map((h) => (
              <li key={`${h.id}-${h.kind}`}>
                <span>{new Date(h.started * 1000).toLocaleString()}</span>
                <strong>{h.kind === "check" ? t("up_kind_check") : h.kind === "undo" ? t("up_kind_undo") : h.kind === "apply_upload" ? t("up_kind_upload") : t("up_kind_apply")}</strong>
                <span>{h.kind === "check" ? "" : h.label}</span>
                <Badge tone={h.state === "done" ? "ok" : "bad"}>{t(h.state === "done" ? "up_state_done" : "up_state_error")}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
