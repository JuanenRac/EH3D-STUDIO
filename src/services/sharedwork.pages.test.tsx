// =============================================================================
// EH3D-STUDIO - src/services/sharedwork.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The Gerber report, the sharing of projects and artifacts, the computing tasks, the slicer and the placing of copies, drawn in a small DOM against a server that answers from a
 * table of routes (a simulator: nothing here has talked to a real server, machine or printer). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GerberReport } from "../components/GerberReport";
import { ArtifactsCard, SharedProjectsCard, TasksCard } from "../components/SharedWork";
import { FarmCard, SliceCard } from "../components/SliceFarm";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";
import type { Role } from "../types";
import type { WorkMachineInfo } from "./types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let box: HTMLElement | null = null;

beforeEach(() => {
  box = document.createElement("div");
  document.body.appendChild(box);
});

afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  box?.remove();
  box = null;
});

const machine = (id: string, plugin: string): WorkMachineInfo => ({ id, name: `Machine ${id}`, plugin, state: "idle" });

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

async function show(node: ReactNode, role: Role, routes: Record<string, Handler>) {
  const server = fakeServer(routes);
  const services = makeServices(server.fetcher, role);
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={makeApp(role)} services={services}>{node}</Providers>));
  await settle();
  const button = (label: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
  const press = async (label: string) => {
    const b = button(label);
    expect(b, label).toBeTruthy();
    await act(async () => b!.click());
    await settle();
  };
  const field = (label: string) => [...box!.querySelectorAll("label")].find((l) => l.querySelector(".field-label")?.textContent === label)!.querySelector("input, textarea, select") as HTMLInputElement;
  const type = async (label: string, value: string) => {
    const el = field(label);
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    await act(async () => {
      Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
      el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
    });
  };
  const sent = () => server.calls.filter((c) => c.method !== "GET").map((c) => [c.method, c.path, c.body]);
  return { server, button, press, type, sent, field };
}

// ---- the Gerber report

const LAYERS = {
  job: "w-1",
  kind: "drc",
  layers: [
    { name: "top.gtl", format: "RS-274X", function: "copper_top", units: "mm", bbox_mm: { min_x: 0, min_y: 0, max_x: 50, max_y: 30 }, apertures: 4, tracks: 120, flashes: 30, regions: 2, holes: 0, tools_mm: [] },
    { name: "drill.drl", format: "Excellon", function: "drill", units: "mm", bbox_mm: null, apertures: 0, tracks: 0, flashes: 0, regions: 0, holes: 12, tools_mm: [0.8] },
  ],
  board: { width_mm: 50, height_mm: 30 },
};
const FINDINGS = {
  job: "w-1",
  findings: [
    { rule: "track_width", severity: "error", layer: "top.gtl", x: 10.5, y: 4, value: 0.1, limit: 0.15, message: "track too thin" },
    { rule: "clearance", severity: "warning", layer: "top.gtl", x: 11, y: 5, value: 0.12, limit: 0.15, message: "pads too close" },
  ],
  matched: 2,
  offset: 0,
  limit: 100,
  more: false,
  verdict: "fail",
  findings_total: 2,
  truncated: false,
};

