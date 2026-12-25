// =============================================================================
// EH3D-STUDIO - src/components/HandMove.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/*
 * Moving a CNC machine by hand and the test fire of a laser. The server has a switch for both, off by default: while it is off the panel only says so. The panel is closed until
 * the person opens it, confirms that the machine is in view and types the password again, every time; each move or pulse then goes only
 * while its button is held (mouse, finger, or Space and Enter). Letting it go, leaving the button, the window losing the focus, another tab, a page being closed, the
 * network going and leaving the panel all stop it; the server does the same when the beats stop. Operators only, and nothing for a latched machine. GPL-3.0-or-later.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useApp } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import { FIRE_ROUTE, HAND_DEFAULTS, HandClient, HeldOrder, JOG_ROUTE, fires, jogs, parseHandNumber, readHand, saveHand } from "../services/hand";
import type { HandSettings } from "../services/hand";
import { interlocks } from "../services/safety";
import type { WorkMachineInfo } from "../services/types";
import { Badge, Card, Field } from "./ui";

export function HandMoveCard({ machines }: { machines: WorkMachineInfo[] }) {
  const { t } = useApp();
  const sv = useServices();
  const [open, setOpen] = useState(false);
  const mine = machines.filter((m) => jogs(m.plugin) || fires(m.plugin));
  if (mine.length === 0 || !sv.allowed("jobs.start")) return null;
  return (
    <Card title={t("hm_title")} actions={<button type="button" onClick={() => setOpen(!open)}>{t(open ? "hm_close" : "hm_open")}</button>}>
      {open ? <Panel machines={mine} /> : <p className="hint">{t("hm_intro")}</p>}
    </Card>
  );
}

