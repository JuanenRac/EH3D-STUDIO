// =============================================================================
// EH3D-STUDIO - src/services/bambu.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The orders of the Bambu machines, drawn in a small DOM against a server that answers from a table of routes (a simulator: nothing here has talked to a real printer). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BambuOrdersCard } from "../components/BambuOrders";
import { bambuOrders, wholeWithin } from "./bambu";
import { Providers, fakeServer, makeApp, makeServices } from "./testkit";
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

const machine = (open: string[]): WorkMachineInfo => ({
  id: "a1",
  name: "Simulated A1",
  plugin: "bambu",
  state: "idle",
  detail: { open_groups: open, limits: { nozzle_max_c: 300, bed_max_c: 100, heat_max_s: 1800 } },
});

async function show(machines: WorkMachineInfo[]) {
  const ok = () => ({});
  const server = fakeServer({
    "POST /work/machines/a1/bambu/light": ok,
    "POST /work/machines/a1/bambu/print": ok,
  });
  const services = makeServices(server.fetcher, "admin");
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={makeApp("admin")} services={services}><BambuOrdersCard machines={machines} reload={() => {}} /></Providers>));
  const button = (label: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
  const click = async (b: HTMLButtonElement) => {
    await act(async () => b.click());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  };
  return { server, button, click };
}

describe("the orders of a Bambu machine", () => {
  it("draws nothing without such a machine", async () => {
    await show([{ id: "m", name: "M", plugin: "cnc", state: "idle" }]);
    expect(box!.textContent).toBe("");
  });

  it("has no control while the server opens no group", async () => {
    await show([machine([])]);
    expect(box!.querySelectorAll("button, input, select")).toHaveLength(0);
    expect(box!.textContent).toContain("Orders to this printer are off");
  });

  it("draws only the open groups and asks twice before it stops a print", async () => {
    const p = await show([machine(["light_fan", "print_control"])]);
    expect(box!.querySelectorAll("select")).toHaveLength(0);
    await p.click(p.button("Light on"));
    expect(p.server.calls.map((c) => [c.path, c.body])).toEqual([["/work/machines/a1/bambu/light", { mode: "on", confirm: true }]]);
    const stop = p.button("Stop the print");
    await p.click(stop);
    expect(p.server.calls).toHaveLength(1);
    await p.click(stop);
    expect(p.server.calls[1].body).toEqual({ action: "stop", confirm: true });
  });

  it("reads the groups and the ceilings, closed when they are not there", () => {
    expect(bambuOrders({})).toEqual({ groups: [], nozzleMaxC: 0, bedMaxC: 0, heatMaxS: 0 });
    expect(bambuOrders(machine(["temperature", "other"])).groups).toEqual(["temperature"]);
    expect(wholeWithin("300", 0, 300)).toBe(300);
    for (const bad of ["", "301", "-1", "2.5", "x"]) expect(wholeWithin(bad, 0, 300), bad).toBeNull();
  });
});