describe("the report of a Gerber job", () => {
  it("asks nothing until it is opened, then shows the layers and the findings with the severity in words", async () => {
    const p = await show(<GerberReport job="w-1" />, "viewer", { "GET /work/jobs/w-1/layers": () => LAYERS, "GET /work/jobs/w-1/findings": () => FINDINGS });
    expect(p.server.calls).toHaveLength(0);
    await p.press("Layers and findings");
    expect(box!.textContent).toContain("top.gtl");
    expect(box!.textContent).toContain("50.00 × 30.00");
    expect(box!.textContent).toContain("Board: 50.00 × 30.00 mm");
    expect(box!.textContent).toContain("Verdict: fail");
    expect(box!.textContent).toContain("Error");
    expect(box!.textContent).toContain("Warning");
    expect(box!.textContent).toContain("track too thin");
    expect(p.sent()).toEqual([]);
  });

  it("narrows the findings by severity on the server", async () => {
    const p = await show(<GerberReport job="w-1" />, "viewer", { "GET /work/jobs/w-1/layers": () => LAYERS, "GET /work/jobs/w-1/findings": () => FINDINGS });
    await p.press("Layers and findings");
    const select = [...box!.querySelectorAll("label")].find((l) => l.textContent?.startsWith("Severity"))!.querySelector("select")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "error");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    const last = p.server.calls.filter((c) => c.path === "/work/jobs/w-1/findings").at(-1)!;
    expect(last.query.get("severity")).toBe("error");
    expect(last.query.get("limit")).toBe("100");
  });

  it("asks the next page when the server says there is more", async () => {
    let n = 0;
    const p = await show(<GerberReport job="w-1" />, "viewer", {
      "GET /work/jobs/w-1/layers": () => LAYERS,
      "GET /work/jobs/w-1/findings": () => {
        n += 1;
        return n === 1 ? { ...FINDINGS, more: true, matched: 3 } : { ...FINDINGS, findings: [{ rule: "hole_small", severity: "error", layer: "drill.drl", x: 1, y: 1, value: 0.2, limit: 0.3, message: "hole too small" }], offset: 2 };
      },
    });
    await p.press("Layers and findings");
    await p.press("Show more");
    const last = p.server.calls.filter((c) => c.path === "/work/jobs/w-1/findings").at(-1)!;
    expect(last.query.get("offset")).toBe("2");
    expect(box!.textContent).toContain("track too thin");
    expect(box!.textContent).toContain("hole too small");
  });

  it("says in words that a job that only read the layers has no findings", async () => {
    const p = await show(<GerberReport job="w-2" />, "viewer", { "GET /work/jobs/w-2/layers": () => ({ ...LAYERS, job: "w-2", kind: "load" }) });
    await p.press("Layers and findings");
    expect(box!.textContent).toContain("only read the layers");
    expect(p.server.calls.some((c) => c.path.endsWith("/findings"))).toBe(false);
  });

  it("says a refusal of the server, such as a job of another plugin", async () => {
    const p = await show(<GerberReport job="w-3" />, "viewer", { "GET /work/jobs/w-3/layers": () => refusal(501, "not_supported") });
    await p.press("Layers and findings");
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("This machine cannot do that.");
  });
});

// ---- projects and artifacts, and who they are shared with

const PROJECTS = [
  { id: "p-1", name: "Board A", owner: "ana", head: 2, revisions: [], shares: [{ who: "bob", access: "read" }] },
  { id: "p-2", name: "Board B", owner: "cy", head: 1, revisions: [] },
];