function Panel({ machines }: { machines: WorkMachineInfo[] }) {
  const { t, err, say } = useApp();
  const sv = useServices();
  // the transport stays the same as long as the login does: a new client would end the held button
  const client = useMemo(() => new HandClient(sv.http), [sv.http]);
  const [unlocked, setUnlocked] = useState<{ timeoutS: number } | null>(null);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState<string | null>(null);
  const [settings, setSettings] = useState<HandSettings>(readHand);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeout = useRef(0);
  const alive = useRef(true);

  const forget = useCallback(() => {
    if (idle.current) clearTimeout(idle.current);
    idle.current = null;
    if (alive.current) setUnlocked(null);
  }, []);
  /** The time without use starts again; the server counts it on its own and decides. */
  const touch = useCallback(() => {
    if (idle.current) clearTimeout(idle.current);
    idle.current = setTimeout(forget, timeout.current * 1000);
  }, [forget]);

  // the events of the button are read through a ref, so one HeldOrder lives as long as the panel does
  const heard = useRef({ say, err, t, forget, touch });
  heard.current = { say, err, t, forget, touch };
  const [order] = useState(
    () =>
      new HeldOrder(client, {
        held: (on) => {
          if (!on && alive.current) setHeld(null);
        },
        used: () => {
          if (alive.current) heard.current.touch();
        },
        done: () => heard.current.say(heard.current.t("hm_sent"), "ok"),
        failed: (why, e) => {
          const h = heard.current;
          h.say(why === "too_long" ? h.t("hm_too_long") : h.err(e), "error");
          if (e instanceof ApiError && (e.code === "motion_locked" || e.code === "hand_motion_off")) h.forget();
          if (e instanceof ApiError && e.code === "hand_motion_off") setOff(true);
        },
      }),
  );

  // leaving the panel (another tab of the page, another page, the button that closes it) lets go and locks
  const wasUnlocked = useRef(false);
  wasUnlocked.current = unlocked !== null;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      order.release();
      if (idle.current) clearTimeout(idle.current);
      if (wasUnlocked.current) void client.lock(true).catch(() => undefined);
    };
  }, [client, order]);

  // the server says whether moving by hand is switched on; when it cannot be asked, the server still refuses by itself
  useEffect(() => {
    void client.enabled().then(
      (on) => {
        if (alive.current && !on) setOff(true);
      },
      () => undefined,
    );
  }, [client]);

  // whatever takes the finger off the page takes it off the button
  useEffect(() => {
    const stop = () => order.release();
    const hidden = () => {
      if (document.visibilityState !== "visible") order.release();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") order.release();
    };
    const onWindow = ["pointerup", "pointercancel", "blur", "offline", "pagehide", "beforeunload", "hashchange"] as const;
    const onDocument = ["freeze"] as const;
    // a page that is closed or put away also locks the login again
    const leaving = () => {
      if (wasUnlocked.current) void client.lock(true).catch(() => undefined);
      forget();
    };
    onWindow.forEach((n) => window.addEventListener(n, stop));
    onDocument.forEach((n) => document.addEventListener(n, stop));
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("keydown", escape);
    window.addEventListener("pagehide", leaving);
    return () => {
      window.removeEventListener("pagehide", leaving);
      onWindow.forEach((n) => window.removeEventListener(n, stop));
      onDocument.forEach((n) => document.removeEventListener(n, stop));
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("keydown", escape);
    };
  }, [order, client, forget]);

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    if (password === "" || busy || !seen) return;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await client.unlock(password);
      if (!alive.current) {
        void client.lock(true).catch(() => undefined);
        return;
      }
      timeout.current = answer.timeoutS;
      setUnlocked(answer);
      touch();
    } catch (x) {
      if (alive.current) setProblem(err(x));
    } finally {
      if (alive.current) {
        setPassword("");
        // the confirmation counts once: the next time the panel is armed it is asked again
        setSeen(false);
        setBusy(false);
      }
    }
  };

  if (off) {
    return (
      <p role="note">
        <strong>{t("hm_off")}</strong>
      </p>
    );
  }

  if (!unlocked) {
    return (
      <form className="stack" onSubmit={(e) => void unlock(e)}>
        <p role="note">
          <strong>{t("hm_warning")}</strong>
        </p>
        <Field label={t("hm_password")}>
          <input type="password" name="motion-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label>
          <input type="checkbox" name="motion-confirm" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> {t("hm_confirm")}
        </label>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="primary" disabled={busy || password === "" || !seen}>
            {t("hm_unlock")}
          </button>
        </div>
      </form>
    );
  }

  const press = (key: string, machine: string, route: string, body: Record<string, unknown>) => {
    if (order.active) return;
    setHeld(key);
    order.press(machine, route, (hold) => ({ ...body, hold }));
  };
  return (
    <div className="stack">
      <p className="hint">{t("hm_hold_hint")}</p>
      <div className="form-actions">
        <button
          type="button"
          onClick={() => {
            order.release();
            void client.lock().catch(() => undefined);
            forget();
          }}
        >
          {t("hm_lock")}
        </button>
      </div>
      {machines.map((m) => (
        <Machine key={m.id} machine={m} settings={settings} held={held} press={press} release={() => order.release()} />
      ))}
      <Settings now={settings} save={setSettings} />
    </div>
  );
}

type Press = (key: string, machine: string, route: string, body: Record<string, unknown>) => void;

