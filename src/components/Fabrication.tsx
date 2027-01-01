// =============================================================================
// EH3D-STUDIO - src/components/Fabrication.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* Fabrication, in Design and factory: the branches `code`, `firmware`, `assembly`, `test` and `product` of an `.eh3d` file of the chosen project (docs/FABRICATION.md of EH3D-SERVER). A person chooses or makes the
 * file, edits the record and its files, and saves; an irreversible step is listed and confirmed by a person before it is written into the file. Nothing is built, programmed or run from
 * here, and no secret key is ever asked for: the package for a factory (FabricationPackage) is signed outside the browser, and the return of a factory (FabricationReturn) is checked with its
 * public key. GPL-3.0-or-later. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import { Badge, Card, Empty } from "./ui";
import { CodeEditor, FirmwareEditor, UnreadableFields, bytesOf } from "./FabricationRecords";
import type { EditorProps } from "./FabricationRecords";
import { AssemblyEditor, ProductEditor, TestEditor } from "./FabricationFactory";
import { FabricationPackage } from "./FabricationPackage";
import { FabricationReturn } from "./FabricationReturn";
import { PackageClient } from "../services/fabricationpackage";
import {
  FabricationClient,
  INVENTORY_BRANCHES,
  INVENTORY_FILE,
  emptyRecord,
  filesAfter,
  inventoryComponents,
  irreversibleSteps,
  isCopyleftWarning,
  recordProblems,
} from "../services/fabrication";
import type { FabBranch, FabBranchView, FabOverview, FabRecord } from "../services/fabrication";
import { bytesText, validFileName, writeProblem } from "../services/store";
import type { TextKey } from "../i18n";
import { holdUnsaved } from "../unsaved";

const BRANCHES: FabBranch[] = ["code", "firmware", "assembly", "test", "product"];
const EDITORS: Record<FabBranch, (props: EditorProps) => JSX.Element> = { code: CodeEditor, firmware: FirmwareEditor, assembly: AssemblyEditor, test: TestEditor, product: ProductEditor };

export function Fabrication({ app, project }: { app: string; project: string }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const client = useMemo(() => new FabricationClient(sv.http, app, project), [sv.http, app, project]);
  const [files, setFiles] = useState<string[] | null>(null);
  const [file, setFile] = useState("");
  const [newFile, setNewFile] = useState("");
  const [overview, setOverview] = useState<FabOverview | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [branch, setBranch] = useState<FabBranch>("code");
  const canWrite = sv.allowed("projects.write");
  const packages = useMemo(() => new PackageClient(sv.http, app, project), [sv.http, app, project]);
  // a new number reads the file again, after an import changed it
  const [version, setVersion] = useState(0);
  // whether the open branch has edits that are not saved, and what waits for the person to drop them
  const unsaved = useRef(false);
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  const onUnsaved = useCallback((is: boolean) => {
    unsaved.current = is;
    if (!is) setLeaving(null);
  }, []);
  const leave = (go: () => void) => (unsaved.current ? setLeaving({ go }) : go());

  useEffect(() => {
    let alive = true;
    sv.store(app)
      .files(project)
      .then(
        (list) => {
          if (!alive) return;
          const names = list.map((f) => f.name).filter((n) => n.toLowerCase().endsWith(".eh3d"));
          setFiles(names);
          setFile((now) => now || (names[0] ?? ""));
        },
        (e) => {
          if (!alive) return;
          setFiles([]);
          setFailed(e);
        },
      );
    return () => {
      alive = false;
    };
  }, [sv, app, project]);

  // another file: what was shown of the last one is dropped
  useEffect(() => setOverview(null), [client, file]);

  useEffect(() => {
    setFailed(null);
    if (!file) return;
    let alive = true;
    client.overview(file).then(
      (o) => alive && setOverview(o),
      (e) => alive && setFailed(e),
    );
    return () => {
      alive = false;
    };
  }, [client, file, version]);

  const create = async () => {
    const typed = newFile.trim();
    const name = typed.toLowerCase().endsWith(".eh3d") ? typed : `${typed}.eh3d`;
    try {
      await client.create(name, name.slice(0, -5));
      setFiles((list) => [...(list ?? []), name]);
      setNewFile("");
      leave(() => setFile(name));
    } catch (e) {
      say(err(e), "error");
    }
  };

  return (
    <Card title={t("fab_title")} wide>
      <p className="hint">{t("fab_help")}</p>
      {files === null && <p className="muted">{t("svc_loading")}</p>}
      {files !== null && files.length === 0 && failed === null && <Empty>{t("fab_no_file")}</Empty>}
      <div className="filters">
        {files !== null && files.length > 0 && (
          <label>
            {t("fab_file")}
            <select aria-label={t("fab_file")} value={file} onChange={(e) => { const next = e.target.value; leave(() => setFile(next)); }}>
              {files.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
        )}
        {canWrite && (
          <label>
            {t("fab_new_file")}
            <input value={newFile} onChange={(e) => setNewFile(e.target.value)} placeholder="product.eh3d" />
          </label>
        )}
        {canWrite && (
          <button disabled={!newFile.trim() || !validFileName(newFile.trim())} onClick={() => void create()}>
            {t("fab_create")}
          </button>
        )}
      </div>
      {failed != null && <p className="error">{err(failed)}</p>}
      {overview && (
        <>
          {overview.signed && <p className="warn">{t("fab_signed")}</p>}
          {overview.findings.length > 0 && (
            <ul>
              {overview.findings.map((f, i) => (
                <li key={i}>
                  <Badge tone={f.level === "error" ? "bad" : "wait"}>{t(f.level === "error" ? "fx_sev_error" : "fx_sev_warning")}</Badge> <code>{f.code}</code> {f.detail}
                </li>
              ))}
            </ul>
          )}
          <div className="chips" role="group" aria-label={t("fab_branch")}>
            {BRANCHES.map((b) => (
              <button key={b} type="button" className={b === branch ? "chip on" : "chip"} aria-pressed={b === branch} onClick={() => b !== branch && leave(() => setBranch(b))}>
                {t(`fab_${b}` as TextKey)}
              </button>
            ))}
          </div>
          {leaving && (
            <div className="warn-box" role="alert">
              <p>{t("fab_unsaved")}</p>
              <div className="form-actions">
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    unsaved.current = false;
                    setLeaving(null);
                    leaving.go();
                  }}
                >
                  {t("fab_discard")}
                </button>
                <button type="button" onClick={() => setLeaving(null)}>
                  {t("act_cancel")}
                </button>
              </div>
            </div>
          )}
          <BranchEditor key={`${file}/${branch}/${version}`} client={client} file={file} branch={branch} canWrite={canWrite} onUnsaved={onUnsaved} />
          <FabricationPackage key={`package/${file}/${version}`} client={packages} file={file} overview={overview} canWrite={canWrite} admin={sv.allowed("policy.read")} />
          <FabricationReturn key={`return/${file}`} client={packages} file={file} overview={overview} canWrite={canWrite} onImported={() => leave(() => setVersion((n) => n + 1))} />
        </>
      )}
    </Card>
  );
}

