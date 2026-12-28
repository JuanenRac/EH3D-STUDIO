// =============================================================================
// EH3D-STUDIO - src/components/ServerSettings.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The settings of the server, drawn from its contract: the groups in the order of the contract, and for each setting its label, help and warning in the language of the person, the value
 * in force, the default, whether a change applies at once or needs a restart, and the control of its type. A setting the server changes while it runs (`PUT /auth/policy`) is edited
 * here by an administrator, and so is one that `PUT /settings/values` writes in `server.cfg` (it waits for a restart, and the page says which are waiting); one that is only set in `server.cfg` is shown with its value and says so; a secret never shows its value. A login that is not an administrator reads the light view of
 * the values in force (`GET /settings/values`, any login, a few KB, with an ETag) and draws them with the texts of the copy kept in Studio, read-only; the page says when the contract
 * hash of the server is not the one of the copy. When neither can be read the copy is shown, read-only, with the reason. A key the copy does not know is drawn too, with the generic
 * control. GPL-3.0-or-later. */
import { useRef, useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import type { TextKey } from "../i18n";
import { EMBEDDED_CONTRACT } from "../services/embeddedcontract";
import { PERSISTENCE_NOTES, SWITCH_NOTES } from "../services/safety";
import {
  LIGHT_POLL_S,
  LightCache,
  canWrite,
  contractText,
  controlKind,
  findSettings,
  groupSettings,
  isChanged,
  isHighRisk,
  isTightenOnly,
  loadSettings,
  needsRestart,
  parseTyped,
  readContract,
  readLight,
  sameValue,
  shownValue,
  tightenCeiling,
  unitText,
  unlistedSettings,
  valueOf,
  writeSetting,
} from "../services/settingscontract";
import type { LoadedContract, Setting, SettingsContract } from "../services/settingscontract";
import { Badge, Card } from "./ui";
import { MachineSettings } from "./MachineSettings";
import { AccountProofAsk } from "./AccountProofAsk";
import { asksForPerson } from "./ProofGate";
import type { AccountProof } from "../types";

interface Notice {
  kind: "ok" | "error";
  text: string;
}

/** A change waiting for the person: a risky one is asked before it is sent, and a value looser than recommended is asked when the server says so. */
interface Pending {
  setting: Setting;
  value: unknown;
  /** `risk`: the warning of the setting; `weak`: the server asked for `confirm_weak`; `account`: the server asks again for the password of the login. */
  why: "risk" | "weak" | "account";
}

export function ServerSettings({ embedded = EMBEDDED_CONTRACT }: { embedded?: SettingsContract }) {
  const { t, err, say, lang, session } = useApp();
  const sv = useServices();
  // the last light answer and its ETag, kept between the rounds; another login forgets it
  const cache = useRef(new LightCache());
  const role = useRef<string>(sv.who.role);
  // the full contract (an administrator) is read once and when asked; the light view is cheap (an answer with the same ETag is a few bytes), so a login that reads it asks again by itself
  const pollS = sv.who.role === "admin" ? 0 : LIGHT_POLL_S;
  const loaded = usePolled<LoadedContract>(
    async () => {
      if (role.current !== sv.who.role) {
        role.current = sv.who.role;
        cache.current.clear();
      }
      const read = await loadSettings(sv.who.role, { full: () => readContract(sv.http), light: (etag) => readLight(sv.http, etag) }, embedded, cache.current);
      return read.loaded;
    },
    pollS,
    [sv.who.role],
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notices, setNotices] = useState<Record<string, Notice>>({});
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [changedOnly, setChangedOnly] = useState(false);

  const data = loaded.data;
  const live = data?.source === "live";
  const shows = data?.source === "live" || data?.source === "light"; // the values in force are there
  const secretKeys = new Set(data?.secretKeys ?? []);
  const hiddenKeys = new Set(data?.hidden ?? []);
  const truncatedKeys = new Set(data?.truncated ?? []);
  const known = new Set(embedded.settings.map((s) => s.key));
  const label = (s: Setting) => contractText(s.label, lang) || s.key;

  const note = (key: string, n: Notice | null) =>
    setNotices((all) => {
      const next = { ...all };
      if (n) next[key] = n;
      else delete next[key];
      return next;
    });

  /** Sends one change by the route the contract names; a refusal is said with the text of its code. */
  const send = async (s: Setting, value: unknown, confirmWeak: boolean, proof?: AccountProof) => {
    setBusy(s.key);
    try {
      const answer = await writeSetting(sv.http, s, value, confirmWeak, proof);
      setPending(null);
      setDrafts((d) => {
        const next = { ...d };
        delete next[s.key];
        return next;
      });
      const restart = needsRestart(s, answer);
      note(s.key, { kind: "ok", text: t(restart ? "ssc_saved_restart" : "ssc_saved") });
      loaded.reload();
    } catch (e) {
      if (e instanceof ApiError && e.code === "weak_confirm_required") {
        setPending({ setting: s, value, why: "weak" });
      } else if (asksForPerson(e) && !session.is_token) {
        // the change lowers the security: the person proves who they are and the same change is sent again
        setPending({ setting: s, value, why: "account" });
      } else if (proof && e instanceof ApiError && ["wrong_password", "totp_invalid", "totp_used", "throttled"].includes(e.code)) {
        say(err(e), "error");
        setPending(null);
        note(s.key, { kind: "error", text: err(e) });
        say(err(e), "error");
      }
    } finally {
      setBusy(null);
    }
  };

  /** A change a person asked for: a risky setting is asked first (and then sent with the confirmation the server may want); the rest goes straight. */
  const ask = (s: Setting, value: unknown) => {
    note(s.key, null);
    if ((s.key === "backup_enabled" || s.key === "tokens_manage_accounts") && value === true && !session.is_token) setPending({ setting: s, value, why: "account" });
    else if (isHighRisk(s)) setPending({ setting: s, value, why: "risk" });
    else void send(s, value, false);
  };

  const control = (s: Setting) => {
    const current = valueOf(s, data?.values ?? {});
    const kind = controlKind(s);
    const editable = live && canWrite(sv.who, s, data?.values);
    const draft = drafts[s.key];
    // what the file already holds and the server does not run yet is what a change starts from
    const held = data?.pending && Object.prototype.hasOwnProperty.call(data.pending, s.key) ? data.pending[s.key] : current;
    const shown = draft ?? (kind === "list" ? shownValue(held) : shownValue(held ?? s.default));
    // a limit that a client may only lower: nothing above the lower of the value that runs and the one waiting in the file is accepted
    const ceiling = tightenCeiling(s, data?.values ?? {}, data?.pending ?? {});
    const typed = draft !== undefined ? parseTyped(s, draft, ceiling) : null;
    const problem = typed && !typed.ok ? typed.problem : null;
    // the default of such a limit is offered only when it is not above the one in force: raising it is done in server.cfg
    const restore = editable && held !== undefined && !sameValue(held, s.default) && s.default !== null && (ceiling === null || typeof s.default !== "number" || s.default <= ceiling);

    if (s.secret) return <span className="muted">{t("ssc_secret")}</span>;
    if (!editable) {
      if (s.write.via === "file") return <span className="hint">{t("ssc_in_file")}</span>;
      if (live && s.write.via === "api" && data?.values.settings_write === false) return <span className="hint">{t("ssc_write_off")}</span>;
      return null;
    }
    return (
      <span className="row-actions">
        {kind === "switch" && (
          <label className="check">
            <input
              type="checkbox"
              role="switch"
              aria-label={s.key}
              disabled={busy === s.key}
              checked={(held ?? s.default) === true}
              onChange={(e) => ask(s, e.target.checked)}
            />
            {t((held ?? s.default) === true ? "srv_on" : "srv_off")}
          </label>
        )}
        {(kind === "number" || kind === "text" || kind === "list") && (
          <>
            <input
              aria-label={s.key}
              inputMode={kind === "number" ? "numeric" : undefined}
              size={kind === "number" ? 8 : 24}
              value={shown}
              aria-invalid={problem !== null}
              onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}
            />
            {s.unit && <span className="hint">{unitText(s.unit)}</span>}
            <button disabled={busy === s.key || typed === null || !typed.ok || sameValue(typed.value, held)} onClick={() => typed && typed.ok && ask(s, typed.value)}>
              {t("act_save")}
            </button>
          </>
        )}
        {kind === "select" && (
          <>
            <select aria-label={s.key} value={shown} onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}>
              {(s.values ?? []).map((v) => (
                <option key={String(v)} value={String(v)}>
                  {String(v)}
                </option>
              ))}
            </select>
            <button disabled={busy === s.key || typed === null || !typed.ok || sameValue(typed.value, held)} onClick={() => typed && typed.ok && ask(s, typed.value)}>
              {t("act_save")}
            </button>
          </>
        )}
        {restore && (
          <button disabled={busy === s.key} onClick={() => ask(s, s.default)}>
            {t("ssc_restore")}
          </button>
        )}
      </span>
    );
  };

  const row = (s: Setting) => {
    const current = valueOf(s, data?.values ?? {});
    const kind = controlKind(s);
    const extra: TextKey | undefined = PERSISTENCE_NOTES[s.key] ?? SWITCH_NOTES[s.key];
    const draft = drafts[s.key];
    const ceiling = tightenCeiling(s, data?.values ?? {}, data?.pending ?? {});
    const typed = draft !== undefined ? parseTyped(s, draft, ceiling) : null;
    const notice = notices[s.key];
    const warn = contractText(s.warning, lang);
    return (
      <tr key={s.key} data-setting={s.key}>
        <td>
          <strong>{label(s)}</strong> <code>{s.key}</code>
          <div className="hint">{contractText(s.help, lang)}</div>
          {(isHighRisk(s) || s.apply === "restart") && warn && <div className="hint">{warn}</div>}
          {extra && <div className="hint">{t(extra)}</div>}
          {kind === "number" && typeof s.min === "number" && typeof s.max === "number" && (
            <div className="hint">
              {s.min}–{s.max}
              {s.unit ? ` ${unitText(s.unit)}` : ""}
            </div>
          )}
          {kind === "list" && <div className="hint">{t("ssc_list_hint")}</div>}
          {shows && isTightenOnly(s) && ceiling !== null && (
            <div className="hint" data-tighten={s.key}>
              {t("ssc_tighten_hint", { min: s.min ?? "", max: ceiling })}
            </div>
          )}
          {typed && !typed.ok && typed.problem === "number" && (
            <div role="alert" className="error">
              {t("ssc_bad_number", { min: s.min ?? "", max: s.max ?? "" })}
            </div>
          )}
          {typed && !typed.ok && typed.problem === "stricter" && (
            <div role="alert" className="error">
              {t("ssc_bad_stricter", { min: s.min ?? "", max: ceiling ?? "" })}
            </div>
          )}
          {typed && !typed.ok && typed.problem === "text" && (
            <div role="alert" className="error">
              {t("ssc_bad_text", { n: s.max_length ?? 0 })}
            </div>
          )}
          {notice && (
            <div role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "error" : "hint"}>
              {notice.text}
            </div>
          )}
        </td>
        <td>
          {s.secret || secretKeys.has(s.key) ? (
            <span className="muted">●●●</span>
          ) : hiddenKeys.has(s.key) ? (
            <span className="muted">{t("ssc_hidden")}</span>
          ) : current === undefined ? (
            <span className="muted">-</span>
          ) : typeof current === "boolean" ? (
            <Badge tone={current ? "ok" : "dim"}>{t(current ? "srv_on" : "srv_off")}</Badge>
          ) : (
            <code>{(shownValue(current) || "-") + (truncatedKeys.has(s.key) ? "…" : "")}</code>
          )}
          {!s.secret && data?.pending && Object.prototype.hasOwnProperty.call(data.pending, s.key) && (
            <div className="warn" data-pending={s.key}>
              {t("ssc_pending", { value: shownValue(data.pending[s.key]) || "-" })}
            </div>
          )}
          {!s.secret && s.default !== null && (
            <div className="hint">
              {t("srv_default")}: <code>{typeof s.default === "boolean" ? t(s.default ? "srv_on" : "srv_off") : shownValue(s.default) || "-"}</code>
            </div>
          )}
        </td>
        <td>
          {s.write.via !== "none" && <Badge tone={s.apply === "restart" ? "wait" : "ok"}>{t(s.apply === "restart" ? "ssc_apply_restart" : "ssc_apply_now")}</Badge>}
          {isHighRisk(s) && <Badge tone="bad">▲ {t("ssc_risk_high")}</Badge>}
          {shows && !known.has(s.key) && <Badge tone="dim">{t("ssc_unknown")}</Badge>}
        </td>
        <td>{control(s)}</td>
      </tr>
    );
  };

  const all = data ? groupSettings(data.contract) : [];
  const filtering = query.trim() !== "" || (changedOnly && shows);
  const groups = filtering ? findSettings(all, query, lang, changedOnly && shows ? (s) => isChanged(s, data?.values ?? {}, data?.pending ?? {}) : undefined) : all;
  const count = (list: typeof all) => list.reduce((n, g) => n + g.settings.length, 0);
  const unlisted = data && shows ? unlistedSettings(data.contract, data.values, [...(data.secretKeys ?? []), ...(data.hidden ?? [])]) : [];
  const confirmText = pending ? (pending.why === "weak" ? t("sec_weak_confirm") : t("ssc_confirm_risk", { key: pending.setting.key, warning: contractText(pending.setting.warning, lang) })) : "";

  return (
    <Card title={t("srv_settings")} wide actions={<button onClick={loaded.reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("ssc_help")}</p>
      {data === null && <p className="muted">{t("svc_loading")}</p>}
      {data && live && <p className="hint">{t("ssc_live", { v: data.serverVersion ?? "-" })}</p>}
      {data && data.source === "light" && <p className="hint">{t("ssc_light", { v: data.serverVersion ?? "-" })}</p>}
      {data && data.source === "embedded" && (
        <p role="alert" className="warn">
          {t("ssc_embedded", { why: data.why ?? "" })}
        </p>
      )}
      {data && shows && data.hash === "differs" && (
        <p role="alert" className="warn">
          {t("ssc_hash_differs")}
        </p>
      )}
      {data && live && sv.who.role !== "admin" && <p className="hint">{t("ssc_readonly_role")}</p>}
      {Object.keys(data?.pending ?? {}).length > 0 && (
        <p role="status" className="warn">
          {t("ssc_restart_needed", { keys: Object.keys(data?.pending ?? {}).join(", ") })}
        </p>
      )}
      {pending && pending.why === "account" && (
        <AccountProofAsk
          what={`${pending.setting.key} = ${shownValue(pending.value)}`}
          warning={contractText(pending.setting.warning, lang)}
          busy={busy !== null}
          onSend={(proof) => void send(pending.setting, pending.value, true, proof)}
          onCancel={() => setPending(null)}
        />
      )}
      {pending && pending.why !== "account" && (
        <p role="alert" className="warn">
          {confirmText} <code>{`${pending.setting.key} = ${shownValue(pending.value) || "-"}`}</code>{" "}
          <button disabled={busy !== null} onClick={() => void send(pending.setting, pending.value, pending.why === "weak" || pending.setting.confirm_when_looser)}>
            {t("act_confirm")}
          </button>{" "}
          <button onClick={() => setPending(null)}>{t("act_cancel")}</button>
        </p>
      )}
      {data && (
        <div className="filters" role="search">
          <label>
            {t("ssc_search")}
            <input type="search" value={query} maxLength={80} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {shows && (
            <label className="check">
              <input type="checkbox" checked={changedOnly} onChange={(e) => setChangedOnly(e.target.checked)} />
              {t("ssc_changed_only")}
            </label>
          )}
          {filtering && (
            <span className="hint" role="status">
              {t("ssc_found", { n: count(groups), total: count(all) })}
            </span>
          )}
        </div>
      )}
      {groups.map((g) => (
        <section key={g.id} data-group={g.id}>
          <h4>{contractText(g.label, lang) || g.id}</h4>
          <table className="table">
            <thead>
              <tr>
                <th>{t("srv_key")}</th>
                <th>{t("srv_in_force")}</th>
                <th>{t("up_status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>{g.settings.map(row)}</tbody>
          </table>
        </section>
      ))}
      {unlisted.length > 0 && !filtering && (
        <section data-group="other">
          <h4>{t("ssc_other")}</h4>
          <table className="table">
            <tbody>{unlisted.map(row)}</tbody>
          </table>
        </section>
      )}
      {data && !changedOnly && <MachineSettings section={data.contract.machine_settings ?? embedded.machine_settings} query={query} />}
    </Card>
  );
}

export default ServerSettings;