function Machine({ machine, settings, held, press, release }: { machine: WorkMachineInfo; settings: HandSettings; held: string | null; press: Press; release: () => void }) {
  const { t } = useApp();
  const [step, setStep] = useState(1);
  const name = machine.name || machine.id;
  const latched = interlocks(machine.detail).length > 0;
  // a machine that latches while its button is held takes the button away: the hold ends with it
  const mineHeld = held !== null && held.startsWith(`${machine.id} `);
  useEffect(() => {
    if (latched && mineHeld) release();
  }, [latched, mineHeld, release]);
  const button = (key: string, label: string, route: string, body: Record<string, unknown>) => (
    <HeldButton key={key} active={held === `${machine.id} ${key}`} disabled={held !== null && held !== `${machine.id} ${key}`} down={() => press(`${machine.id} ${key}`, machine.id, route, body)} up={release}>
      {label}
    </HeldButton>
  );
  return (
    <section className="stack" data-hand={machine.id}>
      <strong>{name}</strong>
      {latched ? (
        <p>
          <Badge tone="bad">{t("hm_latched")}</Badge>
        </p>
      ) : jogs(machine.plugin) ? (
        <>
          <div className="filters" role="group" aria-label={t("hm_step")}>
            <span>{t("hm_step")}</span>
            {settings.stepsMm.map((mm, i) => (
              <button key={i} type="button" aria-pressed={step === i} className={step === i ? "primary" : ""} disabled={held !== null} onClick={() => setStep(i)}>
                {mm}
              </button>
            ))}
          </div>
          {(["x", "y", "z"] as const).map((axis) => (
            <div key={axis} className="form-actions">
              {button(`-${axis}`, `−${axis.toUpperCase()}`, JOG_ROUTE, { axis, distance_mm: -settings.stepsMm[step], feed: settings.feed })}
              {button(`+${axis}`, `+${axis.toUpperCase()}`, JOG_ROUTE, { axis, distance_mm: settings.stepsMm[step], feed: settings.feed })}
            </div>
          ))}
        </>
      ) : (
        <>
          <p className="hint">{t("hm_pulse", { power: settings.firePct, seconds: settings.fireSeconds })}</p>
          <div className="form-actions">{button("fire", t("hm_fire"), FIRE_ROUTE, { power_pct: settings.firePct, seconds: settings.fireSeconds })}</div>
        </>
      )}
    </section>
  );
}

/** A button that acts only while it is held. */
function HeldButton({ children, active, disabled, down, up }: { children: ReactNode; active: boolean; disabled: boolean; down: () => void; up: () => void }) {
  return (
    <button
      type="button"
      className={active ? "danger armed" : "danger"}
      style={{ touchAction: "none", userSelect: "none" }}
      aria-pressed={active}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        // a finger that slides off the button must be told apart from one that stays: no capture of the pointer
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        down();
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={up}
      onKeyDown={(e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        if (!e.repeat) down();
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          up();
        }
      }}
      onBlur={up}
      onClick={(e) => e.preventDefault()}
      onContextMenu={(e) => {
        e.preventDefault();
        up();
      }}
    >
      {children}
    </button>
  );
}

function Settings({ now, save }: { now: HandSettings; save: (s: HandSettings) => void }) {
  const { t, say } = useApp();
  const write = (s: HandSettings) => ({ a: String(s.stepsMm[0]), b: String(s.stepsMm[1]), c: String(s.stepsMm[2]), feed: String(s.feed), pct: String(s.firePct), seconds: String(s.fireSeconds) });
  const [typed, setTyped] = useState(() => write(now));
  const field = (key: keyof typeof typed, label: string) => (
    <Field label={label}>
      <input inputMode="decimal" value={typed[key]} onChange={(e) => setTyped({ ...typed, [key]: e.target.value })} />
    </Field>
  );
  const keep = (s: HandSettings) => {
    if (!saveHand(s)) {
      say(t("hm_bad_settings"), "error");
      return;
    }
    save(s);
    setTyped(write(s));
    say(t("hm_saved"), "ok");
  };
  const n = parseHandNumber;
  return (
    <details>
      <summary>{t("hm_settings")}</summary>
      <div className="form-grid">
        {field("a", `${t("hm_step")} 1`)}
        {field("b", `${t("hm_step")} 2`)}
        {field("c", `${t("hm_step")} 3`)}
        {field("feed", t("hm_feed"))}
        {field("pct", t("hm_power"))}
        {field("seconds", t("hm_seconds"))}
      </div>
      <div className="form-actions">
        <button type="button" onClick={() => keep({ stepsMm: [n(typed.a), n(typed.b), n(typed.c)], feed: n(typed.feed), firePct: n(typed.pct), fireSeconds: n(typed.seconds) })}>
          {t("hm_save")}
        </button>
        <button type="button" onClick={() => keep(HAND_DEFAULTS)}>
          {t("hm_defaults")}
        </button>
      </div>
    </details>
  );
}
