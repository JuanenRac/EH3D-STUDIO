// =============================================================================
// EH3D-STUDIO - src/services/sharedwork.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
import { describe, expect, it } from "vitest";
import {
  FARM_MAX_COPIES,
  SLICE_MAX_MESH_BYTES,
  boundedNumber,
  checkFarm,
  checkNewTask,
  idempotencyKey,
  parseArtifacts,
  parseFarm,
  parseGerberFindings,
  parseGerberLayers,
  parseShares,
  parseSharedProjects,
  parseSlice,
  parseTaskKinds,
  parseTasks,
  readGerberFindings,
  removeShare,
  shareTarget,
  sliceBody,
  sliceFileOk,
  toBase64,
} from "./sharedwork";
import { ServiceHttp } from "./http";
import { fakeServer } from "./testkit";

describe("the Gerber answers", () => {
  it("reads the layers, the board and what the server did not say as unknown", () => {
    const r = parseGerberLayers({ job: "w-1", kind: "load", layers: [{ name: "a.gtl", function: "copper_top", units: "mm", bbox_mm: { min_x: 1, min_y: 2, max_x: 11.5, max_y: 7 }, tracks: 3, holes: [1, 2] }, "junk"], board: { width_mm: 10 } });
    expect(r.layers).toHaveLength(1);
    expect(r.layers[0]).toMatchObject({ name: "a.gtl", func: "copper_top", widthMm: 10.5, heightMm: 5, tracks: 3, holes: 2, flashes: null, regions: null });
    expect(r.board).toEqual({ widthMm: 10, heightMm: null });
    expect(parseGerberLayers({ layers: [{ name: "x" }] }).board).toBeNull();
    expect(() => parseGerberLayers({})).toThrow("bad_response");
  });

  it("reads a page of findings and drops a severity it does not know", () => {
    const p = parseGerberFindings({ job: "w", findings: [{ rule: "r", severity: "fatal", layer: "l", x: 1, y: "2", message: "m" }, { rule: "q", severity: "error" }], matched: 9, offset: 0, limit: 2, more: true, verdict: "fail", findings_total: 9, truncated: true });
    expect(p.findings[0]).toMatchObject({ severity: "", x: 1, y: null, value: null });
    expect(p.findings[1].severity).toBe("error");
    expect(p).toMatchObject({ matched: 9, more: true, verdict: "fail", total: 9, truncated: true });
    expect(parseGerberFindings({ findings: [], verdict: "maybe" }).verdict).toBeNull();
    expect(() => parseGerberFindings({ findings: 3 })).toThrow("bad_response");
  });

  it("asks for a page with its filters and a limit, and encodes the job", async () => {
    const server = fakeServer({ "GET /work/jobs/w%2F1/findings": () => ({ job: "w", findings: [], matched: 0, offset: 5, limit: 50, more: false }) });
    const http = new ServiceHttp(() => "t", server.fetcher, { retries: 0 }, async () => undefined);
    await readGerberFindings(http, "w/1", { severity: "warning", rule: "clearance", layer: "top.gtl", limit: 50, offset: 5 });
    const c = server.calls[0];
    expect(Object.fromEntries(c.query)).toEqual({ severity: "warning", rule: "clearance", layer: "top.gtl", limit: "50", offset: "5" });
  });
});

describe("sharing", () => {
  it("reads who a thing is shared with and ignores what has no name", () => {
    expect(parseShares([{ who: "bob", access: "write" }, { who: "token:t1" }, { access: "read" }, 4])).toEqual([
      { who: "bob", access: "write" },
      { who: "token:t1", access: "read" },
    ]);
    expect(() => parseShares({})).toThrow("bad_response");
  });

  it("takes a user name or the token of a program and nothing else", () => {
    expect(shareTarget(" ana ")).toEqual({ user: "ana" });
    expect(shareTarget("ana.b-c_d")).toEqual({ user: "ana.b-c_d" });
    expect(shareTarget("token:t-77")).toEqual({ token: "t-77" });
    for (const bad of ["", "   ", "a/b", "../x", "token:", "token:a b", "-ana", "a".repeat(65), "ana;rm"]) expect(shareTarget(bad), bad).toBeNull();
  });

  it("keeps the shares of a project as unknown when the server leaves them out", () => {
    const [a, b] = parseSharedProjects([{ id: "p1", name: "A", owner: "ana", head: 2, shares: [{ who: "bob", access: "read" }] }, { id: "p2", name: "B", owner: "cy" }, { name: "no id" }]);
    expect(a.shares).toHaveLength(1);
    expect(b.shares).toBeNull();
    expect(b.head).toBeNull();
  });

  it("encodes who in the path of a withdrawal", async () => {
    const server = fakeServer({ "DELETE /artifacts/a-1/shares/token%3At-1": () => ({ ok: true }) });
    const http = new ServiceHttp(() => "t", server.fetcher, { retries: 0 }, async () => undefined);
    await removeShare(http, "artifacts", "a-1", "token:t-1");
    expect(server.calls[0].method).toBe("DELETE");
  });

  it("reads artifacts with the size as unknown when not said", () => {
    const [a] = parseArtifacts([{ artifact_id: "a-1", name: "n", format: "text/plain", owner: "o", retention: "pinned" }, { name: "x" }]);
    expect(a).toMatchObject({ id: "a-1", size: null, retention: "pinned" });
    expect(() => parseArtifacts(null)).toThrow("bad_response");
  });
});

