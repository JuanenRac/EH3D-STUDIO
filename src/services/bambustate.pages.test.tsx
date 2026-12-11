// =============================================================================
// EH3D-STUDIO - src/services/bambustate.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The state of a Bambu printer, drawn in a small DOM against a server that answers from a table of routes (a simulator: nothing here has talked to a real printer). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BambuStatePanel } from "../components/BambuState";
import { parseBambuReading } from "./bambustate";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let box: HTMLElement | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  box = document.createElement("div");
  document.body.appendChild(box);
});

afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  box?.remove();
  box = null;
  vi.useRealTimers();
});

const ANSWER = {
  machine: "a1",
  evidence: "simulator",
  fresh: true,
  health: "ok",
  next_read_in_s: 10,
  age_s: 0,
  read: { source_error: null },
  state: {
    schema: "eh3d.bambu.state/1",
    state: "printing",
    temperatures: [{ name: "nozzle", current_c: 219.8, target_c: 220 }, { name: "bed", current_c: null, target_c: 60 }],
    job: { name: "cube_20mm", progress_pct: 42, layer: 120, layers: 300, remaining_s: 2220 },
    nozzle_diameter_mm: 0.4,
    fans: { part_pct: 100, aux_pct: null, chamber_pct: 0 },
    wifi_dbm: null,
    lights: [{ node: "chamber_light", mode: "on" }],
    ams: { units: [{ id: 0, trays: [{ id: 1, material: "PLA", brand: null, remain_pct: 80 }] }], active_tray: { kind: "slot", unit: 0, slot: 1 } },
    alerts: [{ source: "hms", severity: "error", code: "HMS_0300_0100_0001_0007", message: "" }],
  },
};

async function tick(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function show(handler: Handler) {
  const server = fakeServer({ "GET /work/machines/a1/state": handler });
  const services = makeServices(server.fetcher, "viewer");
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={makeApp("viewer")} services={services}><BambuStatePanel machine="a1" /></Providers>));
  const press = async (label: string) => {
    const b = [...box!.querySelectorAll("button")].find((x) => x.textContent?.trim() === label) as HTMLButtonElement;
    await act(async () => b.click());
    await tick();
  };
  return { server, press };
}

describe("the state of a Bambu printer", () => {
  it("asks nothing until the person does, then shows what the printer said", async () => {
    const p = await show(() => ANSWER);
    expect(p.server.calls).toHaveLength(0);
    await p.press("Read the printer");
    const text = box!.textContent!;
    expect(text).toContain("Printing");
    expect(text).toContain("220 / 220 °C");
    // a temperature the printer did not say is a dash, never zero
    expect(text).toContain("- / 60 °C");
    expect(text).toContain("cube_20mm");
    expect(text).toContain("HMS_0300_0100_0001_0007");
    expect(text).toContain("PLA");
    expect(text).toContain("In use");
    expect(text).toContain("SIMULATOR ONLY");
  });

  it("asks again only after the time the server names, and no more once stopped", async () => {
    const p = await show(() => ANSWER);
    await p.press("Read the printer");
    await tick(9000);
    expect(p.server.calls).toHaveLength(1);
    await tick(1000);
    expect(p.server.calls).toHaveLength(2);
    await p.press("Stop reading");
    await tick(60_000);
    expect(p.server.calls).toHaveLength(2);
    expect(box!.textContent).toContain("it is not being updated");
  });

  it("says the refusal of another certificate and does not ask again by itself", async () => {
    const p = await show(() => refusal(502, "bambu_certificate_changed"));
    await p.press("Read the printer");
    await tick(60_000);
    expect(p.server.calls).toHaveLength(1);
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("certificate");
  });

  it("says a changed certificate that comes inside a reading", async () => {
    const p = await show(() => ({ ...ANSWER, health: "source_error", read: { source_error: "bambu-certificate-changed" } }));
    await p.press("Read the printer");
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("certificate");
  });

  it("never asks faster than every five seconds and refuses a document it does not know", () => {
    expect(parseBambuReading({ ...ANSWER, next_read_in_s: 0 })!.waitS).toBe(5);
    expect(parseBambuReading({ ...ANSWER, state: { schema: "eh3d.bambu.state/2" } })).toBeNull();
    expect(parseBambuReading(null)).toBeNull();
    const empty = parseBambuReading({ state: { schema: "eh3d.bambu.state/1" } })!;
    expect(empty).toMatchObject({ state: "unknown", job: null, nozzleMm: null, temperatures: [], trays: [], alerts: [] });
  });
});
