// =============================================================================
// EH3D-STUDIO - src/pages/Login.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The first screen: the sign-in, or, while the server has no user, the set-up with the code that the server prints on its console. */
import { useEffect, useState } from "react";
import { ApiError } from "../api";
import type { Api } from "../api";
import { Field } from "../components/ui";
import { validName, validPassword } from "../model";
import { LANGS, LANG_NAMES, errorText, text } from "../i18n";
import type { Lang } from "../i18n";

/** A page opened over plain HTTP from another computer sends the password in clear text; on the computer of the server nothing leaves it. */
export function sendsInClear(protocol: string, hostname: string): boolean {
  return protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

export function Login({ api, lang, onLang, onSignedIn }: { api: Api; lang: Lang; onLang: (l: Lang) => void; onSignedIn: (remember: boolean) => void }) {
  const t = (k: Parameters<typeof text>[1], v?: Record<string, string | number>) => text(lang, k, v);
  const [needed, setNeeded] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // off by default: the login lasts until the tab is closed; ticked, the browser keeps it for the next visit
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  // the server said this person signs in with a second step: the field of the code appears
  const [asksCode, setAsksCode] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.setupNeeded().then(setNeeded, (e) => {
      setNeeded(false);
      setError(errorText(lang, e));
    });
  }, [api, lang]);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      if (needed) {
        await api.setup(code.trim(), name.trim(), password);
        // the administrator exists now: trying again only signs in
        setNeeded(false);
      }
      if (asksCode) await api.login(name.trim(), password, remember, otp.trim());
      else await api.login(name.trim(), password, remember);
      onSignedIn(remember);
    } catch (e) {
      if (e instanceof ApiError && e.code === "totp_required") setAsksCode(true);
      else setError(errorText(lang, e));
      setOtp("");
    } finally {
      setBusy(false);
    }
  };
  const ok = needed ? validName(name) && validPassword(password) && code.trim() !== "" : name.trim() !== "" && password !== "" && (!asksCode || otp.trim() !== "");

  return (
    <main className="login">
      <form
        className="login-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok && !busy) void submit();
        }}
      >
        <h1>
          EH3D <span>STUDIO</span>
        </h1>
        <p className="muted">{needed ? t("login_setup_help") : t("login_help")}</p>
        {sendsInClear(window.location.protocol, window.location.hostname) && (
          <p className="error" role="alert">
            {t("login_plain_http")}
          </p>
        )}
        {needed && (
          <Field label={t("login_code")} hint={t("login_code_hint")}>
            <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" inputMode="numeric" />
          </Field>
        )}
        <Field label={t("acc_name")}>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoFocus />
        </Field>
        <Field label={t("acc_password")} hint={needed ? t("password_rule") : undefined}>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={needed ? "new-password" : "current-password"} />
        </Field>
        {asksCode && (
          <Field label={t("tf_code")} hint={t("tf_code_hint")}>
            <input value={otp} onChange={(e) => setOtp(e.target.value)} autoComplete="one-time-code" autoFocus />
          </Field>
        )}
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          {t("login_remember")}
        </label>
        <p className="hint">{t("login_remember_hint")}</p>
        {error && <p className="error">{error}</p>}
        <button className="primary" type="submit" disabled={!ok || busy || needed === null}>
          {needed ? t("login_create") : t("login_signin")}
        </button>
        <select aria-label="language" value={lang} onChange={(e) => onLang(e.target.value as Lang)}>
          {LANGS.map((l) => (
            <option key={l} value={l}>
              {LANG_NAMES[l]}
            </option>
          ))}
        </select>
      </form>
    </main>
  );
}
