// =============================================================================
// EH3D-STUDIO - src/services/laseradjust.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The panel of the live adjustment of a laser job in the tab of the laser machines, drawn in a small DOM against a stand-in server with made-up data: it is offered only to an operator and
 * only while the machine says the adjustment is on and a job is active, it sends whole percents inside the bounds and shows what the server answers or refuses. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PluginStations } from "../components/PluginStations";
import type { Role } from "../types";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";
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

async function settle(times = 4) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

const BOUNDS = { power_pct: { min: 10, max: 100 }, speed_pct: { min: 100, max: 150 } };

function machine(live: Record<string, unknown>): WorkMachineInfo[] {
  return [{ id: "laser-1", name: "Bench laser", plugin: "laser", state: "busy", job: "job-7", capabilities: { evidence: "simulator" }, detail: { evidence: "simulator", live_adjust: live } }];
}

async function show(role: Role, machines: WorkMachineInfo[], routes: Record<string, Handler>) {
  const server = fakeServer(routes);
  root = createRoot(box!);
  await act(async () =>
    root!.render(
      <Providers app={makeApp(role)} services={makeServices(server.fetcher, role)}>
        <PluginStations plugin="laser" machines={machines} jobs={[]} onUse={() => undefined} />
      </Providers>,
    ),
  );
  await settle();
  return { server, text: () => box!.textContent ?? "" };
}

const button = (name: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement | undefined;
const field = (key: string) => box!.querySelector(`[data-field="${key}"]`) as HTMLInputElement | null;
/** The adjustment takes two touches. */
const adjust = async () => {
  await click(button("Adjust the job"));
  await click(button("Sure?"));
};

async function type(el: HTMLInputElement | null, value: string) {
  expect(el, "the field to fill").toBeTruthy();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(2);
}

async function click(el: Element | undefined | null) {
  expect(el, "the element to click").toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
}

const ANSWER = { job: "job-7", power_pct: 60, speed_pct: 100, was: { power_pct: 100, speed_pct: 100 }, applied_to: "simulator", bounds: BOUNDS };
const ON = { enabled: true, job: "job-7", now: { power_pct: 100, speed_pct: 100 }, bounds: BOUNDS };

describe("the panel of the live adjustment of a laser job", () => {
  it("is shown to an operator and not to a viewer", async () => {
    const operator = await show("operator", machine(ON), {});
    expect(operator.text()).toContain("Adjust a laser job that runs");
    await act(async () => root!.unmount());
    root = null;
    box!.innerHTML = "";
    const viewer = await show("viewer", machine(ON), {});
    expect(viewer.text()).not.toContain("Adjust a laser job that runs");
  });

  it("offers nothing while the adjustment is off, while no job is active and for a server that does not say", async () => {
    const off = await show("operator", machine({ enabled: false, job: null, now: null, bounds: null }), {});
    expect(off.text()).toContain("The adjustment is off on the server");
    expect(field("power")).toBeNull();
    await act(async () => root!.unmount());
    root = null;
    box!.innerHTML = "";
    const idle = await show("operator", machine({ enabled: true, job: null, now: null, bounds: null }), {});
    expect(idle.text()).toContain("No job runs or is held on this machine.");
    expect(field("power")).toBeNull();
    await act(async () => root!.unmount());
    root = null;
    box!.innerHTML = "";
    const old = await show("operator", [{ id: "laser-1", name: "Bench laser", plugin: "laser", state: "idle", job: null, detail: {} }], {});
    expect(old.text()).toContain("does not say whether the adjustment is available");
  });

  it("sends whole percents inside the bounds to the route of the machine and shows what the server answers", async () => {
    const p = await show("operator", machine(ON), { "POST /work/machines/laser-1/laser/adjust": () => ANSWER });
    await type(field("power"), "60");
    await adjust();
    const calls = p.server.calls.filter((c) => c.path.endsWith("/laser/adjust"));
    expect(calls).toHaveLength(1);
    expect(calls[0]!.body).toEqual({ power_pct: 60 });
    expect(p.text()).toContain("Adjusted: power 60 %, speed 100 %");
    expect(p.text()).toContain("Applied to the simulator.");
  });

  it("sends nothing for a value outside the bounds or that is not whole, and says why", async () => {
    const p = await show("operator", machine(ON), { "POST /work/machines/laser-1/laser/adjust": () => ANSWER });
    await type(field("power"), "130");
    await adjust();
    expect(p.text()).toContain("over the highest value");
    await type(field("power"), "50.5");
    await adjust();
    expect(p.text()).toContain("whole number");
    await type(field("power"), "");
    await adjust();
    expect(p.text()).toContain("Type a power or a speed.");
    expect(p.server.calls.filter((c) => c.path.endsWith("/laser/adjust"))).toHaveLength(0);
  });

  it("shows the refusal of the server (laser_adjust_limit) and not a success", async () => {
    const p = await show("operator", machine(ON), { "POST /work/machines/laser-1/laser/adjust": () => refusal(422, "laser_adjust_limit", "too much") });
    await type(field("speed"), "120");
    await adjust();
    expect(p.server.calls.filter((c) => c.path.endsWith("/laser/adjust"))).toHaveLength(1);
    expect(p.text()).not.toContain("Adjusted:");
  });
});
