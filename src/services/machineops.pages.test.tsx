// =============================================================================
// EH3D-STUDIO - src/services/machineops.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The heaters and the key of a 3D printer, the position of a CNC machine and the feeders of a pick-and-place machine, drawn in a small DOM against a server that answers from a
 * table of routes (a simulator: nothing here has talked to a real machine). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CncPositionCard } from "../components/CncPosition";
import { PnpFeedersCard } from "../components/PnpFeeders";
import { PrinterMachinesCard } from "../components/PrinterMachines";
import { heaterTarget, parseFeeders, parseHeaters, parsePosition } from "./machineops";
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
  const button = (label: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
  const press = async (label: string) => {
    const b = button(label);
    expect(b, label).toBeTruthy();
    await act(async () => b!.click());
    await settle();
  };
  const type = async (label: string, value: string) => {
    const field = [...box!.querySelectorAll("label")].find((l) => l.querySelector(".field-label")?.textContent === label);
    const input = field!.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const sent = () => server.calls.filter((c) => c.method !== "GET").map((c) => [c.method, c.path, c.body]);
  return { server, button, press, type, sent };
}

const HEATERS = { heaters: [{ name: "hotend", current_c: 24.2, target_c: 0, power_pct: 0, limit_c: 300 }, { name: "bed", current_c: 23, target_c: 60, power_pct: 40, limit_c: 120 }], history: [] };
const PRINTER_ROUTES: Record<string, Handler> = {
  "GET /work/machines/p1/temperatures": () => HEATERS,
  "GET /work/machines/p1/layer": () => ({ layer: 4, layers: 90, z_mm: 0.8, progress_pct: 5, eta_s: null }),
  "PUT /work/machines/p1/temperatures": () => ({ heater: "hotend", target_c: 210, limit_c: 300 }),
};

describe("a 3D printer of the server", () => {
  it("draws nothing without such a machine and asks nothing until the heaters are opened", async () => {
    await show(<PrinterMachinesCard machines={[machine("c1", "cnc")]} />, "admin", {});
    expect(box!.textContent).toBe("");
  });

  it("shows the heaters and sets a target inside the limit, asked twice", async () => {
    const p = await show(<PrinterMachinesCard machines={[machine("p1", "printer3d")]} />, "operator", PRINTER_ROUTES);
    expect(p.server.calls).toHaveLength(0);
    await p.press("Show the heaters");
    expect(box!.textContent).toContain("23 / 60 °C");
    expect(box!.textContent).toContain("layer 4 of 90");
    await p.type("Temperature in °C (0 switches off, up to 300)", "301");
    expect(p.button("Set the target")!.disabled).toBe(true);
    await p.type("Temperature in °C (0 switches off, up to 300)", "210");
    await p.press("Set the target");
    expect(p.sent()).toEqual([]);
    await p.press("Sure?");
    expect(p.sent()).toEqual([["PUT", "/work/machines/p1/temperatures", { heater: "hotend", target_c: 210 }]]);
  });

  it("gives a viewer the readings and no control", async () => {
    const p = await show(<PrinterMachinesCard machines={[machine("p1", "printer3d")]} />, "viewer", PRINTER_ROUTES);
    await p.press("Show the heaters");
    expect(box!.querySelectorAll("input, select")).toHaveLength(0);
    expect(p.button("Set the target")).toBeUndefined();
    expect(p.button("Key for Moonraker and OctoPrint programs")).toBeUndefined();
  });

  it("makes a key that only reads unless asked, shows it once and takes it away", async () => {
    let set = false;
    const p = await show(<PrinterMachinesCard machines={[machine("p1", "printer3d")]} />, "admin", {
      "GET /work/machines/p1/compat/key": () => ({ machine: "p1", set, write: false }),
      "POST /work/machines/p1/compat/key": () => {
        set = true;
        return { machine: "p1", key: "k-123", header: "X-Api-Key", write: false };
      },
      "DELETE /work/machines/p1/compat/key": () => {
        set = false;
        return { machine: "p1", revoked: true };
      },
    });
    await p.press("Key for Moonraker and OctoPrint programs");
    expect(box!.textContent).toContain("This printer has no key.");
    await p.press("Make a key");
    await p.press("Sure?");
    expect(p.sent()).toEqual([["POST", "/work/machines/p1/compat/key", { write: false }]]);
    expect(box!.querySelector("code")?.textContent).toBe("k-123");
    await p.press("I have it, hide it");
    expect(box!.textContent).not.toContain("k-123");
    await p.press("Take the key away");
    await p.press("Sure?");
    expect(p.sent()[1]).toEqual(["DELETE", "/work/machines/p1/compat/key", undefined]);
    expect(box!.textContent).toContain("This printer has no key.");
  });

  it("takes only a target it can send", () => {
    expect(heaterTarget("210,5", 300)).toBe(210.5);
    for (const bad of ["", "-1", "301", "2.55", "1e2", "x"]) expect(heaterTarget(bad, 300), bad).toBeNull();
    expect(heaterTarget("10", null)).toBeNull();
    expect(() => parseHeaters({})).toThrow("bad_response");
  });
});

describe("the position of a CNC machine", () => {
  it("is read only when opened and has no control", async () => {
    const p = await show(<CncPositionCard machines={[machine("c1", "cnc")]} />, "viewer", {
      "GET /work/machines/c1/position": () => ({ machine_mm: { x: 1.5, y: -2, z: 10 }, work_mm: { x: 0, y: 0, z: 0 }, state: "Alarm", spindle_rpm: 0, overrides: { feed_pct: 100, rapid_pct: 100, spindle_pct: 100 }, latched: true }),
    });
    expect(p.server.calls).toHaveLength(0);
    await p.press("Show the position");
    expect(box!.textContent).toContain("-2.000");
    expect(box!.textContent).toContain("Latched");
    expect(box!.querySelectorAll("input")).toHaveLength(0);
    expect(p.sent()).toEqual([]);
  });

  it("keeps what is not said as unknown", () => {
    expect(parsePosition({ machine_mm: {} })).toMatchObject({ machine: { x: null, y: null, z: null }, work: { x: null }, spindleRpm: null, latched: false });
    expect(() => parsePosition({ state: "Idle" })).toThrow("bad_response");
  });
});

const FEEDERS = { slots: 8, feeders: [{ slot: 3, part: "R_0603_10k", count: 0, empty: true }], free: [1, 2, 4, 5, 6, 7, 8] };

describe("the feeders of a pick-and-place machine", () => {
  it("lists them and declares one, inside the slots of the machine", async () => {
    const p = await show(<PnpFeedersCard machines={[machine("n1", "pnp")]} />, "operator", {
      "GET /work/machines/n1/feeders": () => FEEDERS,
      "PUT /work/machines/n1/feeders": () => ({ ...FEEDERS, feeders: [{ slot: 2, part: "C_0402", count: 50, empty: false }] }),
    });
    await p.press("Show the feeders");
    expect(box!.textContent).toContain("R_0603_10k");
    expect(box!.textContent).toContain("Empty");
    await p.type("Slot (1 to 8)", "9");
    await p.type("Part", "C_0402");
    await p.type("Parts left", "50");
    expect(p.button("Save the slot")!.disabled).toBe(true);
    await p.type("Slot (1 to 8)", "2");
    await p.press("Save the slot");
    expect(p.sent()).toEqual([["PUT", "/work/machines/n1/feeders", { slot: 2, part: "C_0402", count: 50 }]]);
    expect(box!.textContent).toContain("C_0402");
    expect(box!.textContent).not.toContain("R_0603_10k");
  });

  it("empties a slot after asking twice, and says a refusal", async () => {
    const p = await show(<PnpFeedersCard machines={[machine("n1", "pnp")]} />, "operator", {
      "GET /work/machines/n1/feeders": () => FEEDERS,
      "PUT /work/machines/n1/feeders": () => refusal(409, "machine_busy"),
    });
    await p.press("Show the feeders");
    await p.press("Empty the slot");
    expect(p.sent()).toEqual([]);
    await p.press("Sure?");
    expect(p.sent()).toEqual([["PUT", "/work/machines/n1/feeders", { slot: 3, clear: true }]]);
    expect(box!.textContent).toContain("R_0603_10k");
  });

  it("gives a viewer no control", async () => {
    const p = await show(<PnpFeedersCard machines={[machine("n1", "pnp")]} />, "viewer", { "GET /work/machines/n1/feeders": () => FEEDERS });
    await p.press("Show the feeders");
    expect(box!.querySelectorAll("input")).toHaveLength(0);
    expect(p.button("Empty the slot")).toBeUndefined();
    expect(() => parseFeeders({ feeders: [] })).toThrow("bad_response");
  });
});
