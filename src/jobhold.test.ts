// =============================================================================
// EH3D-STUDIO - src/jobhold.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* Holding a drilling or routing job and the radius of the cutter, as the pages decide and say them: which buttons a held job has, the sentence of each wait (it names the button that is on the
 * page), that no wait offers two answers, and the notices of the compensation. Checked as logic only; not tried on a machine. GPL-3.0-or-later. */
import { describe, expect, it } from "vitest";
import { LANGS, text } from "./i18n";
import { jobActions, pauseKey, startSummary, warningKey } from "./model";
import type { JobPause, JobView } from "./types";

const waiting = (kind: string, pause: JobPause) => jobActions({ kind, state: "waiting_operator", pause }, "operator");

describe("holding a drilling or routing job", () => {
  it("is offered while the job runs, to whoever may operate", () => {
    for (const kind of ["drill", "route", "gcode"]) {
      expect(jobActions({ kind, state: "running" }, "operator").pause, kind).toBe(true);
      expect(jobActions({ kind, state: "running" }, "viewer").pause, kind).toBe(false);
      expect(jobActions({ kind, state: "connecting" }, "operator").pause, kind).toBe(false);
    }
  });

  it("goes on with Resume from each of its waits, one answer for each, while a tool change keeps Confirm", () => {
    for (const pause of [{ kind: "hold" }, { kind: "resume", power_on: true }, { kind: "resume", plunge: true }]) {
      expect(waiting("drill", pause)).toMatchObject({ pause: false, confirm: false, resume: true, cancel: true });
    }
    expect(waiting("drill", { kind: "tool_change", tool: 2 })).toMatchObject({ confirm: true, resume: false });
    expect(waiting("route", { kind: "spindle_start" })).toMatchObject({ confirm: true, resume: false });
  });

  it("says each wait apart from those of a G-code job, in the eight languages, with the name of the button", () => {
    expect(pauseKey({ kind: "hold" }, "drill")).toBe("pause_job_hold");
    expect(pauseKey({ kind: "resume", power_on: true }, "route")).toBe("pause_job_power_on");
    expect(pauseKey({ kind: "resume", plunge: true }, "drill")).toBe("pause_job_plunge");
    expect(pauseKey({ kind: "hold" }, "gcode")).toBe("pause_hold");
    expect(pauseKey({ kind: "resume", power_on: true }, "gcode")).toBe("pause_power_on");
    for (const lang of LANGS) {
      const button = text(lang, "act_resume");
      for (const key of ["pause_job_hold", "pause_job_power_on", "pause_job_plunge", "pause_power_on", "pause_plunge"] as const) {
        expect(text(lang, key), `${key}/${lang}`).toContain(button);
      }
    }
  });
});

describe("the radius of the cutter", () => {
  const view = (over: Partial<JobView>): JobView => ({ kind: "route", name: "r", tools: [], holes: [], paths: [], bounds_mm: null, items: 0, hole_ends: [], estimate_s: null, travel_mm: null, ...over });

  it("is said when the paths were moved, and as a warning when they were taken as sent", () => {
    expect(startSummary(view({ cutter_applied: true })).cutterApplied).toBe(true);
    expect(startSummary(view({})).cutterApplied).toBe(false);
    const sent = startSummary(view({ cutter_applied: false, warnings: [{ code: "cutter_paths_as_sent", values: [] }] }));
    expect(sent.cutterApplied).toBe(false);
    expect(sent.warnings.map((w) => w.key)).toEqual([warningKey("cutter_paths_as_sent")]);
    for (const lang of LANGS) expect(text(lang, "warn_cutter_paths_as_sent").length).toBeGreaterThan(10);
  });
});
