// =============================================================================
// EH3D-STUDIO - src/stopanswer.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* What a page says after a stop, and whether a stop can be pressed while another order is on its way, against doubles of the server. Nothing here has run against a machine. */
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { text as say } from "./i18n";
import type { Api } from "./api";
import { BambuOrdersCard } from "./components/BambuOrders";
import { PrinterMachinesCard } from "./components/PrinterMachines";
import { StopAll } from "./components/StopAll";
import { JobPage } from "./pages/JobDetail";
import { JobsPage } from "./pages/Monitor";
import { WorkPage } from "./pages/WorkPage";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./services/testkit";
import type { Handler } from "./services/testkit";
import type { WorkMachineInfo } from "./services/types";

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

async function settle(times = 6) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

async function show(ui: ReactNode, routes: Record<string, Handler>, api: Partial<Record<keyof Api, unknown>> = {}) {
  const server = fakeServer(routes);
  const said: [string, string | undefined][] = [];
  const app = { ...makeApp("operator"), api: api as unknown as Api, say: (m: string, k?: "ok" | "error") => void said.push([m, k]) };
  const services = makeServices(server.fetcher, "operator");
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={app} services={services}>{ui}</Providers>));
  await settle();
  const sent = () => server.calls.filter((c) => c.method !== "GET").map((c) => `${c.method} ${c.path}`);
  return { server, said, sent };
}