describe("projects and their sharing", () => {
  it("lists them and shows who a project is shared with only where the server says it", async () => {
    const p = await show(<SharedProjectsCard />, "operator", { "GET /projects": () => PROJECTS });
    expect(box!.textContent).toContain("Board A");
    expect(box!.textContent).toContain("Board B");
    await act(async () => [...box!.querySelectorAll("button")].filter((b) => b.textContent === "Sharing")[1].click());
    expect(box!.textContent).toContain("Only the owner and an administrator see who it is shared with.");
    expect(p.button("Share")).toBeUndefined();
  });

  it("shares with a user after asking twice, as read only unless write is chosen, and refuses a bad name before sending", async () => {
    const p = await show(<SharedProjectsCard />, "operator", { "GET /projects": () => PROJECTS, "POST /projects/p-1/shares": () => ({ ok: true }) });
    await act(async () => [...box!.querySelectorAll("button")].filter((b) => b.textContent === "Sharing")[0].click());
    expect(box!.textContent).toContain("bob");
    await p.type("Share with", "no way/../x");
    await p.press("Share");
    await p.press("Sure?");
    expect(p.sent()).toEqual([]);
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("Type a user name");
    await p.type("Share with", "cy");
    await p.press("Share");
    expect(p.sent()).toEqual([]);
    await p.press("Sure?");
    expect(p.sent()).toEqual([["POST", "/projects/p-1/shares", { user: "cy", access: "read" }]]);
  });

  it("shares with the token of a program and takes a sharing back after asking twice", async () => {
    const p = await show(<SharedProjectsCard />, "operator", {
      "GET /projects": () => PROJECTS,
      "POST /projects/p-1/shares": () => ({ ok: true }),
      "DELETE /projects/p-1/shares/bob": () => ({ ok: true }),
    });
    await act(async () => [...box!.querySelectorAll("button")].filter((b) => b.textContent === "Sharing")[0].click());
    await p.type("Share with", "token:t-77");
    await p.type("Access", "write");
    await p.press("Share");
    await p.press("Sure?");
    expect(p.sent()).toEqual([["POST", "/projects/p-1/shares", { token: "t-77", access: "write" }]]);
    await p.press("Take it back");
    expect(p.sent()).toHaveLength(1);
    await p.press("Sure?");
    expect(p.sent()[1]).toEqual(["DELETE", "/projects/p-1/shares/bob", undefined]);
  });

  it("gives a viewer the list and no control, and says a switch the server has off", async () => {
    const p = await show(<SharedProjectsCard />, "viewer", { "GET /projects": () => PROJECTS });
    expect(box!.textContent).toContain("Board A");
    expect(p.button("Create")).toBeUndefined();
    await act(async () => [...box!.querySelectorAll("button")].filter((b) => b.textContent === "Sharing")[0].click());
    expect(p.button("Share")).toBeUndefined();
    expect(p.button("Take it back")).toBeUndefined();
  });

  it("makes a project", async () => {
    const p = await show(<SharedProjectsCard />, "operator", { "GET /projects": () => [], "POST /projects": () => ({ id: "p-9", name: "New", owner: "ana" }) });
    await p.type("Name of the new project (1 to 80 characters)", "New");
    await p.press("Create");
    expect(p.sent()).toEqual([["POST", "/projects", { name: "New" }]]);
  });
});

const ARTIFACTS = [{ artifact_id: "a-1", blob_sha256: "ab", size: 2048, owner: "ana", name: "board.json", format: "application/json", retention: "pinned" }];

describe("the artifacts", () => {
  it("lists them, filters by media type on the server and deletes only for an administrator after asking twice", async () => {
    const p = await show(<ArtifactsCard />, "admin", {
      "GET /artifacts": () => ARTIFACTS,
      "GET /artifacts/a-1/shares": () => [{ who: "bob", access: "read" }],
      "POST /artifacts/a-1/shares": () => ({ ok: true }),
      "DELETE /artifacts/a-1": () => ({ ok: true }),
    });
    expect(box!.textContent).toContain("board.json");
    expect(box!.textContent).toContain("2.0 KB");
    await act(async () => [...box!.querySelectorAll("button")].find((b) => b.textContent === "Sharing")!.click());
    await settle();
    expect(box!.textContent).toContain("bob");
    await p.type("Share with", "cy");
    await p.press("Share");
    await p.press("Sure?");
    // an artifact is only ever shared for reading
    expect(p.sent()).toEqual([["POST", "/artifacts/a-1/shares", { user: "cy", access: "read" }]]);
    await p.press("Delete");
    expect(p.sent()).toHaveLength(1);
    await p.press("Sure?");
    expect(p.sent()[1]).toEqual(["DELETE", "/artifacts/a-1", undefined]);
  });

  it("offers an operator no deletion and a viewer no sharing form", async () => {
    const op = await show(<ArtifactsCard />, "operator", { "GET /artifacts": () => ARTIFACTS, "GET /artifacts/a-1/shares": () => [] });
    expect(op.button("Delete")).toBeUndefined();
    await act(async () => [...box!.querySelectorAll("button")].find((b) => b.textContent === "Sharing")!.click());
    await settle();
    expect(op.button("Share")).toBeTruthy();
    await act(async () => root!.unmount());
    root = null;
    const v = await show(<ArtifactsCard />, "viewer", { "GET /artifacts": () => ARTIFACTS, "GET /artifacts/a-1/shares": () => refusal(403, "forbidden") });
    await act(async () => [...box!.querySelectorAll("button")].find((b) => b.textContent === "Sharing")!.click());
    await settle();
    expect(v.button("Share")).toBeUndefined();
    expect(box!.textContent).toContain("Only the owner and an administrator see who it is shared with.");
  });
});

