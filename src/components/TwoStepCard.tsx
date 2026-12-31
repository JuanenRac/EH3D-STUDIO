// =============================================================================
// EH3D-STUDIO - src/components/TwoStepCard.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The two-step sign-in of the person (an authenticator app and one-time recovery codes), off until they turn it on. The password, the code, the secret and the recovery
 * codes live only in the fields of this card while it is open; nothing of them is kept in the browser. A server without these routes shows no card. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { PairingCode } from "./PairingCode";
import { Badge, Card, DangerButton, Field, ReadError } from "./ui";
import { notOffered } from "../api";
import type { TotpSetup } from "../types";

export function TwoStepCard() {
  const { api, t, err, say } = useApp();
  const { data, error, reload } = usePolled(() => api.totpStatus(), 0);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) {
    return error == null || notOffered(error) ? null : (
      <Card title={t("tf_title")}>
        <ReadError error={error} retry={reload} />
      </Card>
    );
  }

  const forget = () => {
    setPassword("");
    setCode("");
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      reload();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const begin = () =>
    run(async () => {
      setSetup(await api.totpSetup(password));
      forget();
    });
  const confirm = () =>
    run(async () => {
      const made = await api.totpEnable(code.trim());
      setSetup(null);
      forget();
      setCodes(made.recovery_codes);
    });
  const off = () =>
    run(async () => {
      await api.totpDisable(password, code.trim());
      forget();
      say(t("tf_turned_off"), "ok");
    });
  const renew = () =>
    run(async () => {
      const made = await api.totpRecoveryCodes(password, code.trim());
      forget();
      setCodes(made.recovery_codes);
    });

  const passwordField = (
    <Field label={t("acc_password")}>
      <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    </Field>
  );
  const codeField = (label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
    </Field>
  );

  return (
    <Card title={t("tf_title")}>
      <p>
        <Badge tone={data.enabled ? "ok" : "wait"}>{data.enabled ? t("tf_on", { n: data.recovery_left }) : t("tf_off")}</Badge>
      </p>
      {codes !== null ? (
        <>
          <h4>{t("tf_codes_title")}</h4>
          <p className="hint">{t("tf_codes_help")}</p>
          <pre data-testid="recovery-codes">{codes.join("\n")}</pre>
          <button className="primary" onClick={() => setCodes(null)}>
            {t("tf_codes_saved")}
          </button>
        </>
      ) : setup !== null ? (
        <>
          <p className="hint">{t("tf_scan")}</p>
          <PairingCode text={setup.uri} label={t("tf_qr")} />
          <p>
            {t("tf_secret")} <code>{setup.secret}</code>
          </p>
          <div className="form-grid">{codeField(t("tf_code"))}</div>
          <div className="form-actions">
            <button className="primary" disabled={busy || code.trim() === ""} onClick={() => void confirm()}>
              {t("tf_confirm")}
            </button>
            <button
              onClick={() => {
                setSetup(null);
                forget();
              }}
            >
              {t("tf_cancel")}
            </button>
          </div>
        </>
      ) : !data.enabled ? (
        <>
          <p className="hint">{t("tf_help")}</p>
          <div className="form-grid">{passwordField}</div>
          <div className="form-actions">
            <button className="primary" disabled={busy || password === ""} onClick={() => void begin()}>
              {t("tf_turn_on")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="hint">{t("tf_change_help")}</p>
          <div className="form-grid">
            {passwordField}
            {codeField(t("tf_code"), t("tf_code_hint"))}
          </div>
          <div className="form-actions">
            <button disabled={busy || password === "" || code.trim() === ""} onClick={() => void renew()}>
              {t("tf_new_codes")}
            </button>
            <DangerButton label={t("tf_turn_off")} disabled={busy || password === "" || code.trim() === ""} onConfirm={() => void off()} />
          </div>
        </>
      )}
    </Card>
  );
}
