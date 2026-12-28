// =============================================================================
// EH3D-STUDIO - src/components/FabricationPackage.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The package for a factory, in three steps: what goes (a profile the person can change, the sources only with their own boxes), the list the server says will leave, and the
 * signature, made outside the browser with `eh3d-project sign-request`. Without a signature of this export nothing is downloaded. The secret key is never asked for. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp } from "../context";
import { Badge, Field } from "./ui";
import { saveFile } from "./SystemCards";
import { sendsInClear } from "../pages/Login";
import { bytesText } from "../services/store";
import { isCopyleftWarning } from "../services/fabrication";
import type { FabOverview } from "../services/fabrication";
import {
  BRANCH_PASSWORD_MIN,
  SOURCE_WORDS,
  SUITE_PROFILES,
  asksForThisProject,
  choosableBranches,
  encryptableBranches,
  exportBody,
  publicKeyOf,
  signCommand,
  signedFor,
  takenByProfile,
} from "../services/fabricationpackage";
import type { ExportBody, PackageClient, PackagePlan, Prepared, ProfileInfo, SourceWord } from "../services/fabricationpackage";

export function FabricationPackage({ client, file, overview, canWrite, admin }: { client: PackageClient; file: string; overview: FabOverview; canWrite: boolean; admin: boolean }) {
  const { t, err, say } = useApp();
  const profiles = overview.profiles?.length ? overview.profiles : SUITE_PROFILES;
  // the sources and every branch of the developer profile are for an administrator
  const offered = profiles.filter((p) => admin || p.profile !== "developer");
  const ids = overview.branches.map((b) => b.id);
  const takenBy = (p: ProfileInfo) => new Set(choosableBranches(ids).filter((id) => takenByProfile(p, id)));
  const [profile, setProfile] = useState<ProfileInfo>(offered.find((p) => p.profile === "ems") ?? offered[0]);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => takenBy(profile));
  const [sources, setSources] = useState<ReadonlySet<SourceWord>>(new Set<SourceWord>());
  const [revision, setRevision] = useState("");
  const [plan, setPlan] = useState<{ body: ExportBody; view: PackagePlan } | null>(null);
  const [read, setRead] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [prepared, setPrepared] = useState<{ prepared: Prepared; text: string } | null>(null);
  const [signed, setSigned] = useState<{ export_id: string; signature: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inClear = sendsInClear(window.location.protocol, window.location.hostname);

  /** Anything changed in what goes drops what was worked out from it. */
  const start = () => {
    setPlan(null);
    setRead(false);
    setPrepared(null);
    setSigned(null);
    setPasswords({});
  };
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
  const check = () =>
    run(async () => {
      start();
      const body = exportBody(profile, ids, chosen, sources, revision);
      setPlan({ body, view: await client.plan(file, body) });
    });
  const prepare = () =>
    run(async () => {
      const encrypt = Object.fromEntries(Object.entries(passwords).filter(([, v]) => v !== ""));
      // a password is kept no longer than the request that carries it
      setPasswords({});
      setSigned(null);
      const answer = await client.prepare(file, plan!.body, key!, encrypt);
      if (!asksForThisProject(answer.prepared, overview.project_id, key!)) {
        say(t("fpk_wrong_request"), "error");
        return;
      }
      setPrepared(answer);
    });
  const sign = () =>
    run(async () => {
      const answer = await client.sign(signed!);
      saveFile(new Blob([answer.bytes as unknown as BlobPart], { type: "application/zip" }), answer.name ?? `${file.replace(/\.eh3d$/i, "")}-${profile.profile}.eh3d`);
      setPrepared(null);
      setSigned(null);
      say(t("fpk_done"), "ok");
    });
  const readText = (f: File | undefined, then: (text: string) => void) => {
    if (f) void f.slice(0, 4096).text().then(then);
  };
  const short = Object.values(passwords).some((v) => v !== "" && v.length < BRANCH_PASSWORD_MIN);
  const warnings = prepared?.prepared.warnings ?? plan?.view.warnings ?? [];

  return (
    <section data-fabrication="package">
      <h4>{t("fpk_title")}</h4>
      <p className="hint">{t("fpk_help")}</p>
      <fieldset disabled={busy} className="stack">
        <Field label={t("fpk_profile")}>
          <select
            aria-label={t("fpk_profile")}
            value={profile.profile}
            onChange={(e) => {
              const next = offered.find((p) => p.profile === e.target.value)!;
              start();
              setProfile(next);
              setChosen(takenBy(next));
              setSources(new Set<SourceWord>());
            }}
          >
            {offered.map((p) => (
              <option key={p.profile} value={p.profile}>
                {p.profile}
              </option>
            ))}
          </select>
        </Field>
        <p>{t("fpk_branches")}</p>
        {choosableBranches(ids).map((id) => (
          <label key={id} className="check">
            <input
              type="checkbox"
              data-branch={id}
              checked={chosen.has(id)}
              onChange={(e) => {
                start();
                setChosen(new Set(e.target.checked ? [...chosen, id] : [...chosen].filter((x) => x !== id)));
              }}
            />{" "}
            <code>{id}</code>
          </label>
        ))}
        {admin && (
          <>
            <p className="warn">{t("fpk_sources_warning")}</p>
            {SOURCE_WORDS.map((w) => (
              <label key={w} className="check">
                <input
                  type="checkbox"
                  data-source={w}
                  checked={sources.has(w)}
                  onChange={(e) => {
                    start();
                    setSources(new Set(e.target.checked ? [...sources, w] : [...sources].filter((x) => x !== w)));
                  }}
                />{" "}
                {t("fpk_source", { name: w })}
              </label>
            ))}
          </>
        )}
        <Field label={t("fpk_revision")}>
          <input
            aria-label={t("fpk_revision")}
            value={revision}
            maxLength={200}
            onChange={(e) => {
              start();
              setRevision(e.target.value);
            }}
          />
        </Field>
        <div className="form-actions">
          <button type="button" onClick={() => void check()}>
            {t("fpk_check")}
          </button>
        </div>

        {plan && (
          <>
            <p>{t("fpk_leaves", { n: (prepared?.prepared.files ?? plan.view.files).length })}</p>
            <ul data-fabrication="files">
              {(prepared?.prepared.files ?? plan.view.files).map((f) => (
                <li key={f.name}>
                  <code>{f.name}</code> {bytesText(f.size)}
                </li>
              ))}
            </ul>
            {plan.view.left_out.length > 0 && (
              <p>
                {t("fpk_stays")} <code>{plan.view.left_out.join(", ")}</code>
              </p>
            )}
            {warnings.length > 0 && (
              <>
                <p>
                  <Badge tone="wait">{t("fpk_warnings")}</Badge> {warnings.some(isCopyleftWarning) && t("fab_copyleft")}
                </p>
                <ul className="warn">
                  {warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </>
            )}
            <label className="check">
              <input type="checkbox" data-fabrication="read" checked={read} onChange={(e) => setRead(e.target.checked)} /> {t("fpk_read")}
            </label>
          </>
        )}

        {plan && read && canWrite && (
          <>
            <Field label={t("fpk_key")} hint={t("fpk_key_hint")}>
              <input
                type="file"
                accept=".pub"
                aria-label={t("fpk_key")}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  readText(f, (text) => {
                    const found = publicKeyOf(text);
                    setPrepared(null);
                    setSigned(null);
                    setKey(found === "secret" ? null : found);
                    if (found === "secret") say(t("fpk_secret_key"), "error");
                    else if (found === null) say(t("fpk_not_key"), "error");
                  });
                }}
              />
            </Field>
            {key && (
              <p>
                <code>{key}</code>
              </p>
            )}
            {inClear ? (
              <p className="hint">{t("fpk_encrypt_clear")}</p>
            ) : (
              encryptableBranches(ids, plan.view).map((id) => (
                <Field key={id} label={t("fpk_password", { name: id })} hint={t("fpk_password_hint", { n: BRANCH_PASSWORD_MIN })}>
                  <input type="password" autoComplete="new-password" data-encrypt={id} value={passwords[id] ?? ""} onChange={(e) => setPasswords({ ...passwords, [id]: e.target.value })} />
                </Field>
              ))
            )}
            <div className="form-actions">
              <button type="button" disabled={!key || short} onClick={() => void prepare()}>
                {t("fpk_prepare")}
              </button>
            </div>
          </>
        )}

        {prepared && (
          <div className="notice">
            <p>{t("fpk_sign_help", { minutes: Math.floor(prepared.prepared.expires_s / 60) })}</p>
            <button type="button" onClick={() => saveFile(new Blob([prepared.text], { type: "application/json" }), "prepare.json")}>
              {t("fpk_save_request")}
            </button>
            <pre>
              <code>{signCommand(file)}</code>
            </pre>
            <Field label={t("fpk_signature")}>
              <input
                type="file"
                accept=".json"
                aria-label={t("fpk_signature")}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  readText(f, (text) => {
                    const found = signedFor(text, prepared.prepared.export_id);
                    setSigned(found);
                    if (!found) say(t("fpk_bad_signature_file"), "error");
                  });
                }}
              />
            </Field>
            <div className="form-actions">
              <button type="button" className="primary" disabled={!signed} onClick={() => void sign()}>
                {t("fpk_download")}
              </button>
            </div>
          </div>
        )}
      </fieldset>
    </section>
  );
}
