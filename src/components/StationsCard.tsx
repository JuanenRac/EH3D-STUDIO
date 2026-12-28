/* EH3D-STUDIO - the stations of the server (`/auth/stations`, docs/AUTH.md of EH3D-SERVER): whether this computer signs in as one, and, for an administrator, the list, a new
 * station and its removal. The key of a new station is shown once; registering "this computer" keeps it in this browser (src/stationkey.ts) so the next sign-in sends it.
 * Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
 * GPL-3.0-or-later - see LICENSE
 */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { Card, DangerButton, Empty } from "./ui";
import { useServices } from "../services/context";
import { useProofGate } from "./ProofGate";
import type { AccountProof } from "../types";
import { whenText } from "../services/format";
import { copyText } from "../clipboard";
import { clearStationKey, readStationKey, saveStationKey } from "../stationkey";

export function StationsCard({ admin }: { admin: boolean }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const list = usePolled(() => (admin ? sv.auth.stations() : Promise.resolve(null)), 0, [admin]);
  const [mine, setMine] = useState(() => readStationKey() !== null);
  const [name, setName] = useState("");
  const [app, setApp] = useState("studio");
  const [here, setHere] = useState(true);
  // off by default: it lets in whoever holds the key of the station and knows a password
  const [noCode, setNoCode] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  const gate = useProofGate();

  const addNow = async (proof?: AccountProof) => {
      const r = await sv.auth.addStation(name.trim(), app.trim(), noCode, proof);
      setName("");
      setNoCode(false);
      if (here && saveStationKey(r.key)) {
        setMine(true);
        setShown(null);
        say(t("pst_saved_here"), "ok");
      } else setShown(r.key);
      list.reload();
  };
  const add = () => {
    // a station that signs in without the code takes the second step off whoever uses it: the server asks for the person again
    if (noCode) gate.ask({ what: `${t("pst_add")}: ${name.trim()}`, warning: t("acc_proof_warn"), send: addNow, done: () => undefined });
    else void addNow().catch((e) => say(err(e), "error"));
  };
  const withoutCode = (id: string, on: boolean) => {
    let closed = 0;
    const send = async (proof?: AccountProof) => {
      closed = (await sv.auth.setStationWithoutCode(id, on, proof))?.closed ?? 0;
    };
    const done = () => {
      say(!on && closed ? t("pst_closed", { n: closed }) : t("up_state_done"), "ok");
      list.reload();
    };
    if (on) gate.ask({ what: `${t("pst_without_code")}: ${id}`, warning: t("acc_proof_warn"), send, done });
    else void send().then(done, (e) => say(err(e), "error"));
  };
  const remove = async (id: string) => {
    try {
      await sv.auth.deleteStation(id);
      say(t("up_state_done"), "ok");
      list.reload();
    } catch (e) {
      say(err(e), "error");
    }
  };
  const forget = () => {
    clearStationKey();
    setMine(false);
    say(t("up_state_done"), "ok");
  };
  const keep = () => {
    if (saveStationKey(pasted)) {
      setPasted("");
      setMine(true);
      say(t("pst_saved_here"), "ok");
    } else say(t("pst_bad_key"), "error");
  };

  return (
    <Card title={t("pst_title")} wide actions={admin ? <button onClick={list.reload}>{t("act_refresh")}</button> : undefined}>
      <p className="hint">{t("pst_help")}</p>
      <dl className="facts">
        <dt>{t("pst_this_computer")}</dt>
        <dd>{mine ? t("pst_is_station") : t("pst_not_station")}</dd>
      </dl>
      {mine ? (
        <div className="form-actions">
          <DangerButton label={t("pst_forget")} onConfirm={forget} />
        </div>
      ) : (
        <div className="form-actions">
          <input aria-label={t("pst_paste")} placeholder={t("pst_paste")} value={pasted} onChange={(e) => setPasted(e.target.value)} />
          <button disabled={!pasted.trim()} onClick={keep}>
            {t("pst_keep")}
          </button>
        </div>
      )}
      {admin && (
        <>
          {list.error != null && <p className="error">{err(list.error)}</p>}
          {list.data === null && list.error == null && <p className="muted">{t("svc_loading")}</p>}
          {list.data && list.data.length === 0 && <Empty>{t("pst_none")}</Empty>}
          {list.data && list.data.length > 0 && (
            <table className="table">
              <thead>
                <tr>
                  <th>{t("acc_name")}</th>
                  <th>{t("pj_app")}</th>
                  <th>{t("acc_created")}</th>
                  <th>{t("pst_without_code")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.data.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>
                      <code>{s.app}</code>
                    </td>
                    <td>{whenText(s.created)}</td>
                    <td>
                      {s.login_without_code === undefined ? (
                        <span className="muted">-</span>
                      ) : s.login_without_code ? (
                        <button onClick={() => withoutCode(s.id, false)}>{t("pst_ask_code")}</button>
                      ) : (
                        <DangerButton label={t("pst_skip_code")} onConfirm={() => withoutCode(s.id, true)} />
                      )}
                    </td>
                    <td>
                      <DangerButton label={t("act_delete")} onConfirm={() => void remove(s.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="form-actions">
            <input aria-label={t("acc_name")} placeholder={t("acc_name")} value={name} onChange={(e) => setName(e.target.value)} />
            <input aria-label={t("pj_app")} value={app} onChange={(e) => setApp(e.target.value)} size={10} />
            <label>
              <input type="checkbox" checked={here} onChange={(e) => setHere(e.target.checked)} /> {t("pst_here")}
            </label>
            <label>
              <input type="checkbox" checked={noCode} onChange={(e) => setNoCode(e.target.checked)} /> {t("pst_without_code")}
            </label>
            <button disabled={!name.trim() || !app.trim() || gate.open} onClick={add}>
              {t("pst_add")}
            </button>
          </div>
          <p className="hint">{t("pst_code_warning")}</p>
          {gate.question}
          {shown && (
            <div className="notice">
              <p>{t("pst_key_once")}</p>
              <code>{shown}</code> <button onClick={() => void copyText(shown).then((ok) => say(t(ok ? "act_copied" : "act_copy_failed"), ok ? "ok" : "error"))}>{t("act_copy")}</button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
