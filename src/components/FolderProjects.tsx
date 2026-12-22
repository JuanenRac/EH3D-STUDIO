// =============================================================================
// EH3D-STUDIO - src/components/FolderProjects.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The project files (`.eh3d`) in the folder that the server lists, and the branches of each one, read only. While the server has no folder (the default) the card says so; a file
 * the server could not read is a row with its error code and does not hide the others. No path of the disk is shown because the server gives none. GPL-3.0-or-later. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { branchCodeKey, folderIsOff, readFolderBranches, readFolderProjects } from "../services/folderprojects";
import type { FolderBranch, FolderProject } from "../services/folderprojects";
import { Badge, Card, Empty } from "./ui";

function BranchTable({ branches }: { branches: FolderBranch[] }) {
  const { t } = useApp();
  if (branches.length === 0) return <p className="muted">{t("fp_no_branches")}</p>;
  return (
    <table className="table">
      <thead>
        <tr>
          <th>{t("fp_branch")}</th>
          <th>{t("fp_app")}</th>
          <th>{t("fp_format")}</th>
          <th>{t("fp_files")}</th>
          <th>{t("fp_notes")}</th>
        </tr>
      </thead>
      <tbody>
        {branches.map((b) => (
          <tr key={b.id}>
            <td title={b.hash}>
              <strong>{b.id}</strong>
            </td>
            <td>{b.app === "-" || b.app === "" ? "-" : `${b.app}${b.appVersion ? ` ${b.appVersion}` : ""}`}</td>
            <td>{b.format || "-"}</td>
            <td>{b.files ?? "-"}</td>
            <td>
              {b.codes.map((c) => {
                const key = branchCodeKey(c);
                return (
                  <Badge key={c} tone={c === "encrypted" || c === "out_of_date" ? "wait" : "dim"}>
                    {key ? t(key) : c}
                  </Badge>
                );
              })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FolderProjectsCard() {
  const { t, err, say, refreshS } = useApp();
  const sv = useServices();
  const canRead = sv.allowed("projects.read");
  const read = usePolled(() => (canRead ? readFolderProjects(sv.http) : Promise.resolve(null)), refreshS, [canRead]);
  const [open, setOpen] = useState<string | null>(null);
  // the branches that a person asked to read again, by identifier of the project
  const [fresh, setFresh] = useState<Record<string, FolderBranch[]>>({});
  const [busy, setBusy] = useState(false);
  if (!canRead) return null;

  const again = async (p: FolderProject) => {
    setBusy(true);
    try {
      const r = await readFolderBranches(sv.http, p.id);
      setFresh((f) => ({ ...f, [p.id]: r.branches }));
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const off = folderIsOff(read.error);
  const list = read.data;
  return (
    <Card title={t("fp_title")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      <p className="hint">{t("fp_hint")}</p>
      {off ? (
        <Empty>{t("err_project_folder_off")}</Empty>
      ) : (
        read.error != null && (
          <p className="error" role="alert">
            {err(read.error)}
          </p>
        )
      )}
      {list === null ? (
        read.error == null && <p className="muted">{t("svc_loading")}</p>
      ) : list.projects.length === 0 ? (
        <Empty>{t("fp_empty")}</Empty>
      ) : (
        <>
          {list.truncated && <p className="hint">{t("fp_truncated")}</p>}
          <table className="table">
            <thead>
              <tr>
                <th>{t("jobs_name")}</th>
                <th>{t("fp_file")}</th>
                <th>{t("fp_branches")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.projects.map((p) => (
                <tr key={p.file}>
                  <td>
                    {p.error ? (
                      <span className="muted">-</span>
                    ) : (
                      <>
                        <strong>{p.name || p.id}</strong>
                        {p.warnings.map((w) => (
                          <Badge key={w} tone="wait">
                            {branchCodeKey(w) ? t(branchCodeKey(w)!) : w}
                          </Badge>
                        ))}
                      </>
                    )}
                    {open === p.file && !p.error && <BranchTable branches={fresh[p.id] ?? p.branches} />}
                  </td>
                  <td>{p.file}</td>
                  <td>
                    {p.error ? (
                      <span className="error" role="alert">
                        {t("fp_unreadable")} ({p.error.code})
                      </span>
                    ) : (
                      p.branches.length
                    )}
                  </td>
                  <td>
                    {!p.error && (
                      <>
                        <button type="button" aria-expanded={open === p.file} onClick={() => setOpen(open === p.file ? null : p.file)}>
                          {t("fp_branches_open")}
                        </button>
                        {open === p.file && (
                          <button type="button" disabled={busy || p.id === ""} onClick={() => void again(p)}>
                            {t("fp_read_again")}
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Card>
  );
}
