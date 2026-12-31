// =============================================================================
// EH3D-STUDIO - src/components/SystemCards.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* For an administrator: the health of the computer of the server with its support bundle, and the encrypted backup of its data folder with the restore. The password of
 * a backup lives only in the fields of this card until the request is sent; it is never kept in the browser. A server without these routes shows neither card. */
import { useState } from "react";
import { useApp, usePolled } from "../context";
import { Badge, Card, DangerButton, Field, ReadError } from "./ui";
import { notOffered } from "../api";
import { AccountProofFields, NO_PROOF, proofReady, useSecondStep } from "./AccountProof";
import type { TextKey } from "../i18n";
import type { SystemHealth } from "../types";

/** The fewest characters of the password of a new backup, the same as the server asks. */
export const BACKUP_PASSWORD_MIN = 12;

const WARNING_TEXT: Record<string, TextKey> = { disk_high: "sys_warn_disk", temperature_high: "sys_warn_temp", memory_high: "sys_warn_memory" };

/** Hands a file to the browser to be kept. */
export function saveFile(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
const gigabytes = (mb: number) => `${(mb / 1024).toFixed(1)} GB`;

function HealthCard() {
  const { api, t, err, say } = useApp();
  const { data, error, reload } = usePolled(() => api.systemHealth(), 0);
  const [busy, setBusy] = useState(false);
  if (!data) {
    return error == null || notOffered(error) ? null : (
      <Card title={t("sys_title")} wide>
        <ReadError error={error} retry={reload} />
      </Card>
    );
  }
  const h: SystemHealth = data;
  const none = "-";
  const bundle = async () => {
    setBusy(true);
    try {
      saveFile(await api.supportBundle(), `eh3d-server-support-${stamp()}.json`);
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title={t("sys_title")} wide actions={<button onClick={reload}>{t("sys_refresh")}</button>}>
      <p>
        {h.warnings.length === 0 ? (
          <Badge tone="ok">{t("sys_ok")}</Badge>
        ) : (
          h.warnings.map((w) => (
            <Badge key={w} tone="bad">
              {w in WARNING_TEXT ? t(WARNING_TEXT[w]) : w}
            </Badge>
          ))
        )}
      </p>
      <dl className="facts">
        <dt>{t("sys_cpu")}</dt>
        <dd>
          {h.cpu.usage_pct === null ? none : `${h.cpu.usage_pct} %`}
          {h.cpu.cores === null ? "" : ` (${t("sys_cores", { n: h.cpu.cores })})`}
        </dd>
        <dt>{t("sys_memory")}</dt>
        <dd>{h.memory ? `${h.memory.used_pct} % / ${gigabytes(h.memory.total_mb)}` : none}</dd>
        <dt>{t("sys_disk")}</dt>
        <dd>{h.disk ? `${h.disk.used_pct} % / ${gigabytes(h.disk.total_mb)}` : none}</dd>
        <dt>{t("sys_temp")}</dt>
        <dd>{h.temperature_c === null ? none : `${h.temperature_c} °C`}</dd>
      </dl>
      <p className="hint">{t("sys_bundle_help")}</p>
      <button disabled={busy} onClick={() => void bundle()}>
        {t("sys_bundle")}
      </button>
    </Card>
  );
}

function BackupCard() {
  const { api, t, err, say } = useApp();
  const { data, error, reload } = usePolled(() => api.restoreState(), 0);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [opening, setOpening] = useState("");
  const [shown, setShown] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // the person of the login asked again, one set of fields per action: a code works once
  const [turnProof, setTurnProof] = useState(NO_PROOF);
  const [makeProof, setMakeProof] = useState(NO_PROOF);
  const [openProof, setOpenProof] = useState(NO_PROOF);
  const secondStep = useSecondStep();
  if (!data) {
    return error == null || notOffered(error) ? null : (
      <Card title={t("bk_title")} wide>
        <ReadError error={error} retry={reload} />
      </Card>
    );
  }
  const type = shown ? "text" : "password";
  const tooShort = [...password].length < BACKUP_PASSWORD_MIN;
  const run = async (what: string, work: () => Promise<void>) => {
    setBusy(what);
    try {
      await work();
    } catch (e) {
      say(err(e), "error");
    } finally {
      setBusy(null);
      reload();
    }
  };
  const make = () =>
    run(t("bk_making"), async () => {
      const proof = makeProof;
      setMakeProof(NO_PROOF);
      const made = await api.makeBackup(password, proof);
      setPassword("");
      setAgain("");
      saveFile(made, `eh3d-server-backup-${stamp()}.eh3dbackup`);
      say(t("bk_made"), "ok");
    });
  const restore = () =>
    run(t("bk_restoring"), async () => {
      if (file) await api.uploadBackup(file, (sent) => setBusy(t("bk_uploading", { n: Math.min(100, Math.round((100 * sent) / (file.size || 1))) })));
      setBusy(t("bk_restoring"));
      const proof = openProof;
      setOpenProof(NO_PROOF);
      await api.restoreBackup(opening, proof);
      setOpening("");
      setFile(null);
      say(t("bk_restore_ready"), "ok");
    });
  return (
    <Card title={t("bk_title")} wide>
      {!data.enabled && (
        <>
          <p className="hint">{t("bk_off")}</p>
          <AccountProofFields value={turnProof} onChange={setTurnProof} secondStep={secondStep} />
          <p>
            <DangerButton
              label={t("bk_turn_on")}
              disabled={busy !== null || !proofReady(turnProof, secondStep)}
              onConfirm={() =>
                void run(t("bk_turn_on"), async () => {
                  const proof = turnProof;
                  setTurnProof(NO_PROOF);
                  await api.setBackupEnabled(true, proof);
                })
              }
            />
          </p>
        </>
      )}
      {data.pending && (
        <p>
          <Badge tone="wait">{t("bk_pending", { v: data.pending.server_version, d: new Date(data.pending.created * 1000).toLocaleString() })}</Badge>{" "}
          <DangerButton label={t("bk_discard")} disabled={busy !== null} onConfirm={() => void run(t("bk_discard"), async () => void (await api.discardRestore()))} />
        </p>
      )}
      {data.enabled && (
        <>
          <p>
            <button disabled={busy !== null} onClick={() => void run(t("bk_turn_off"), async () => void (await api.setBackupEnabled(false)))}>
              {t("bk_turn_off")}
            </button>
          </p>
          <h4>{t("bk_make_title")}</h4>
          <p className="hint">{t("bk_make_help", { n: BACKUP_PASSWORD_MIN })}</p>
          <Field label={t("bk_password")}>
            <input type={type} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label={t("bk_again")} hint={again !== "" && again !== password ? t("bk_differ") : undefined}>
            <input type={type} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
          <label className="check">
            <input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} /> {t("bk_show")}
          </label>
          <AccountProofFields value={makeProof} onChange={setMakeProof} secondStep={secondStep} />
          <p>
            <DangerButton label={t("bk_make")} disabled={busy !== null || tooShort || again !== password || !proofReady(makeProof, secondStep)} onConfirm={() => void make()} />
          </p>
          <h4>{t("bk_restore_title")}</h4>
          <p className="hint">{t("bk_restore_help", { n: data.max_mb })}</p>
          <Field label={t("bk_file")}>
            <input type="file" accept=".eh3dbackup" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label={t("bk_password")}>
            <input type={type} autoComplete="off" value={opening} onChange={(e) => setOpening(e.target.value)} />
          </Field>
          <AccountProofFields value={openProof} onChange={setOpenProof} secondStep={secondStep} />
          <p>
            <DangerButton deliberate label={t("bk_restore")} disabled={busy !== null || opening === "" || !proofReady(openProof, secondStep) || (!file && data.uploaded_bytes === null)} onConfirm={() => void restore()} />
          </p>
        </>
      )}
      {busy !== null && <p className="muted">{busy}</p>}
    </Card>
  );
}

export function SystemCards() {
  const { session } = useApp();
  if (session.role !== "admin") return null;
  return (
    <>
      <HealthCard />
      <BackupCard />
    </>
  );
}
