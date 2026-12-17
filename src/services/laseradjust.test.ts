// =============================================================================
// EH3D-STUDIO - src/services/laseradjust.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The live adjustment of a laser job that runs: what a machine says about it, the percents a person may type and the answer of the server. Stand-in data, no real server or laser. */
import { describe, expect, it } from "vitest";
import { ROWS } from "../texts";
import { ADJUST_FLOOR, adjustBody, readAdjusted, readLiveAdjust } from "./laseradjust";

const DETAIL = { live_adjust: { enabled: true, job: "job-7", now: { power_pct: 100, speed_pct: 100 }, bounds: { power_pct: { min: 10, max: 100 }, speed_pct: { min: 100, max: 150 } } } };

describe("what a machine says about the live adjustment", () => {
  it("reads the switch, the job, what it is set to and the bounds", () => {
    const live = readLiveAdjust(DETAIL)!;
    expect(live.enabled).toBe(true);
    expect(live.job).toBe("job-7");
    expect([live.powerPct, live.speedPct]).toEqual([100, 100]);
    expect(live.power).toEqual({ min: 10, max: 100 });
    expect(live.speed).toEqual({ min: 100, max: 150 });
  });

  it("is null for a machine that says nothing, and has no job and no bounds when none is active", () => {
    expect(readLiveAdjust({})).toBeNull();
    expect(readLiveAdjust(null)).toBeNull();
    const idle = readLiveAdjust({ live_adjust: { enabled: false, job: null, now: null, bounds: null } })!;
    expect(idle).toMatchObject({ enabled: false, job: null, powerPct: null, speedPct: null, power: null, speed: null });
  });

  it("never widens the bounds past what the server takes whatever the machine says", () => {
    const live = readLiveAdjust({ live_adjust: { enabled: true, job: "j", bounds: { power_pct: { min: 1, max: 900 }, speed_pct: { min: 50, max: 5 } } } })!;
    expect(live.power).toEqual({ min: ADJUST_FLOOR, max: 200 });
    expect(live.speed).toBeNull();
  });
});

describe("the percents a person may type", () => {
  const live = readLiveAdjust(DETAIL)!;

  it("takes whole percents inside the bounds, one of them or both", () => {
    expect(adjustBody("60", "", live)).toEqual({ ok: true, body: { power_pct: 60 } });
    expect(adjustBody("", "120", live)).toEqual({ ok: true, body: { speed_pct: 120 } });
    expect(adjustBody(" 80 ", "110", live)).toEqual({ ok: true, body: { power_pct: 80, speed_pct: 110 } });
  });

  it("refuses an empty request, a number that is not whole and a value outside the bounds, before anything is sent", () => {
    expect(adjustBody("", " ", live)).toEqual({ ok: false, field: "both", problem: "empty" });
    expect(adjustBody("12.5", "", live)).toEqual({ ok: false, field: "power", problem: "not_whole" });
    expect(adjustBody("abc", "", live)).toEqual({ ok: false, field: "power", problem: "not_whole" });
    expect(adjustBody("-5", "", live)).toEqual({ ok: false, field: "power", problem: "not_whole" });
    expect(adjustBody("9", "", live)).toEqual({ ok: false, field: "power", problem: "below" });
    expect(adjustBody("101", "", live)).toEqual({ ok: false, field: "power", problem: "above" });
    expect(adjustBody("", "99", live)).toEqual({ ok: false, field: "speed", problem: "below" });
    expect(adjustBody("", "151", live)).toEqual({ ok: false, field: "speed", problem: "above" });
  });

  it("sends nothing for a value that has no bounds", () => {
    const noBounds = readLiveAdjust({ live_adjust: { enabled: true, job: "j", bounds: null } })!;
    expect(adjustBody("50", "", noBounds)).toEqual({ ok: false, field: "power", problem: "no_bounds" });
  });
});

describe("the answer of the server", () => {
  it("reads the job, the values in force, where they were applied and the bounds", () => {
    const a = readAdjusted({ job: "job-7", power_pct: 60, speed_pct: 100, was: { power_pct: 100, speed_pct: 100 }, applied_to: "simulator", bounds: { power_pct: { min: 10, max: 100 }, speed_pct: { min: 100, max: 150 } } })!;
    expect(a).toMatchObject({ job: "job-7", powerPct: 60, speedPct: 100, appliedTo: "simulator" });
    expect(a.speed).toEqual({ min: 100, max: 150 });
  });

  it("is null when it is not an adjustment", () => {
    expect(readAdjusted({ ok: true })).toBeNull();
    expect(readAdjusted([])).toBeNull();
  });
});

describe("the texts of the panel", () => {
  it("has every text in the eight languages with the same placeholders", () => {
    const keys = Object.keys(ROWS).filter((k) => k.startsWith("la_"));
    expect(keys.length).toBeGreaterThanOrEqual(20);
    for (const k of keys) {
      const row = (ROWS as Record<string, readonly string[]>)[k]!;
      expect(row, k).toHaveLength(8);
      const marks = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort().join(",");
      for (const text of row) {
        expect(text.trim(), k).not.toBe("");
        expect(marks(text), k).toBe(marks(row[0]!));
      }
    }
  });
});
