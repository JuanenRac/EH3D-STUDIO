// =============================================================================
// EH3D-STUDIO - src/components/NodeUpdate.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The update of the firmware of the drill nodes, for an administrator who signed in: register a node (its key is shown once), choose the signed image of a release, see
 * what it would change, confirm with the password of the login (asked to register a node too), and ask the node which version it runs afterwards. A node reached over HTTPS is used only after a person
 * confirmed the fingerprint of its certificate. The card exists only while the server says that the updates are on
 * (node_update_enabled); a token of a program never sees it. GPL-3.0-or-later. */
import { useEffect, useRef, useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import { copyText } from "../clipboard";
import type { TextKey } from "../i18n";
import { MAX_SIGNATURE_BYTES, askNode, checkImage, confirmCertificate, readCertificate, readNodeUpdates, registerNode, revokeNode, sendImage } from "../services/nodeupdate";
import type { CheckedImage, NodeCertificate, NodeInfo, NodeScheme, NodeUpdates, UpdateNode } from "../services/nodeupdate";
import { AccountProofFields, NO_PROOF, proofReady, useSecondStep } from "./AccountProof";
import { typeAgain, useProofGate } from "./ProofGate";
import { Badge, Card, DangerButton, Empty, Field, StartButton } from "./ui";

/** How long Studio keeps asking a node that restarts, and how often. */
export const BACK_TRIES = 30;
export const BACK_EVERY_MS = 3000;

const KIND_TEXT: Record<string, TextKey> = { bungard: "nu_kind_bungard", aux: "nu_kind_aux" };

interface Machine {
  id: string;
  name?: string;
}

export function NodeUpdateCard() {
  const sv = useServices();
  const { session } = useApp();
  // the server takes these orders from an administrator who signed in, never from a token
  return sv.allowed("machines.manage") && !session.is_token ? <Gate /> : null;
}

function Gate() {
  const { refreshS } = useApp();
  const sv = useServices();
  const read = usePolled(() => readNodeUpdates(sv.http), refreshS);
  // off, a server without the route or an answer that could not be read: nothing is shown
  if (!read.data?.enabled) return null;
  return <Updates data={read.data} failed={read.error} reload={read.reload} />;
}

function Updates({ data, failed, reload }: { data: NodeUpdates; failed: unknown; reload: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const machines = usePolled(() => sv.http.json<Machine[]>("GET", "/machines"), 0);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [key, setKey] = useState<{ name: string; value: string } | null>(null);
  const list = Array.isArray(machines.data) ? machines.data : [];

  const revoke = async (node: UpdateNode) => {
    try {
      await revokeNode(sv.http, node.id);
      if (open === node.id) setOpen(null);
      say(t("nu_revoked"), "ok");
    } catch (e) {
      say(err(e), "error");
    }
    reload();
  };

  return (
    <Card title={t("nu_title")} actions={<button disabled={busy} onClick={reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("nu_help")}</p>
      {failed != null && <p className="error">{err(failed)}</p>}
      {key && (
        <div className="warn-box" role="alert">
          <p>{t("nu_key_once", { name: key.name })}</p>
          <p>
            <code data-key="node">{key.value}</code>
          </p>
          <div className="form-actions">
            <button onClick={() => void copyText(key.value).then((ok) => say(t(ok ? "nu_copied" : "nu_copy_failed"), ok ? "ok" : "error"))}>{t("nu_copy")}</button>
            <button onClick={() => setKey(null)}>{t("nu_key_done")}</button>
          </div>
        </div>
      )}
      {data.nodes.length === 0 && <Empty>{t("nu_empty")}</Empty>}
      <ul>
        {data.nodes.map((node) => {
          // nothing is asked of an HTTPS node, nor sent to it, until its certificate is confirmed and while it shows the confirmed one
          const trusted = node.scheme !== "https" || (node.certificate !== "" && node.certificateChanged === "");
          return (
          <li key={node.id} data-node={node.id}>
            <p>
              <strong>{node.name}</strong> ({KIND_TEXT[node.kind] ? t(KIND_TEXT[node.kind]) : node.kind}, {node.board}, <code>{node.address}</code>, {list.find((m) => m.id === node.machine)?.name ?? node.machine}){node.scheme === "https" && " HTTPS"}
            </p>
            {node.scheme === "https" && <Certificate node={node} reload={reload} />}
            <div className="form-actions">
              <button disabled={busy || !trusted} aria-expanded={open === node.id} onClick={() => setOpen(open === node.id ? null : node.id)}>
                {t(open === node.id ? "nu_close" : "nu_update")}
              </button>
              <DangerButton label={t("nu_revoke")} disabled={busy} deliberate onConfirm={() => void revoke(node)} />
            </div>
            {open === node.id && trusted && <Panel node={node} maxBytes={data.maxImageBytes} busy={busy} setBusy={setBusy} reload={reload} />}
          </li>
          );
        })}
      </ul>
      {adding ? (
        <Register
          data={data}
          machines={list}
          close={() => setAdding(false)}
          done={(name, value) => {
            setKey({ name, value });
            setAdding(false);
            reload();
          }}
        />
      ) : (
        <div className="form-actions">
          <button disabled={busy} onClick={() => setAdding(true)}>
            {t("nu_add")}
          </button>
        </div>
      )}
    </Card>
  );
}

/** The certificate of an HTTPS node: read it, compare its fingerprint with the one of the panel of the node, and confirm it once. A confirmed one is never replaced. */
function Certificate({ node, reload }: { node: UpdateNode; reload: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const gate = useProofGate();
  const [read, setRead] = useState<NodeCertificate | null>(null);
  const [asking, setAsking] = useState(false);

  if (node.certificateChanged !== "")
    return (
      <p className="error" role="alert" data-certificate="changed">
        {t("nu_cert_changed")} <code>{node.certificateChanged}</code>
      </p>
    );
  if (node.certificate !== "")
    return (
      <p className="hint" data-certificate="confirmed">
        {t("nu_cert_confirmed")} <code>{node.certificate}</code>
      </p>
    );

  const ask = async () => {
    setAsking(true);
    try {
      setRead(await readCertificate(sv.http, node.id));
    } catch (e) {
      say(err(e), "error");
    }
    setAsking(false);
  };

  return (
    <div className="warn-box" data-certificate="unconfirmed">
      <p>{t("nu_cert_needed")}</p>
      {read && (
        <p>
          {t("nu_cert_compare")} <code data-certificate="shown">{read.shown}</code>
        </p>
      )}
      <div className="form-actions">
        <button disabled={asking} onClick={() => void ask()}>
          {t("nu_cert_read")}
        </button>
        {read && !gate.open && (
          <button
            className="primary"
            onClick={() =>
              gate.ask({
                what: node.name,
                warning: "",
                send: (proof) => confirmCertificate(sv.http, node.id, read.shown, proof),
                done: reload,
                failed: (e) => {
                  say(err(e), "error");
                  setRead(null);
                  reload();
                },
              })
            }
          >
            {t("nu_cert_confirm")}
          </button>
        )}
      </div>
      {gate.question}
    </div>
  );
}

function Register({ data, machines, done, close }: { data: NodeUpdates; machines: Machine[]; done: (name: string, key: string) => void; close: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const [form, setForm] = useState({ name: "", kind: data.kinds[0] ?? "", board: data.boards[0] ?? "", address: "", machine: "", scheme: "http" as NodeScheme });
  const [sending, setSending] = useState(false);
  const [proof, setProof] = useState(NO_PROOF);
  const secondStep = useSecondStep();
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const ready = form.name.trim() !== "" && form.kind !== "" && form.board !== "" && /^[^\s@/]+:\d{1,5}$/.test(form.address.trim()) && form.machine !== "";

  const save = async () => {
    // what was typed goes with this one order and is kept nowhere
    const typed = proof;
    setProof(NO_PROOF);
    setSending(true);
    try {
      const made = await registerNode(sv.http, { ...form, name: form.name.trim(), address: form.address.trim() }, typed);
      done(made.node.name, made.key);
    } catch (e) {
      say(err(e), "error");
      setSending(false);
    }
  };

  return (
    <>
      <div className="form-grid">
        <Field label={t("nu_name")}>
          <input name="nu-name" value={form.name} maxLength={64} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label={t("nu_kind")}>
          <select name="nu-kind" value={form.kind} onChange={(e) => set({ kind: e.target.value })}>
            {data.kinds.map((k) => (
              <option key={k} value={k}>
                {KIND_TEXT[k] ? t(KIND_TEXT[k]) : k}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("nu_board")}>
          <select name="nu-board" value={form.board} onChange={(e) => set({ board: e.target.value })}>
            {data.boards.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("nu_scheme")} hint={form.scheme === "https" ? t("nu_scheme_https_hint") : undefined}>
          <select name="nu-scheme" value={form.scheme} onChange={(e) => set({ scheme: e.target.value === "https" ? "https" : "http" })}>
            <option value="http">HTTP</option>
            <option value="https">HTTPS</option>
          </select>
        </Field>
        <Field label={t("nu_address")}>
          <input name="nu-address" value={form.address} placeholder="192.168.1.50:80" onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label={t("nu_machine")}>
          <select name="nu-machine" value={form.machine} onChange={(e) => set({ machine: e.target.value })}>
            <option value="">-</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name ?? m.id}
              </option>
            ))}
          </select>
        </Field>
        <AccountProofFields value={proof} onChange={setProof} secondStep={secondStep} />
      </div>
      <div className="form-actions">
        <StartButton label={t("nu_save")} disabled={sending || !ready || !proofReady(proof, secondStep)} onConfirm={() => void save()} />
        <button disabled={sending} onClick={close}>
          {t("act_cancel")}
        </button>
      </div>
    </>
  );
}

type Step =
  | { at: "choose" }
  | { at: "checking" }
  | { at: "checked"; image: CheckedImage; until: number }
  | { at: "sending"; image: CheckedImage }
  | { at: "restarting"; image: CheckedImage }
  | { at: "done"; image: CheckedImage }
  | { at: "unconfirmed"; image: CheckedImage; seen: string | null }
  | { at: "unsure"; image: CheckedImage; why: unknown };

const PERCENT: Record<Step["at"], number> = { choose: 0, checking: 15, checked: 35, sending: 60, restarting: 85, done: 100, unconfirmed: 85, unsure: 60 };

const CERTIFICATE_CODES = new Set(["node_certificate_unconfirmed", "node_certificate_changed"]);

function Panel({ node, maxBytes, busy, setBusy, reload }: { node: UpdateNode; maxBytes: number; busy: boolean; setBusy: (b: boolean) => void; reload: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const [image, setImage] = useState<File | null>(null);
  const [signature, setSignature] = useState<File | null>(null);
  const [step, setStep] = useState<Step>({ at: "choose" });
  const [info, setInfo] = useState<NodeInfo | null>(null);
  const [asking, setAsking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [proof, setProof] = useState(NO_PROOF);
  const [refused, setRefused] = useState<unknown>(null);
  const secondStep = useSecondStep();
  // the list says when a certificate stopped being the confirmed one
  const tell = (e: unknown) => {
    say(err(e), "error");
    if (e instanceof ApiError && CERTIFICATE_CODES.has(e.code)) reload();
  };
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const working = step.at === "checking" || step.at === "sending" || step.at === "restarting";
  // the list of nodes and the other buttons wait while something is on its way to this node
  useEffect(() => {
    setBusy(working);
    return () => setBusy(false);
  }, [working, setBusy]);
  useEffect(() => {
    if (!working) return;
    setSeconds(0);
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [working, step.at]);

  const tooBig = image !== null && maxBytes > 0 && image.size > maxBytes;
  const badSignature = signature !== null && signature.size > MAX_SIGNATURE_BYTES;
  const choose = (change: () => void) => {
    change();
    setProof(NO_PROOF);
    setRefused(null);
    // what was checked belongs to the files chosen before: it can no longer be confirmed
    setStep({ at: "choose" });
  };

  const ask = async () => {
    setAsking(true);
    try {
      const got = await askNode(sv.http, node.id);
      if (alive.current) setInfo(got);
    } catch (e) {
      if (alive.current) tell(e);
    }
    if (alive.current) setAsking(false);
  };

  const check = async () => {
    if (!image || !signature) return;
    setStep({ at: "checking" });
    try {
      const checked = await checkImage(sv.http, node.id, new Uint8Array(await image.arrayBuffer()), await signature.text());
      if (alive.current) setStep({ at: "checked", image: checked, until: Date.now() + checked.expiresInS * 1000 });
    } catch (e) {
      if (!alive.current) return;
      tell(e);
      setStep({ at: "choose" });
    }
  };

  /** Asks the node until it says the new version; it says the old one, or nothing, while it restarts. */
  const follow = async (sent: CheckedImage) => {
    let seen: string | null = null;
    for (let n = 0; n < BACK_TRIES && alive.current; n++) {
      await new Promise((r) => setTimeout(r, BACK_EVERY_MS));
      if (!alive.current) return;
      try {
        const got = await askNode(sv.http, node.id);
        if (!alive.current) return;
        seen = got.version;
        setInfo(got);
        if (got.version === sent.version) {
          setStep({ at: "done", image: sent });
          return;
        }
      } catch {
        /* still restarting */
      }
    }
    if (alive.current) setStep({ at: "unconfirmed", image: sent, seen });
  };

  const send = async (checked: CheckedImage, until: number) => {
    // what was typed goes with this one order and is kept nowhere
    const typed = proof;
    setProof(NO_PROOF);
    setRefused(null);
    if (Date.now() >= until) {
      say(t("nu_expired"), "error");
      setStep({ at: "choose" });
      return;
    }
    setStep({ at: "sending", image: checked });
    setInfo(null);
    try {
      await sendImage(sv.http, node.id, checked.sha256, typed);
    } catch (e) {
      if (!alive.current) return;
      // with no answer of the server nobody knows whether the node took the image
      if (e instanceof ApiError && (e.status === 0 || e.code === "bad_answer")) setStep({ at: "unsure", image: checked, why: e });
      else if (typeAgain(e)) {
        setRefused(e);
        setStep({ at: "checked", image: checked, until });
      } else {
        tell(e);
        setStep({ at: "choose" });
      }
      return;
    }
    if (!alive.current) return;
    setStep({ at: "restarting", image: checked });
    await follow(checked);
  };

  return (
    <div className="up-picked">
      <p>
        {info ? t("nu_runs", { version: info.version }) : t("nu_runs_unknown")} {info && !info.enabled && <Badge tone="bad">{t("nu_node_off")}</Badge>}
      </p>
      <div className="form-actions">
        <button disabled={busy || asking} onClick={() => void ask()}>
          {t("nu_ask")}
        </button>
      </div>
      <div className="form-grid">
        <Field label={t("nu_image")}>
          <input name="nu-image" type="file" accept=".bin" disabled={busy} onChange={(e) => choose(() => setImage(e.target.files?.[0] ?? null))} />
        </Field>
        <Field label={t("nu_signature")}>
          <input name="nu-signature" type="file" accept=".sig" disabled={busy} onChange={(e) => choose(() => setSignature(e.target.files?.[0] ?? null))} />
        </Field>
      </div>
      {tooBig && <p className="error">{t("nu_too_big", { n: Math.floor(maxBytes / 1024 / 1024) })}</p>}
      {badSignature && <p className="error">{t("nu_bad_signature_file")}</p>}
      {(step.at === "choose" || step.at === "checking") && (
        <div className="form-actions">
          <button className="primary" disabled={busy || !image || !signature || tooBig || badSignature} onClick={() => void check()}>
            {t("nu_check")}
          </button>
        </div>
      )}
      {step.at === "checked" && (
        <div className="warn-box" data-step="checked">
          <p>
            <strong>{t("nu_change", { from: step.image.fromVersion, to: step.image.version })}</strong>
          </p>
          <p>
            {t("nu_details", { board: step.image.board, bytes: step.image.bytes })} <code>{step.image.sha256}</code>
          </p>
          <p>{t("nu_confirm_help", { name: node.name, minutes: Math.ceil((step.until - Date.now()) / 60000) })}</p>
          {refused !== null && (
            <p className="error" role="alert">
              {err(refused)}
            </p>
          )}
          <AccountProofFields value={proof} onChange={setProof} secondStep={secondStep} />
          <div className="form-actions">
            <StartButton label={t("nu_send", { version: step.image.version })} disabled={busy || !proofReady(proof, secondStep)} onConfirm={() => void send(step.image, step.until)} />
            <button disabled={busy} onClick={() => choose(() => undefined)}>
              {t("act_cancel")}
            </button>
          </div>
        </div>
      )}
      {step.at !== "choose" && step.at !== "checked" && (
        <div role="status" data-step={step.at}>
          <div className="up-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={PERCENT[step.at]}>
            <i style={{ width: `${PERCENT[step.at]}%` }} />
          </div>
          {step.at === "checking" && <p>{t("nu_checking", { s: seconds })}</p>}
          {step.at === "sending" && <p>{t("nu_sending", { s: seconds })}</p>}
          {step.at === "restarting" && <p>{t("nu_restarting", { s: seconds })}</p>}
          {step.at === "done" && <p>{t("nu_done", { version: step.image.version })}</p>}
          {step.at === "unconfirmed" && <p className="warn">{t("nu_unconfirmed", { version: step.image.version, seen: step.seen ?? t("nv_none") })}</p>}
          {step.at === "unsure" && (
            <>
              <p className="error">{err(step.why)}</p>
              <p className="warn">{t("nu_unsure")}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