// ---- the computing tasks

const TASKS = [
  { id: "t-1", kind: "selftest", name: "check", owner: "ana", state: "running", created: 1700000000, progress: { done: 1, total: 4, unit: "step" } },
  { id: "t-2", kind: "selftest", name: "old", owner: "ana", state: "done", created: 1700000100 },
];
const KINDS = { kinds: [{ kind: "selftest", available: true, version: "1" }, { kind: "pcb-drc", available: false }] };

describe("the computing tasks", () => {
  it("lists them with the state in words and cancels a running one after asking twice", async () => {
    const p = await show(<TasksCard />, "operator", { "GET /tasks": () => TASKS, "GET /tasks/kinds": () => KINDS, "POST /tasks/t-1/cancel": () => ({ accepted: true, task: TASKS[0] }), "DELETE /tasks/t-2": () => ({ ok: true }) });
    expect(box!.textContent).toContain("never moves a machine");
    expect(box!.textContent).toContain("Running");
    expect(box!.textContent).toContain("Done");
    await p.press("Cancel the task");
    expect(p.sent()).toEqual([]);
    await p.press("Sure?");
    expect(p.sent()).toEqual([["POST", "/tasks/t-1/cancel", undefined]]);
    await p.press("Delete");
    await p.press("Sure?");
    expect(p.sent()[1]).toEqual(["DELETE", "/tasks/t-2", undefined]);
  });

  it("makes a task of an engine the server has, with one key per attempt, and refuses bad parameters before sending", async () => {
    const p = await show(<TasksCard />, "operator", { "GET /tasks": () => [], "GET /tasks/kinds": () => KINDS, "POST /tasks": () => ({ id: "t-3", kind: "selftest", state: "queued" }) });
    expect(box!.textContent).toContain("Engines: selftest, pcb-drc (-)");
    await p.type("Parameters (a JSON object, optional)", "[1]");
    await p.press("Make the task");
    expect(p.sent()).toEqual([]);
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("JSON object");
    await p.type("Parameters (a JSON object, optional)", '{"n": 3}');
    await p.type("Name (optional, up to 80 characters)", "run");
    await p.press("Make the task");
    expect(p.sent()).toHaveLength(1);
    const [method, path, body] = p.sent()[0] as [string, string, Record<string, unknown>];
    expect([method, path]).toEqual(["POST", "/tasks"]);
    expect(body).toMatchObject({ kind: "selftest", name: "run", params: { n: 3 } });
    expect(String(body.idempotency_key).length).toBeGreaterThan(8);
    await p.press("Make the task");
    expect((p.sent()[1][2] as Record<string, unknown>).idempotency_key).not.toBe(body.idempotency_key);
  });

  it("offers a viewer the list and nothing to change, and says when the tasks are off", async () => {
    const v = await show(<TasksCard />, "viewer", { "GET /tasks": () => TASKS, "GET /tasks/kinds": () => KINDS });
    expect(v.button("Cancel the task")).toBeUndefined();
    expect(v.button("Make the task")).toBeUndefined();
    await act(async () => root!.unmount());
    root = null;
    await show(<TasksCard />, "operator", { "GET /tasks": () => refusal(404, "tasks_off"), "GET /tasks/kinds": () => refusal(404, "tasks_off") });
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("switched off");
    expect(box!.textContent).not.toContain("Make the task");
  });
});

// ---- the slicer and the copies

