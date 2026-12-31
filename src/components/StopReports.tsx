// =============================================================================
// EH3D-STUDIO - src/components/StopReports.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What a page says after the stop of one machine: a notice for how it ended and, when the stop did not arrive, a box that stays until the person closes it, because the machine
 * may still be moving or firing. GPL-3.0-or-later. */
import { useCallback, useState } from "react";
import { ApiError } from "../api";
import { useApp } from "../context";
import type { TextKey } from "../i18n";
import { readStop } from "../services/safety";
import type { StopKind } from "../services/safety";

const WORDS: Record<Exclude<StopKind, "lost">, TextKey> = { stopped: "stop_answer_stopped", simulated: "stop_answer_simulated", sent: "stop_answer_sent", unconfirmed: "stop_answer_sent", idle: "stop_answer_idle" };

/** For the `catch` of a stop: an answer of success that is not of the server says nothing about the machine, so it is reported as a stop that was not delivered. */
export function unreadStop(e: unknown): null {
  if (e instanceof ApiError && e.code === "bad_response") return null;
  throw e;
}

export function useStopReports() {
  const { t, say } = useApp();
  const [lost, setLost] = useState<Record<string, string>>({});
  const forget = useCallback((machine: string) => setLost((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== machine))), []);
  const report = useCallback(
    (machine: string, name: string, answer: unknown) => {
      const { kind, detail } = readStop(answer);
      if (kind === "lost") {
        const message = `${t("estop_not_reached", { machine: name })}${detail ? ` (${detail})` : ""}`;
        setLost((all) => ({ ...all, [machine]: message }));
        say(message, "error");
        return;
      }
      // with nothing sent, a box of an earlier stop that did not arrive still holds
      if (kind !== "idle") forget(machine);
      say(t(WORDS[kind], { machine: name }), kind === "stopped" || kind === "simulated" ? "ok" : "error");
    },
    [t, say, forget],
  );
  const boxes = Object.entries(lost).map(([machine, message]) => (
    <p key={machine} className="error" role="alert" data-estop-lost={machine}>
      <strong>{message}</strong>{" "}
      <button type="button" onClick={() => forget(machine)}>
        {t("estop_seen")}
      </button>
    </p>
  ));
  return { report, boxes };
}
