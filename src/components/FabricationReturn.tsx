// =============================================================================
// EH3D-STUDIO - src/components/FabricationReturn.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The return of a factory and the lots of production of the file. A return is read in the browser first (one of another project is never sent), then checked by the server with the
 * public key of the factory, and imported only when a signature verifies. Each unit is shown with its serial, what was written into it, its tests and its non-conformities.
 * GPL-3.0-or-later. */
import { useEffect, useState } from "react";
import { useApp } from "../context";
import { Badge, Empty, Field } from "./ui";
import { bytesOf } from "./FabricationRecords";
import { writeProblem } from "../services/store";
import type { FabOverview } from "../services/fabrication";
import { MOST_PACKAGE, projectIdOf, publicKeyOf } from "../services/fabricationpackage";
import type { Issue, Lot, PackageClient, Returned } from "../services/fabricationpackage";

export function FabricationReturn({ client, file, overview, canWrite, onImported }: { client: PackageClient; file: string; overview: FabOverview; canWrite: boolean; onImported: () => void }) {
  const { t, err, say } = useApp();
  const [results, setResults] = useState<Uint8Array | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [found, setFound] = useState<Returned | null>(null);
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lots, setLots] = useState<Record<string, Lot> | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const hasLots = overview.branches.some((b) => b.id === "production");

  useEffect(() => {
    if (!hasLots) return;
    let alive = true;
    client.lots(file).then(
      (l) => alive && setLots(l),
      (e) => alive && setFailed(e),
    );
    return () => {
      alive = false;
    };
  }, [client, file, hasLots, overview.tag]);

  const drop = () => {
    setFound(null);
    setReplace(false);
  };
  const run = async (what: () => Promise<void>) => {
    setBusy(true);
    try {
      await what();
    } catch (e) {
      say(writeProblem(e) === "changed" ? t("fab_changed") : err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const chooseResults = (f: File | undefined) =>
    run(async () => {
      drop();
      setResults(null);
      if (!f) return;
      if (f.size > MOST_PACKAGE) return say(t("fres_unreadable"), "error");
      let id: string;
      try {
        id = await projectIdOf(f);
      } catch {
        return say(t("fres_unreadable"), "error");
      }
      // lots of another project are never sent, whatever their signature
      if (id !== overview.project_id) return say(t("fres_other_project"), "error");
      setResults(await bytesOf(f));
    });
  const inspect = () =>
    run(async () => {
      drop();
      setFound(await client.inspect(file, results!, key!));
    });
  const bring = () =>
    run(async () => {
      await client.importResults(file, results!, key!, found!.tag, replace);
      drop();
      setResults(null);
      say(t("fres_imported"), "ok");
      onImported();
    });
  const conflicts = found?.lots.some((l) => l.conflict) === true;

  return (
    <section data-fabrication="return">
      <h4>{t("fres_title")}</h4>
      {canWrite && (
        <fieldset disabled={busy} className="stack">
          <p className="hint">{t("fres_help")}</p>
          <Field label={t("fres_file")}>
            <input
              type="file"
              accept=".eh3d"
              aria-label={t("fres_file")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void chooseResults(f);
              }}
            />
          </Field>
          <Field label={t("fres_key")} hint={t("fres_key_hint")}>
            <input
              type="file"
              accept=".pub"
              aria-label={t("fres_key")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                void f
                  .slice(0, 4096)
                  .text()
                  .then((text) => {
                    const read = publicKeyOf(text);
                    drop();
                    setKey(read === "secret" ? null : read);
                    if (read === "secret") say(t("fpk_secret_key"), "error");
                    else if (read === null) say(t("fpk_not_key"), "error");
                  });
              }}
            />
          </Field>
          <div className="form-actions">
            <button type="button" disabled={!results || !key} onClick={() => void inspect()}>
              {t("fres_check")}
            </button>
          </div>
          {found && (
            <>
              {found.verified !== true && (
                <p className="error" role="alert">
                  {t("fres_unverified")}
                </p>
              )}
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("fres_lot")}</th>
                    <th>{t("fres_units")}</th>
                    <th>{t("fres_failed")}</th>
                    <th>{t("fres_signature")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {found.lots.map((l) => (
                    <tr key={l.lot}>
                      <td>
                        <code>{l.lot}</code>
                      </td>
                      <td>{l.units}</td>
                      <td>{l.failed}</td>
                      <td>{l.signature ?? "-"}</td>
                      <td>
                        {l.present && <Badge tone="ok">{t("fres_present")}</Badge>}
                        {l.conflict && <Badge tone="bad">{t("fres_conflict")}</Badge>}
                        {l.notes.length > 0 && (
                          <ul>
                            {l.notes.map((n, i) => (
                              <li key={i}>{n}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {found.note_warning && <p className="warn">{found.note_warning}</p>}
              {conflicts && (
                <label className="check">
                  <input type="checkbox" data-fabrication="replace" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> {t("fres_replace")}
                </label>
              )}
              {found.verified === true && (
                <div className="form-actions">
                  <button type="button" className="primary" disabled={conflicts && !replace} onClick={() => void bring()}>
                    {t("fres_import")}
                  </button>
                </div>
              )}
            </>
          )}
        </fieldset>
      )}

      <h4>{t("fres_lots")}</h4>
      {failed != null && <p className="error">{err(failed)}</p>}
      {!hasLots && <Empty>{t("fres_no_lots")}</Empty>}
      {hasLots && lots === null && failed === null && <p className="muted">{t("svc_loading")}</p>}
      {Object.entries(lots ?? {}).map(([name, lot]) => (
        <LotView key={name} name={name} lot={lot} />
      ))}
    </section>
  );
}

function issueText(i: Issue): string {
  return [i.code, i.step, i.action, i.note].filter(Boolean).join(" · ");
}

function LotView({ name, lot }: { name: string; lot: Lot }) {
  const { t } = useApp();
  const serials = new Set(lot.units.map((u) => u.serial));
  // a non-conformity of the lot, or of a serial number that has no line of its own, is still shown
  const loose = lot.issues.filter((i) => !i.serial || !serials.has(i.serial));
  return (
    <details data-lot={name}>
      <summary>
        {t("fres_lot")} <code>{name}</code> ({lot.units.length}/{lot.record.quantity})
      </summary>
      <table className="table">
        <thead>
          <tr>
            <th>{t("fres_serial")}</th>
            <th>{t("fres_result")}</th>
            <th>{t("fres_programmed")}</th>
            <th>{t("fres_tests")}</th>
            <th>{t("fres_issues")}</th>
          </tr>
        </thead>
        <tbody>
          {lot.units.map((u) => (
            <tr key={u.serial} data-serial={u.serial}>
              <td>
                <code>{u.serial}</code>
              </td>
              <td>
                <Badge tone={u.result === "pass" ? "ok" : "bad"}>{u.result}</Badge>
              </td>
              <td>
                {(u.programmed ?? []).map((p, i) => (
                  <div key={i}>
                    {p.target}/{p.image} <code title={p.sha256}>{p.sha256.slice(0, 16)}</code> {p.verified ? "✔" : "✘"}
                  </div>
                ))}
              </td>
              <td>
                {(u.test?.steps ?? []).map((s) => (
                  <div key={s.id}>
                    {s.id}: {s.pass ? "✔" : "✘"} {s.value === undefined ? "" : String(s.value)}
                  </div>
                ))}
              </td>
              <td>
                {lot.issues
                  .filter((i) => i.serial === u.serial)
                  .map((i, n) => (
                    <div key={n}>{issueText(i)}</div>
                  ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {loose.length > 0 && (
        <ul>
          {loose.map((i, n) => (
            <li key={n}>
              {i.serial && <code>{i.serial}</code>} {issueText(i)}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