describe("the tasks", () => {
  it("reads the tasks, the progress and the engines", () => {
    const tasks = parseTasks([{ id: "t-1", kind: "k", name: "n", state: "running", progress: { done: 2, total: 8 } }, { id: "t-2", kind: "k", state: "weird" }]);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ state: "running", progressDone: 2, progressTotal: 8 });
    expect(parseTaskKinds({ kinds: [{ kind: "a", available: true, version: "2" }, { kind: "b" }] })).toEqual([
      { kind: "a", available: true, version: "2" },
      { kind: "b", available: false, version: "" },
    ]);
  });

  it("makes the body of a new task and refuses what the contract refuses", () => {
    expect(checkNewTask({ kind: "selftest", name: " x ", params: '{"a":1}', project: "a-1" })).toEqual({ ok: true, body: { kind: "selftest", name: "x", params: { a: 1 }, project: "a-1" } });
    expect(checkNewTask({ kind: "selftest", name: "", params: "", project: "" })).toEqual({ ok: true, body: { kind: "selftest" } });
    expect(checkNewTask({ kind: "Bad Kind", name: "", params: "", project: "" })).toEqual({ ok: false, reason: "kind" });
    expect(checkNewTask({ kind: "k", name: "n".repeat(81), params: "", project: "" })).toEqual({ ok: false, reason: "name" });
    expect(checkNewTask({ kind: "k", name: "", params: "[1]", project: "" })).toEqual({ ok: false, reason: "params" });
    expect(checkNewTask({ kind: "k", name: "", params: "{", project: "" })).toEqual({ ok: false, reason: "params" });
    expect(checkNewTask({ kind: "k", name: "", params: "", project: "a/b" })).toEqual({ ok: false, reason: "project" });
  });

  it("gives a different key to each attempt", () => {
    expect(idempotencyKey()).not.toBe(idempotencyKey());
    expect(idempotencyKey().length).toBeLessThanOrEqual(128);
  });
});

describe("the slicer", () => {
  it("takes only STL and 3MF, not empty and not over the size Studio sends", () => {
    expect(sliceFileOk("Part.STL", 10)).toBe("ok");
    expect(sliceFileOk("a.3mf", 10)).toBe("ok");
    expect(sliceFileOk("a.obj", 10)).toBe("kind");
    expect(sliceFileOk("a.stl", 0)).toBe("empty");
    expect(sliceFileOk("a.stl", SLICE_MAX_MESH_BYTES + 1)).toBe("size");
  });

  it("takes a number between its limits with at most three decimals", () => {
    expect(boundedNumber("0,2", 0.05, 1)).toBe(0.2);
    expect(boundedNumber("0", 0, 100)).toBe(0);
    for (const bad of ["", "1e2", "-1", "0.0001", "101", "x", "0.04"]) expect(boundedNumber(bad, 0.05, 100), bad).toBeNull();
  });

  it("builds a request that only makes a program, with the printer as the profile", () => {
    expect(sliceBody({ base64: "QQ==", machine: "p1", keep: false })).toEqual({ mesh: { base64: "QQ==" }, profile: { machine: "p1" }, engine: "builtin", output: "view", format: "gcode" });
    expect(sliceBody({ artifact: "a-1", machine: "p1", layerMm: 0.2, infillPct: 0, keep: true, artifactName: "x.gcode" })).toEqual({ mesh: { artifact: "a-1" }, profile: { machine: "p1", layer_mm: 0.2, infill_pct: 0 }, engine: "builtin", output: "artifact", format: "gcode", artifact_name: "x.gcode" });
  });

  it("reads the outcome and encodes bytes in base64 whatever their size", () => {
    expect(parseSlice({ engine: "builtin", layers: 3, gcode: "G28", artifact: { artifact_id: "a-9" } })).toMatchObject({ layers: 3, gcode: "G28", artifactId: "a-9", estimateS: null });
    expect(() => parseSlice(null)).toThrow("bad_response");
    const big = new Uint8Array(100000).fill(65);
    expect(atob(toBase64(big))).toBe("A".repeat(100000));
  });
});

describe("the copies", () => {
  const ok = { request: '{"kind":"gcode"}', copies: "2", name: "", machines: [] as string[] };

  it("builds the body, leaving out what was not given", () => {
    expect(checkFarm(ok)).toEqual({ ok: true, body: { request: { kind: "gcode" }, copies: 2 } });
    expect(checkFarm({ ...ok, copies: "", name: " job ", machines: ["p1", "p2"] })).toEqual({ ok: true, body: { request: { kind: "gcode" }, copies: 1, name: "job", machines: ["p1", "p2"] } });
  });

  it("refuses what the server refuses, before sending", () => {
    expect(checkFarm({ ...ok, request: "{" })).toEqual({ ok: false, reason: "request" });
    expect(checkFarm({ ...ok, request: "[]" })).toEqual({ ok: false, reason: "request" });
    for (const c of ["0", "17", "1.5", "x", "-1"]) expect(checkFarm({ ...ok, copies: c }), c).toEqual({ ok: false, reason: "copies" });
    expect(FARM_MAX_COPIES).toBe(16);
    expect(checkFarm({ ...ok, name: "n".repeat(81) })).toEqual({ ok: false, reason: "name" });
    expect(checkFarm({ ...ok, machines: ["Bad Id"] })).toEqual({ ok: false, reason: "machines" });
  });

  it("reads where each copy went and who refused", () => {
    const r = parseFarm({ jobs: [{ id: "w-1", machine: "p1" }, {}], unplaced: 2, tried: [{ machine: "p2", error: "out_of_travel", detail: "d" }, { machine: "p3", code: "x", reason: "y" }], confirm: "z" });
    expect(r.placed).toEqual([{ jobId: "w-1", machine: "p1" }]);
    expect(r.unplaced).toBe(2);
    expect(r.tried).toEqual([
      { machine: "p2", code: "out_of_travel", reason: "d" },
      { machine: "p3", code: "x", reason: "y" },
    ]);
    expect(() => parseFarm({})).toThrow("bad_response");
  });
});
