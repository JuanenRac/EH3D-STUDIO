// =============================================================================
// EH3D-STUDIO - src/services/laserobjects.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The panel of the settings of single objects in the tab of the laser machines, drawn in a small DOM against a server that answers from a table of routes: the list of the objects, the
 * changes typed for them, what the rules would refuse before anything is sent, the check of the server and what it refuses. The server is a stand-in with made-up data: nothing here has
 * talked to a real server or a laser. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PluginStations } from "../components/PluginStations";
import type { Role } from "../types";
import { OBJ } from "./laserobjects";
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

async function settle(times = 6) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

const MACHINES: WorkMachineInfo[] = [{ id: "laser-1", name: "Bench laser", plugin: "laser", state: "idle", job: null, capabilities: { requests: ["vector"], evidence: "simulator" }, detail: { evidence: "simulator" } }];

const LIMITS = { max_power_pct: 40, max_speed: 6000, max_passes: 100, max_overrides: 1000, on_excess: ["reject"] };

const LISTING = {
  count: 3,
  digest: "a".repeat(64),
  objects: [
    { id: "logo", name: "Logo", layer: "cut", strokes: 1, length_mm: 68.284 },
    { id: "hole", name: "hole", layer: "cut", strokes: 1, length_mm: 15 },
    { id: "label", name: "label", layer: "mark", strokes: 1, length_mm: 20 },
  ],
  layers: [
    { layer: "cut", power_pct: 30, speed: 600 },
    { layer: "mark", power_pct: 10, speed: 3000 },
  ],
  limits: LIMITS,
};

async function show(role: Role, routes: Record<string, Handler>) {
  const server = fakeServer(routes);
  root = createRoot(box!);
  await act(async () =>
    root!.render(
      <Providers app={makeApp(role)} services={makeServices(server.fetcher, role)}>
        <PluginStations plugin="laser" machines={MACHINES} jobs={[]} onUse={() => undefined} />
      </Providers>,
    ),
  );
  await settle();
  return { server, text: () => box!.textContent ?? "" };
}

