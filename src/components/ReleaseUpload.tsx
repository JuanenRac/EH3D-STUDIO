// =============================================================================
// EH3D-STUDIO - src/components/ReleaseUpload.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* A release installed from its files, with no GitHub: choose (or drop) the files of the folder of the release, see what it is and what is missing, upload them to the
 * server and ask for the installation. The steps of the installation and the way back are the ones of the page of the updates. */
import { useState } from "react";
import { useApp } from "../context";
import { Badge, Card } from "./ui";
import { RECORD, RELEASE_COMPONENTS, olderThan, planRelease, readRecord, waitingRelease } from "../releaseupload";
import type { ReleaseRecord } from "../releaseupload";
import type { UpdatesView } from "../types";

export function ReleaseUpload({ data, busy, ask, reload }: { data: UpdatesView; busy: boolean; ask: (what: () => Promise<unknown>) => Promise<void>; reload: () => void }) {
  const { api, t, err, say } = useApp();
  const [chosen, setChosen] = useState<File[]>([]);
  const [record, setRecord] = useState<ReleaseRecord | null>(null);
  const [sending, setSending] = useState<{ name: string; percent: number } | null>(null);
  const upload = data.upload;
  if (!upload) return null; // a server of before the uploads
  if (!upload.allowed) {
    return (
      <Card title={t("up_upload_title")} wide>
        <p className="hint">{t("up_upload_off")}</p>
      </Card>
    );
  }
  const nameOf = (id: string) => (id === "android" ? "EH3D-ANDROID-CONTROL" : (data.components.find((c) => c.id === id)?.name ?? id));
  const installedOf = (id: string) => (id === "android" ? (data.app?.version ?? null) : (data.components.find((c) => c.id === id)?.installed ?? null));

  // what is chosen or dropped is added to what was there; a file of the same name takes its place
  const add = async (list: FileList | File[] | null | undefined) => {
    const more = [...(list ?? [])];
    if (more.length === 0) return;
    const byName = new Map([...chosen, ...more].map((f) => [f.name, f]));
    const all = [...byName.values()];
    const sheet = byName.get(RECORD);
    let read: ReleaseRecord | null = null;
    try {
      if (sheet && sheet.size <= 256 * 1024) read = readRecord(await sheet.text());
    } catch (e) {
      say(err(e), "error");
    }
    setRecord(read);
    setChosen(all);
  };
  const clear = () => {
    setChosen([]);
    setRecord(null);
  };
  const plan = chosen.length > 0 ? planRelease(chosen, record, upload) : null;

  const send = async () => {
    if (!plan?.ready || !plan.record) return;
    const component = plan.record.component;
    const total = plan.needed.reduce((n, f) => n + (f.file?.size ?? 0), 0) || 1;
    let before = 0;
    try {
      // what another try left would count against the files the server takes
      await api.discardUpload(component);
      for (const { name, file } of plan.needed) {
        if (!file) return;
        setSending({ name, percent: Math.round((100 * before) / total) });
        await api.uploadReleaseFile(component, name, file, (sent) => setSending({ name, percent: Math.min(100, Math.round((100 * (before + sent)) / total)) }));
        before += file.size;
      }
      say(t("up_upload_sent"), "ok");
      clear();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setSending(null);
      reload();
    }
  };
  const discard = async (component: string) => {
    try {
      await api.discardUpload(component);
    } catch (e) {
      say(err(e), "error");
    }
    reload();
  };
  const waiting = RELEASE_COMPONENTS.flatMap((id) => {
    const found = waitingRelease(id, upload.files[id] ?? [], upload.arch);
    return found ? [{ id, ...found }] : [];
  });
  const locked = busy || sending !== null;
  const older = plan?.record ? olderThan(plan.record.version, installedOf(plan.record.component)) : false;

  return (
    <Card title={t("up_upload_title")} wide>
      <p className="hint">{t("up_upload_help")}</p>
      <p className="hint">{t("up_upload_app_help")}</p>
      <label
        className="up-drop"
        data-drop="release"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!locked) void add(e.dataTransfer?.files);
        }}
      >
        <span>{t("up_upload_choose")}</span>
        <input
          type="file"
          multiple
          disabled={locked}
          onChange={(e) => {
            const list = [...(e.target.files ?? [])];
            e.target.value = "";
            void add(list);
          }}
        />
      </label>
      {plan && (
        <div className="up-picked">
          {plan.record && (
            <p>
              <strong>{t("up_upload_found", { name: nameOf(plan.record.component), v: plan.record.version })}</strong>{" "}
              <span className="hint">{t("up_upload_installed_now", { v: installedOf(plan.record.component) ?? "-" })}</span>
            </p>
          )}
          {plan.problem === "no_record" && <p className="error">{t("up_upload_no_record")}</p>}
          {plan.problem === "bad_record" && <p className="error">{t("up_upload_bad_record")}</p>}
          {plan.problem === "other_machine" && <p className="error">{t("up_upload_other_machine", { arch: upload.arch })}</p>}
          {plan.problem === "too_big" && <p className="error">{t("up_upload_too_big", { n: upload.max_mb })}</p>}
          {plan.problem === "size_differs" && <p className="error">{t("up_upload_size")}</p>}
          {older && <p className="warn">{t("up_upload_older")}</p>}
          {plan.needed.length > 0 && (
            <ul className="up-files">
              {plan.needed.map((n) => (
                <li key={n.name} data-missing={n.file ? undefined : "true"}>
                  <Badge tone={n.file ? "ok" : "bad"}>{t(n.file ? "up_upload_ready" : "up_upload_missing")}</Badge> <code>{n.name}</code>
                </li>
              ))}
            </ul>
          )}
          {plan.ignored > 0 && <p className="hint">{t("up_upload_ignored", { n: plan.ignored })}</p>}
          <div className="form-actions">
            <button className="primary" disabled={locked || !plan.ready} onClick={() => void send()}>
              {t("up_upload_send")}
            </button>
            <button disabled={locked} onClick={clear}>
              {t("up_upload_clear")}
            </button>
          </div>
        </div>
      )}
      {sending && (
        <div className="up-total" role="status">
          <span>{t("up_upload_sending", { name: sending.name })}</span>
          <div className="up-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={sending.percent}>
            <i style={{ width: `${sending.percent}%` }} />
          </div>
          <span>{sending.percent} %</span>
        </div>
      )}
      {!sending &&
        waiting.map((w) => {
          const complete = w.version !== null && w.missing.length === 0;
          const name = nameOf(w.id);
          return (
            <div key={w.id} className="up-waiting" data-waiting={w.id}>
              <p>
                {complete ? t("up_upload_waiting", { name, v: w.version ?? "" }) : t("up_upload_incomplete", { name, files: w.missing.join(", ") })}
              </p>
              <div className="form-actions">
                {complete && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(t("up_upload_install_ask", { name, v: w.version ?? "" }))) void ask(() => api.installUpload([w.id]));
                    }}
                  >
                    {t("up_upload_install", { v: w.version ?? "" })}
                  </button>
                )}
                <button disabled={busy} onClick={() => void discard(w.id)}>
                  {t("up_upload_discard")}
                </button>
              </div>
            </div>
          );
        })}
    </Card>
  );
}