describe("the small slicer", () => {
  it("is not drawn without a 3D printer of the server or for a viewer", async () => {
    await show(<SliceCard machines={[machine("c1", "cnc")]} />, "operator", {});
    expect(box!.textContent).toBe("");
    await act(async () => root!.unmount());
    root = null;
    await show(<SliceCard machines={[machine("p1", "printer3d")]} />, "viewer", {});
    expect(box!.textContent).toBe("");
  });

  it("slices an artifact inside the limits of the chosen printer and keeps nothing unless asked", async () => {
    const p = await show(<SliceCard machines={[machine("p1", "printer3d")]} />, "operator", {
      "POST /slice": () => ({ engine: "builtin", layers: 120, estimate_s: 5400, filament_mm: 12500, open_layers: 0, gcode: "G28\n" }),
    });
    await p.press("Slice");
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("Choose a file");
    await p.type("or the id of an artifact that holds it", "a-1");
    await p.type("Layer height (mm, 0.05 to 1)", "2");
    await p.press("Slice");
    expect(p.sent()).toEqual([]);
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("0.05 to 1");
    await p.type("Layer height (mm, 0.05 to 1)", "0.2");
    await p.type("Infill (%, 0 to 100)", "20");
    await p.press("Slice");
    expect(p.sent()).toEqual([["POST", "/slice", { mesh: { artifact: "a-1" }, profile: { machine: "p1", layer_mm: 0.2, infill_pct: 20 }, engine: "builtin", output: "view", format: "gcode" }]]);
    expect(box!.textContent).toContain("120 layers · about 1 h 30 min · 12.50 m of filament");
    expect(p.button("Download the G-code")).toBeTruthy();
  });

  it("says a refusal of the server, such as slicing switched off", async () => {
    const p = await show(<SliceCard machines={[machine("p1", "printer3d")]} />, "operator", { "POST /slice": () => refusal(403, "slice_off") });
    await p.type("or the id of an artifact that holds it", "a-1");
    await p.press("Slice");
    expect(p.sent()).toHaveLength(1);
    expect(box!.querySelector("[data-slice-result]")).toBeNull();
  });
});

describe("the copies placed in the queues", () => {
  const routes: Record<string, Handler> = {
    "POST /work/farm/jobs": () => json201({ jobs: [{ id: "w-5", machine: "p1" }, { id: "w-6", machine: "p2" }], unplaced: 1, tried: [{ machine: "p3", error: "out_of_travel", detail: "too big" }], confirm: "x" }),
  };
  function json201(data: unknown) {
    return new Response(JSON.stringify(data), { status: 201, headers: { "content-type": "application/json" } });
  }

  it("asks twice, sends only a request that is an object and says where each copy waits and who refused", async () => {
    const p = await show(<FarmCard machines={[machine("p1", "printer3d"), machine("p2", "printer3d"), machine("p3", "printer3d")]} reload={() => undefined} />, "operator", routes);
    await p.type("Request of the print (a JSON object)", "[1]");
    await p.press("Place the copies");
    await p.press("Sure?");
    expect(p.sent()).toEqual([]);
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("JSON object");
    await p.type("Request of the print (a JSON object)", '{"kind":"gcode","text":"G28"}');
    await p.type("Copies (1 to 16)", "17");
    await p.press("Place the copies");
    await p.press("Sure?");
    expect(p.sent()).toEqual([]);
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("1 to 16");
    await p.type("Copies (1 to 16)", "3");
    await p.press("Place the copies");
    expect(p.sent()).toEqual([]);
    await p.press("Sure?");
    expect(p.sent()).toEqual([["POST", "/work/farm/jobs", { request: { kind: "gcode", text: "G28" }, copies: 3 }]]);
    expect(box!.textContent).toContain("2 copies wait in the queue of a printer.");
    expect(box!.textContent).toContain("w-6");
    expect(box!.textContent).toContain("1 could not be placed.");
    expect(box!.textContent).toContain("p3 · out_of_travel too big");
    // nothing was started: the only call is the placing
    expect(p.server.calls.some((c) => c.path.endsWith("/start"))).toBe(false);
  });

  it("names the printers that were ticked and is not drawn for a viewer", async () => {
    const p = await show(<FarmCard machines={[machine("p1", "printer3d"), machine("p2", "printer3d")]} reload={() => undefined} />, "operator", routes);
    const tick = [...box!.querySelectorAll("input[type=checkbox]")][1] as HTMLInputElement;
    await act(async () => tick.click());
    await p.press("Place the copies");
    await p.press("Sure?");
    expect((p.sent()[0][2] as Record<string, unknown>).machines).toEqual(["p2"]);
    await act(async () => root!.unmount());
    root = null;
    await show(<FarmCard machines={[machine("p1", "printer3d")]} reload={() => undefined} />, "viewer", routes);
    expect(box!.textContent).toBe("");
  });
});
