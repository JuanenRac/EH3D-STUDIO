// =============================================================================
// EH3D-STUDIO - src/components/HeadCertificate.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * The certificate of the node of a drill head that the server reaches over HTTPS. The server refuses a node whose certificate is not the one in the configuration of the
 * machine (`head_certificate`) and says which one the node shows. An administrator accepts it here: the fingerprint is shown, to be compared with the panel of the node,
 * and it is written only when confirmed. Replacing a saved one warns more strongly and needs a tick. Nothing is ever accepted by itself.
 * Copyright (C) 2026 JuanenRac (Electro Hobby 3D). GPL-3.0-or-later.
 */
import { useState } from "react";
import { useApp } from "../context";
import { ApiError } from "../api";
import { atLeast, cfgValue, connectionBody, setCfgValue, shownCertificate, toInput } from "../model";

type Question = { shown: string; saved: string; address: string };

export function HeadCertificate({ machine, error, onAccepted }: { machine: string; error: ApiError; onAccepted: () => void }) {
  const { api, session, t, err, say } = useApp();
  const [question, setQuestion] = useState<Question | null>(null);
  const [compared, setCompared] = useState(false);
  const [busy, setBusy] = useState(false);
  const shown = shownCertificate(error.detail, error.certificateShown);
  const admin = atLeast(session.role, "admin");
  // a question about a fingerprint the node does not show any more is not shown
  const asked = question !== null && question.shown === shown ? question : null;
  const replaces = asked !== null && asked.saved !== "";

  const run = async (what: () => Promise<void>) => {
    setBusy(true);
    try {
      await what();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const ask = () =>
    run(async () => {
      const { machine: m } = await api.readMachine(machine);
      setCompared(false);
      setQuestion({ shown: shown!, saved: cfgValue(m.cfg, "head_certificate"), address: cfgValue(m.cfg, "head_address") });
    });
  const accept = (q: Question) =>
    run(async () => {
      // the node is asked once more: what is written is what it shows now and what the person looked at
      let now: string | null = null;
      try {
        await api.headStatus(machine);
      } catch (e) {
        now = e instanceof ApiError ? shownCertificate(e.detail, e.certificateShown) : null;
      }
      const { machine: m, tag } = await api.readMachine(machine);
      const other = () => {
        setQuestion(null);
        say(t("hc_other"), "error");
        onAccepted();
      };
      if (now !== q.shown || cfgValue(m.cfg, "head_address") !== q.address || cfgValue(m.cfg, "head_certificate") !== q.saved) {
        other();
        return;
      }
      const input = toInput(m);
      try {
        await api.updateMachine(machine, { ...input, connection: connectionBody(input.connection), cfg: setCfgValue(m.cfg, "head_certificate", q.shown) }, tag);
      } catch (e) {
        // somebody saved the machine between the read and the write
        if (!(e instanceof ApiError) || e.status !== 412) throw e;
        other();
        return;
      }
      setQuestion(null);
      say(t("hc_saved"), "ok");
      onAccepted();
    });

  if (shown === null) return <p className="error">{err(error)}</p>;
  return (
    <div className="warn-box" data-certificate={error.code === "node_certificate_changed" ? "changed" : "unconfirmed"}>
      <p className="error">{err(error)}</p>
      {!admin && <p className="hint">{t("hc_admin")}</p>}
      {admin && !asked && (
        <button disabled={busy} onClick={() => void ask()}>
          {t("hc_accept")}
        </button>
      )}
      {admin && asked && (
        <>
          <p>{asked.address}</p>
          <p>
            {t("hc_compare")} <code data-certificate="shown">{asked.shown}</code>
          </p>
          <p>{t("hc_no_compare")}</p>
          {replaces && (
            <>
              <p className="error" role="alert">
                <strong>{t("hc_changed")}</strong>
              </p>
              <p>
                {t("hc_saved_one")} <code data-certificate="saved">{asked.saved}</code>
              </p>
              <label className="check-row">
                <input type="checkbox" checked={compared} onChange={(e) => setCompared(e.target.checked)} />
                <span>{t("hc_compared")}</span>
              </label>
            </>
          )}
          <div className="form-actions">
            <button className={replaces ? "danger" : "primary"} disabled={busy || (replaces && !compared)} onClick={() => void accept(asked)}>
              {t(replaces ? "hc_replace" : "hc_confirm")}
            </button>
            <button disabled={busy} onClick={() => setQuestion(null)}>
              {t("act_cancel")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