const button = (name: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement | undefined;
const field = (object: string, key: string) => box!.querySelector(`tr[data-object="${object}"] [data-field="${key}"]`) as HTMLInputElement | HTMLSelectElement | null;

async function click(el: Element | undefined | null) {
  expect(el, "the element to click").toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
}

async function type(el: Element | null, value: string) {
  expect(el, "the field to fill").toBeTruthy();
  const input = el as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  await settle(2);
}

const CHECKED = { ok: true, applied: false, forwarded: false, count: 1, digest: "a".repeat(64), digest_matches: true, overrides: [{ id: "logo", power: 20 }], notes: [] };

function routes(extra: Record<string, Handler> = {}): Record<string, Handler> {
  return {
    "POST /work/machines/laser-1/laser/objects": () => LISTING,
    "POST /work/machines/laser-1/laser/objects/check": () => CHECKED,
    ...extra,
  };
}

describe("the panel of the settings of single objects", () => {
  it("is shown to an operator in the tab of the laser machines and not to a viewer", async () => {
    const operator = await show("operator", routes());
    expect(operator.text()).toContain("Settings of single objects");
    expect(button("List the objects")).toBeTruthy();
    await act(async () => root!.unmount());
    root = null;
    box!.innerHTML = "";
    const viewer = await show("viewer", routes());
    expect(viewer.text()).not.toContain("Settings of single objects");
  });

  it("lists the objects of the job it was given, with the identity, the layer and the limits of the machine", async () => {
    const p = await show("operator", routes());
    await click(button("List the objects"));
    expect(p.server.calls.filter((c) => c.path.endsWith("/laser/objects"))).toHaveLength(1);
    const body = p.server.calls.find((c) => c.path.endsWith("/laser/objects"))!.body as { paths: unknown[]; operations: unknown[] };
    expect(body.paths.length).toBeGreaterThan(0);
    expect(body.operations.length).toBeGreaterThan(0);
    const rows = [...box!.querySelectorAll("tr[data-object]")].map((r) => r.getAttribute("data-object"));
    expect(rows).toEqual(["logo", "hole", "label"]);
    expect(p.text()).toContain("power up to 40 %");
    expect(p.text()).toContain("cut (30 %, 600 mm/min)");
    // the machine does not take clamp: the choice is not offered
    expect(box!.textContent).not.toContain("Bring it back to the limit");
  });

  it("says before sending that a power over the layer would be refused, keeps the check shut, and opens it for a value inside the rules", async () => {
    const p = await show("operator", routes());
    await click(button("List the objects"));
    expect(button("Check with the server")!.disabled).toBe(true);
    expect(p.text()).toContain("No object has changes yet.");
    await type(field("logo", "power"), "45");
    expect(p.text()).toContain("These changes would be refused: The power is over the one of its layer or of the machine. (object logo).");
    expect(button("Check with the server")!.disabled).toBe(true);
    await type(field("logo", "power"), "20");
    expect(p.text()).toContain("These changes are inside the rules.");
    expect(button("Check with the server")!.disabled).toBe(false);
    // a value that is not a number, a speed under the layer, a layer the job does not have
    await type(field("logo", "power"), "abc");
    expect(p.text()).toContain("A value is not valid or is out of its range. (object logo)");
    await type(field("logo", "power"), "");
    await type(field("label", "speed"), "100");
    expect(p.text()).toContain("The speed is under the one of its layer. (object label)");
    await type(field("label", "speed"), "");
    expect(p.text()).toContain("No object has changes yet.");
  });

  it("sends the changes to the check with the digest of the list, and says that nothing was applied or sent to the machine", async () => {
    const p = await show("operator", routes());
    await click(button("List the objects"));
    await type(field("logo", "power"), "20");
    await type(field("hole", "mode"), "skip");
    await click(button("Check with the server"));
    const call = p.server.calls.find((c) => c.path.endsWith("/laser/objects/check"))!;
    const body = call.body as { overrides: unknown[]; digest: string; on_excess?: string; max_overrides?: number };
    expect(body.overrides).toEqual([
      { id: "logo", power: 20 },
      { id: "hole", mode: "skip" },
    ]);
    expect(body.digest).toBe("a".repeat(64));
    expect(body).not.toHaveProperty("on_excess");
    expect(body).not.toHaveProperty("max_overrides");
    expect(p.text()).toContain("The server accepts these changes (1).");
    expect(p.text()).toContain("This check applied nothing to a job and sent nothing to the machine.");
  });

  it("only lowers the most changes and says when the list is not the one the changes were checked against", async () => {
    const p = await show("operator", routes({ "POST /work/machines/laser-1/laser/objects/check": () => ({ ...CHECKED, digest_matches: false }) }));
    await click(button("List the objects"));
    await type(field("logo", "power"), "20");
    const max = [...box!.querySelectorAll("input")].find((i) => i.placeholder === "1000") as HTMLInputElement;
    await type(max, "5000");
    await click(button("Check with the server"));
    expect(p.server.calls.find((c) => c.path.endsWith("/check"))!.body).not.toHaveProperty("max_overrides");
    await type(max, "3");
    await click(button("Check with the server"));
    expect((p.server.calls.filter((c) => c.path.endsWith("/check"))[1].body as { max_overrides: number }).max_overrides).toBe(3);
    expect(p.text()).toContain("The list of objects is not the one these changes were checked against");
  });

  it("shows the sentence of the code and the object when the server refuses what Studio let through", async () => {
    const p = await show("operator", routes({ "POST /work/machines/laser-1/laser/objects/check": () => refusal(422, "bad_objects", `${OBJ.UNKNOWN_ID}: the drawing has no object 'logo'`) }));
    await click(button("List the objects"));
    await type(field("logo", "power"), "20");
    await click(button("Check with the server"));
    expect(box!.querySelector("[role=alert]")!.textContent).toContain("The drawing has no object with that identity. (object logo)");
    expect(p.text()).not.toContain("The server accepts");
  });

  it("offers clamp only when the machine takes it, sends it when chosen and shows what was brought back", async () => {
    const takes = { ...LISTING, limits: { ...LIMITS, on_excess: ["reject", "clamp"] } };
    const note = { code: OBJ.POWER_ABOVE_LAYER, object: "logo", message: "m" };
    const p = await show(
      "operator",
      routes({
        "POST /work/machines/laser-1/laser/objects": () => takes,
        "POST /work/machines/laser-1/laser/objects/check": () => ({ ...CHECKED, overrides: [{ id: "logo", power: 30 }], notes: [note] }),
      }),
    );
    await click(button("List the objects"));
    const choose = [...box!.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "clamp")) as HTMLSelectElement;
    expect(choose).toBeTruthy();
    await type(field("logo", "power"), "35");
    expect(p.text()).toContain("These changes would be refused");
    await type(choose, "clamp");
    expect(p.text()).toContain("These changes are inside the rules.");
    expect(p.text()).toContain("Brought back to the limit");
    await click(button("Check with the server"));
    expect((p.server.calls.find((c) => c.path.endsWith("/check"))!.body as { on_excess: string }).on_excess).toBe("clamp");
    expect(p.text()).toContain("The power is over the one of its layer or of the machine.");
  });

  it("says when the job is not JSON or has no paths, and sends nothing", async () => {
    const p = await show("operator", routes());
    const area = box!.querySelector("textarea") as HTMLTextAreaElement;
    await type(area, "{");
    await click(button("List the objects"));
    expect(p.text()).toContain("The job is not JSON that can be read.");
    await type(area, '{"paths": [], "operations": []}');
    await click(button("List the objects"));
    expect(p.text()).toContain("The job needs a list of paths and a list of operations.");
    expect(p.server.calls).toHaveLength(0);
    await click(button("Use the example"));
    expect(area.value).toContain('"logo"');
  });
});