const button = (name: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement | undefined;
const buttons = (name: string) => [...box!.querySelectorAll("button")].filter((b) => b.textContent?.trim() === name) as HTMLButtonElement[];

async function click(el: Element | undefined | null) {
  expect(el, "the element to click").toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
}

const never = () => new Promise<never>(() => undefined);
const words = (outcome: string, extra: Record<string, unknown> = {}) => ({ ok: outcome === "stopped" || outcome === "asked", stopped: outcome === "stopped", asked: "emergency_stop", outcome, evidence: "none", job: null, latched: true, detail: "", ...extra });

// ---- the emergency stop of one machine

const PRINTER: WorkMachineInfo = { id: "p1", name: "Printer", plugin: "printer3d", state: "busy", job: "w-1", detail: {} };

async function emergency(answer: Handler) {
  const p = await show(<WorkPage route="" />, {
    "GET /work/machines": () => ({ machines: [PRINTER] }),
    "GET /plugins": () => ({ plugins: [] }),
    "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 200, items: [] }),
    "GET /notifications": () => ({ notifications: [] }),
    "POST /work/machines/p1/emergency-stop": answer,
  });
  await click([...box!.querySelectorAll("[role=tab]")].find((t) => t.textContent === "Machines"));
  await click(button("Emergency stop"));
  return { ...p, last: () => p.said[p.said.length - 1], lost: () => box!.querySelector("[data-estop-lost=p1]")?.textContent ?? null };
}

describe("what is said after the emergency stop of one machine", () => {
  it("says stopped only for stopped, and tells a simulation apart", async () => {
    let p = await emergency(() => words("stopped", { evidence: "printer" }));
    expect(p.last()).toEqual(["Printer: stopped (confirmed).", "ok"]);
    await act(async () => root!.unmount());
    p = await emergency(() => words("stopped", { evidence: "simulator" }));
    expect(p.last()).toEqual(["Printer: stopped, in the simulation only.", "ok"]);
  });

  it("says that a stop that was only sent is not confirmed", async () => {
    const p = await emergency(() => words("asked"));
    expect(p.last()?.[0]).toContain("stop sent, not confirmed");
    expect(p.last()?.[1]).toBe("error");
    expect(p.lost()).toBeNull();
  });

  it("says that the server had nothing to stop", async () => {
    const p = await emergency(() => words("idle"));
    expect(p.last()?.[0]).toContain("had nothing to stop and sent nothing");
  });

  for (const outcome of ["not_reached", "error", "no_answer", "refused", "a_new_word"]) {
    it(`keeps a box for a stop that ended as ${outcome}`, async () => {
      const p = await emergency(() => words(outcome, { detail: "connection refused" }));
      expect(p.lost()).toContain("STOP NOT DELIVERED");
      expect(p.lost()).toContain("connection refused");
      expect(p.last()?.[1]).toBe("error");
    });
  }

  it("keeps a box when a server from before says that the printer was not reached", async () => {
    const p = await emergency(() => ({ stopped: true, latched: true, printer_reached: false, why: "connection refused" }));
    expect(p.lost()).toContain("STOP NOT DELIVERED");
    expect(p.lost()).toContain("connection refused");
  });

  it("only says sent to a server from before, never stopped", async () => {
    const p = await emergency(() => ({ ok: true, stopped: true, latched: true }));
    expect(p.last()?.[0]).toContain("stop sent, not confirmed");
    expect(p.lost()).toBeNull();
  });

  it("does not read a 200 that is not an answer of the server as a stop", async () => {
    const p = await emergency(() => new Response("<html>portal</html>", { status: 200 }));
    expect(p.lost()).toContain("STOP NOT DELIVERED");
  });
});

// ---- the emergency stop of a machine that is already held

describe("a machine that the server holds", () => {
  it("keeps the emergency stop after a stop that was only sent, and sends it again", async () => {
    let latched = false;
    const p = await show(<WorkPage route="" />, {
      "GET /work/machines": () => ({ machines: [{ ...PRINTER, detail: latched ? { latched: true } : {} }] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 200, items: [] }),
      "GET /notifications": () => ({ notifications: [] }),
      "POST /work/machines/p1/emergency-stop": () => {
        latched = true;
        return words("asked");
      },
    });
    await click([...box!.querySelectorAll("[role=tab]")].find((t) => t.textContent === "Machines"));
    await click(button("Emergency stop"));
    expect(box!.textContent).toContain("Latched");
    await click(button("Emergency stop"));
    expect(p.sent()).toEqual(["POST /work/machines/p1/emergency-stop", "POST /work/machines/p1/emergency-stop"]);
  });
});

// ---- the stop of the machine of a job

const JOB = { id: "j1", machine: "m1", name: "Board", kind: "drill", state: "running", by: "ana", items_done: 1, items_total: 9, created: 1, estimate_s: 10 };
const lostAnswer = async () => words("not_reached", { detail: "no link" });
const jobsApi = { machines: async () => [], jobs: async () => [JOB], job: async () => JOB, stopMachine: lostAnswer };

describe("the stop of the machine of a job", () => {
  it("says on the list of jobs that the stop did not arrive", async () => {
    await show(<JobsPage />, {}, jobsApi);
    await click(button("Stop"));
    expect(box!.querySelector("[data-estop-lost=m1]")?.textContent).toContain("STOP NOT DELIVERED");
  });

  it("says on the page of the job that the stop did not arrive", async () => {
    await show(<JobPage id="j1" />, {}, jobsApi);
    await click(button("Stop"));
    expect(box!.querySelector("[data-estop-lost=m1]")?.textContent).toContain("STOP NOT DELIVERED");
  });

  it("keeps a box on the list and on the page of the job when the answer of the stop is not of the server", async () => {
    const unread = { ...jobsApi, stopMachine: async () => Promise.reject(new ApiError(200, "bad_response", "")) };
    await show(<JobsPage />, {}, unread);
    await click(button("Stop"));
    expect(box!.querySelector("[data-estop-lost=m1]")?.textContent).toContain("STOP NOT DELIVERED");
    await act(async () => root!.unmount());
    await show(<JobPage id="j1" />, {}, unread);
    await click(button("Stop"));
    expect(box!.querySelector("[data-estop-lost=m1]")?.textContent).toContain("STOP NOT DELIVERED");
  });

  it("names, with no report of the stop of all, a machine whose stop did not arrive", async () => {
    const api = {
      stopAll: async () => Promise.reject(new Error("no report")),
      fleet: async () => ({ machines: [{ id: "m1", name: "Driller" }] }),
      stopMachine: lostAnswer,
    };
    await show(<StopAll />, { "GET /work/machines": () => ({ machines: [] }) }, api);
    await click(box!.querySelector(".stopall-bar button"));
    await click(box!.querySelector(".stopall-bar button"));
    expect(box!.querySelector(".stopall-report")?.textContent).toContain("Driller");
  });
});

// ---- a stop while another order is on its way

describe("a stop or a switch off while another order is on its way", () => {
  it("leaves the stop of a job of the queue ready and sends it", async () => {
    const job = (id: string, state: string) => ({ id, machine: "p1", plugin: "demo", name: id, state, owner: "ana", created: 1 });
    const p = await show(<WorkPage route="" />, {
      "GET /work/machines": () => ({ machines: [] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 2, offset: 0, limit: 200, items: [job("waits", "queued"), job("runs", "running")] }),
      "GET /notifications": () => ({ notifications: [] }),
      "POST /work/jobs/waits/start": never,
      "POST /work/jobs/runs/cancel": () => ({ id: "runs", state: "stopping" }),
    });
    await click(button("Start"));
    await click(button("Sure?"));
    const stop = () => [...box!.querySelectorAll("tr")].find((r) => r.textContent?.includes("runs"))!.querySelector("button.danger") as HTMLButtonElement;
    expect(stop().disabled).toBe(false);
    await click(stop());
    await click(stop());
    expect(p.sent()).toEqual(["POST /work/jobs/waits/start", "POST /work/jobs/runs/cancel"]);
    // the start is still on its way: the stop did not free the other buttons
    expect(button("Start")!.disabled).toBe(true);
  });

  it("leaves the stop of a Bambu print ready and sends it", async () => {
    const machine: WorkMachineInfo = { id: "a1", name: "A1", plugin: "bambu", state: "idle", detail: { open_groups: ["light_fan", "print_control"], limits: { nozzle_max_c: 300, bed_max_c: 100, heat_max_s: 1800 } } };
    const p = await show(<BambuOrdersCard machines={[machine]} reload={() => {}} />, {
      "POST /work/machines/a1/bambu/light": never,
      "POST /work/machines/a1/bambu/print": () => ({}),
    });
    await click(button("Light on"));
    expect(button("Stop the print")!.disabled).toBe(false);
    await click(button("Stop the print"));
    await click(button("Sure?"));
    expect(p.sent()).toEqual(["POST /work/machines/a1/bambu/light", "POST /work/machines/a1/bambu/print"]);
    expect(button("Light on")!.disabled).toBe(true);
  });

  it("leaves a heater that is switched off ready while a target is on its way", async () => {
    const heaters = { heaters: [{ name: "hotend", current_c: 24, target_c: 0, power_pct: 0, limit_c: 300 }], history: [] };
    let puts = 0;
    await show(<PrinterMachinesCard machines={[{ id: "p1", name: "P", plugin: "printer3d", state: "idle" }]} />, {
      "GET /work/machines/p1/temperatures": () => heaters,
      "GET /work/machines/p1/layer": () => ({}),
      "PUT /work/machines/p1/temperatures": () => (++puts === 1 ? never() : {}),
    });
    await click(button("Show the heaters"));
    const input = box!.querySelector("input[inputmode=decimal]") as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "210");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(button("Set the target"));
    await click(button("Sure?"));
    expect(button("Switch the heater off")!.disabled).toBe(false);
    await click(button("Switch the heater off"));
    expect(puts).toBe(2);
  });

  it("does not call a head that is not a simulator simulation only", async () => {
    const node = { id: "head-1", kind: "head", name: "Head", address: "192.168.0.60:80", token: "", machine: "pnp-1", enabled: true, health: "ok", ready: true, polls: { ok: 1, failed: 0 }, last_error: "", status: null, evidence: "node" };
    await show(<WorkPage route="" />, {
      "GET /work/machines": () => ({ machines: [] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 200, items: [] }),
      "GET /notifications": () => ({ notifications: [] }),
      "GET /pnp/nodes": () => ({ nodes: [node], summary: {}, limits: { max: 16, poll_s: 5, silence_s: 30, timeout_s: 3, kinds: ["feeder", "head"] } }),
      "GET /pnp/nodes/head-1/outputs": () => ({
        actuators: [{ id: 1, configured: true, mode: "onoff", percent: 0, timed_out: false }],
        dispenser: { configured: false, phase: "idle", busy: false, pulses: 0 },
      }),
    }, { totpStatus: async () => ({ enabled: false }) });
    await click([...box!.querySelectorAll("[role=tab]")].find((t) => t.textContent === "Nodes"));
    await click(button("Outputs"));
    expect(box!.querySelector("button[name=off-1]")).toBeTruthy();
    expect(box!.textContent).not.toContain(say("en", "sim_only"));
  });

  it("leaves the outputs of a head switched off while a switch on is on its way", async () => {
    const orders: string[] = [];
    const node = { id: "head-1", kind: "head", name: "Head", address: "192.168.0.60:80", token: "", machine: "pnp-1", enabled: true, health: "ok", ready: true, polls: { ok: 1, failed: 0 }, last_error: "", status: null, evidence: "simulator" };
    await show(<WorkPage route="" />, {
      "GET /work/machines": () => ({ machines: [] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 200, items: [] }),
      "GET /notifications": () => ({ notifications: [] }),
      "GET /pnp/nodes": () => ({ nodes: [node], summary: {}, limits: { max: 16, poll_s: 5, silence_s: 30, timeout_s: 3, kinds: ["feeder", "head"] } }),
      "GET /pnp/nodes/head-1/outputs": () => ({
        actuators: [{ id: 1, configured: true, mode: "onoff", percent: 0, timed_out: false }],
        dispenser: { configured: false, phase: "idle", busy: false, pulses: 0 },
      }),
      "POST /pnp/nodes/head-1/actuator": (c) => {
        const percent = (c.body as { percent: number }).percent;
        orders.push(`actuator ${percent}`);
        return percent > 0 ? never() : { ok: true };
      },
    }, { totpStatus: async () => ({ enabled: false }) });
    await click([...box!.querySelectorAll("[role=tab]")].find((t) => t.textContent === "Nodes"));
    await click(button("Outputs"));
    await click(box!.querySelector("input[name=head-seen]"));
    await click(button("Switch on"));
    await click(button("Sure?"));
    const off = box!.querySelector("button[name=off-1]") as HTMLButtonElement;
    expect(off.disabled).toBe(false);
    await click(off);
    expect(orders).toEqual(["actuator 100", "actuator 0"]);
    expect(buttons("Switch on")[0].disabled).toBe(true);
  });
});