function BranchEditor({ client, file, branch, canWrite, onUnsaved }: { client: FabricationClient; file: string; branch: FabBranch; canWrite: boolean; onUnsaved: (is: boolean) => void }) {
  const { t, err, say } = useApp();
  const [view, setView] = useState<FabBranchView | null>(null);
  const [record, setRecord] = useState<FabRecord | null>(null);
  const [added, setAdded] = useState<Record<string, Uint8Array>>({});
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set<string>());
  const [confirmed, setConfirmed] = useState("");
  const [failed, setFailed] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);
  const [unsigned, setUnsigned] = useState(false);
  const [busy, setBusy] = useState(false);
  // a new number reads the branch again and drops what was not saved
  const [round, setRound] = useState(0);

  const take = (v: FabBranchView) => {
    setView(v);
    setRecord(v.record ?? emptyRecord(branch));
    setAdded({});
    setRemoved(new Set<string>());
    setConfirmed("");
    setConflict(false);
  };

  useEffect(() => {
    let alive = true;
    setView(null);
    setFailed(null);
    client.branch(branch, file).then(
      (v) => alive && take(v),
      (e) => alive && setFailed(e),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, branch, file, round]);

  // the fields whose text is not a value: saved like that, the value would be lost
  const [unreadable, setUnreadable] = useState<ReadonlySet<string>>(new Set<string>());
  const reportUnreadable = useCallback((id: string, bad: boolean) => {
    setUnreadable((all) => (all.has(id) === bad ? all : new Set(bad ? [...all, id] : [...all].filter((x) => x !== id))));
  }, []);

  const edited =
    view !== null && record !== null && (JSON.stringify(record) !== JSON.stringify(view.record ?? emptyRecord(branch)) || Object.keys(added).length > 0 || removed.size > 0 || unreadable.size > 0);
  useEffect(() => {
    onUnsaved(edited);
    if (!edited) return;
    // another page of the application asks first, and so does closing or reloading the tab
    const release = holdUnsaved();
    const hold = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", hold);
    return () => {
      release();
      window.removeEventListener("beforeunload", hold);
    };
  }, [edited, onUnsaved]);
  useEffect(() => () => onUnsaved(false), [onUnsaved]);

  if (failed != null) return <p className="error">{err(failed)}</p>;
  if (!view || !record) return <p className="muted">{t("svc_loading")}</p>;
  if (view.encrypted) return <p className="warn">{t("fab_encrypted")}</p>;

  const after = filesAfter(view.files, added, removed);
  const problems = recordProblems(branch, record, after);
  const steps = irreversibleSteps(record);
  // the confirmation is of these steps: another step, or another value, has to be confirmed again
  const stepsKey = JSON.stringify(steps);
  const inventory = added[INVENTORY_FILE] ? inventoryComponents(added[INVENTORY_FILE]) : null;
  const addFile = (name: string, bytes: Uint8Array) => {
    setAdded((all) => ({ ...all, [name]: bytes }));
    setRemoved((all) => new Set([...all].filter((n) => n !== name)));
  };
  const drop = (name: string) => {
    if (added[name]) setAdded((all) => Object.fromEntries(Object.entries(all).filter(([n]) => n !== name)));
    else setRemoved((all) => new Set(all.has(name) ? [...all].filter((n) => n !== name) : [...all, name]));
  };

  const save = async () => {
    setBusy(true);
    setConflict(false);
    try {
      const answer = await client.write(branch, file, view.tag, { record, files: added, remove: [...removed] });
      setUnsigned(answer.signature_removed === true);
      take(answer);
      say(t("fab_saved"), "ok");
    } catch (e) {
      if (writeProblem(e) === "changed") setConflict(true);
      say(e instanceof ApiError && writeProblem(e) === "changed" ? t("fab_changed") : err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const Editor = EDITORS[branch];
  const listed = [...new Set([...view.files.map((f) => f.name), ...Object.keys(added)])].filter((n) => n !== `${branch}.json`).sort();

  return (
    <>
      {!view.exists && <p className="hint">{t("fab_new_branch")}</p>}
      {unsigned && <p className="warn">{t("fab_signature_removed")}</p>}
      <fieldset disabled={!canWrite || busy} className="stack">
        <UnreadableFields.Provider value={reportUnreadable}>
          <Editor record={record} onChange={setRecord} onFile={addFile} />
        </UnreadableFields.Provider>

        {INVENTORY_BRANCHES.includes(branch) && (
          <>
        <h4>{t("fab_inventory")}</h4>
        <p className="hint">{t("fab_inventory_hint")}</p>
        <input
          type="file"
          accept=".json"
          aria-label={t("fab_inventory")}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            void bytesOf(f).then((b) => {
              if (inventoryComponents(b)) addFile(INVENTORY_FILE, b);
              else say(t("fab_not_inventory"), "error");
            });
          }}
        />
          </>
        )}
        {view.warnings.some(isCopyleftWarning) && (
          <p className="warn" role="alert">
            {t("fab_copyleft")}
          </p>
        )}
        {view.warnings.length > 0 && (
          <ul>
            {view.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
        {inventory && (
          <table className="table">
            <thead>
              <tr>
                <th>{t("acc_name")}</th>
                <th>{t("fab_version")}</th>
                <th>{t("fab_licence")}</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((c, i) => (
                <tr key={i}>
                  <td>{c.name}</td>
                  <td>{c.version}</td>
                  <td>{c.licence || t("fab_licence_unknown")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h4>{t("fab_files")}</h4>
        {listed.length === 0 ? (
          <Empty>{t("fab_no_files")}</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t("pj_file")}</th>
                <th>{t("pj_size")}</th>
                <th>SHA-256</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {listed.map((name) => {
                const held = after.get(name) ?? view.files.find((f) => f.name === name)!;
                return (
                  <tr key={name} data-file={name}>
                    <td>
                      <code>{name}</code> {added[name] && <Badge tone="wait">{t("fab_pending")}</Badge>} {removed.has(name) && <Badge tone="bad">{t("fab_to_remove")}</Badge>}
                    </td>
                    <td>{bytesText(held.size)}</td>
                    <td>
                      <code title={held.sha256}>{held.sha256.slice(0, 16)}</code>
                    </td>
                    <td>
                      <button type="button" onClick={() => drop(name)}>
                        {t(removed.has(name) ? "fab_keep" : "act_delete")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </fieldset>

      {problems.length > 0 && (
        <ul className="error" role="alert">
          {problems.map((p, i) => (
            <li key={i}>
              <code>{p.at}</code> {t(p.key)}
            </li>
          ))}
        </ul>
      )}
      {steps.length > 0 && (
        <div className="notice">
          <p>
            <Badge tone="bad">▲ {t("fab_irreversible")}</Badge> {t("fab_irreversible_help")}
          </p>
          <ul>
            {steps.map((s, i) => (
              <li key={i}>
                <code>{s}</code>
              </li>
            ))}
          </ul>
          <label className="check">
            <input type="checkbox" checked={confirmed === stepsKey} onChange={(e) => setConfirmed(e.target.checked ? stepsKey : "")} /> {t("fab_irreversible_confirm")}
          </label>
        </div>
      )}
      {conflict && (
        <p className="warn" role="alert">
          {t("fab_changed")}{" "}
          <button type="button" onClick={() => setRound((n) => n + 1)}>
            {t("fab_reload")}
          </button>
        </p>
      )}
      {canWrite ? (
        <div className="form-actions">
          <button disabled={busy || problems.length > 0 || unreadable.size > 0 || (steps.length > 0 && confirmed !== stepsKey)} onClick={() => void save()}>
            {t("fab_save")}
          </button>
        </div>
      ) : (
        <p className="hint">{t("fab_read_only")}</p>
      )}
    </>
  );
}
