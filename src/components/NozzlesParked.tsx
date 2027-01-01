// =============================================================================
// EH3D-STUDIO - src/components/NozzlesParked.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * A head with motors moves no nozzle until a person confirms that every nozzle is at the top and every rotation at zero. The person says each time that the head was looked at
 * and is asked twice; when the server says the login is locked the password is asked for and kept nowhere, and the confirmation is never sent by itself. Seen only against a
 * simulator. GPL-3.0-or-later.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import { HandClient } from "../services/hand";
import type { PnpNode } from "../services/pnp";
import { Badge, Card, Field, StartButton } from "./ui";

export function NozzlesParkedCard({ node, onClose, onParked }: { node: PnpNode; onClose: () => void; onParked: () => void }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  const hand = useMemo(() => new HandClient(sv.http), [sv.http]);
  const [seen, setSeen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const unlockedHere = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // a login this card unlocked is locked again when the card is left
      if (unlockedHere.current) void hand.lock(true).catch(() => undefined);
    };
  }, [hand]);

  const send = async () => {
    setBusy(true);
    try {
      await sv.pnp.parked(node.id);
      say(t("np_done", { name: node.name }), "ok");
      onParked();
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.code === "motion_locked") setLocked(true);
      say(err(e), "error");
    } finally {
      if (alive.current) {
        // the head is looked at again before another try
        setSeen(false);
        setBusy(false);
      }
    }
  };

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    if (password === "" || busy) return;
    setBusy(true);
    try {
      await hand.unlock(password);
      unlockedHere.current = true;
      if (!alive.current) {
        void hand.lock(true).catch(() => undefined);
        return;
      }
      setLocked(false);
      say(t("ho_unlocked"), "ok");
    } catch (x) {
      if (alive.current) say(err(x), "error");
    } finally {
      if (alive.current) {
        setPassword("");
        setBusy(false);
      }
    }
  };

  return (
    <Card title={t("np_title", { name: node.name })} actions={<button type="button" onClick={onClose}>{t("ho_close")}</button>}>
      <p>
        {t("np_help")} {node.evidence === "simulator" && <Badge tone="wait">{t("sim_only")}</Badge>}
      </p>
      {locked && (
        <form className="stack" onSubmit={(e) => void unlock(e)}>
          <Field label={t("hm_password")}>
            <input type="password" name="parked-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy || password === ""}>
              {t("hm_unlock")}
            </button>
          </div>
        </form>
      )}
      <label className="check">
        <input type="checkbox" name="parked-seen" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> {t("np_confirm")}
      </label>
      <div className="form-actions">
        <StartButton label={t("np_send")} disabled={busy || !seen} onConfirm={() => void send()} />
      </div>
    </Card>
  );
}
