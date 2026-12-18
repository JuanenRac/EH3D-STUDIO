// =============================================================================
// EH3D-STUDIO - src/services/printerwords.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The card of the printers in plain words, drawn in a small DOM against a server that answers from a table of routes (a simulator: no real printer was read). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeErr, makeText } from "../context";
import { WorkPage } from "../pages/WorkPage";
import { SIM_PRINTERS, simAccess, simHistory } from "../simserver";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";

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
  vi.unstubAllGlobals();
});

async function settle(times = 8) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

async function show(routes: Record<string, Handler>, lang: "en" | "es" = "en") {
  const server = fakeServer({
    "GET /work/machines": () => ({ machines: [] }),
    "GET /plugins": () => ({ plugins: [] }),
    "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 100, items: [] }),
    "GET /notifications": () => ({ notifications: [] }),
    "GET /printers": () => SIM_PRINTERS,
    ...routes,
  });
  const app = { ...makeApp("admin"), lang, t: makeText(lang), err: makeErr(lang) };
  const services = makeServices(server.fetcher, "admin");
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={app} services={services}><WorkPage route="printers" /></Providers>));
  await settle();
  return { server, text: () => box!.textContent ?? "", $$: (s: string) => [...box!.querySelectorAll(s)] };
}

const loud = () => ({
  ...simAccess("printer-1"), summary: "Print failed.", urgency: "urgent", sound: "alarm", speak: "Alarm. Print failed.", large_text: true,
  alerts: [{ source: "hms", code: "HMS_0300_0100_0001_0007", severity: "error", urgency: "urgent", sound: "alarm", plain: "A part of the motion system reports a serious problem.", detail: "" }],
});

describe("the printers in plain words", () => {
  it("shows the sentence, the alerts and the last prints of each printer, asking with GET only", async () => {
    const p = await show({
      "GET /printers/printer-1/access": () => loud(),
      "GET /printers/printer-1/history": () => ({ ...simHistory("printer-1"), events: [{ at_unix: 1_700_000_100, printer: "printer-1", kind: "failed", job_name: "box", alerts: ["HMS_0300"] }] }),
      "GET /printers/printer-2/access": () => simAccess("printer-2"),
      "GET /printers/printer-2/history": () => simHistory("printer-2"),
    });
    for (const words of ["Printers in plain words and their last prints", "Print failed.", "Urgent", "A part of the motion system reports a serious problem.", "Print failed (box)", "alerts: HMS_0300", "The state is not current.", "No print has been seen to start or end yet."]) {
      expect(p.text(), words).toContain(words);
    }
    const mine = p.server.calls.filter((c) => /^\/printers\/[^/]+\/(access|history)$/.test(c.path));
    expect(mine.length).toBe(4);
    expect(new Set(mine.map((c) => c.method))).toEqual(new Set(["GET"]));
    expect(mine.filter((c) => c.path.endsWith("/access")).every((c) => c.query.get("lang") === "en")).toBe(true);
    // the card has one button (to read it again) and no control for a printer
    expect(p.$$("[data-printer-words] button")).toEqual([]);
  });

  it("asks for the words in the language of the person", async () => {
    const p = await show({ "GET /printers/printer-1/access": () => loud(), "GET /printers/printer-1/history": () => simHistory("printer-1") }, "es");
    expect(p.server.calls.filter((c) => c.path === "/printers/printer-1/access").every((c) => c.query.get("lang") === "es")).toBe(true);
    expect(p.text()).toContain("Impresoras en palabras claras");
  });

  it("offers to read aloud only when the server has a text worth a voice and the browser has one", async () => {
    const without = await show({ "GET /printers/printer-1/access": () => loud(), "GET /printers/printer-1/history": () => simHistory("printer-1") });
    expect(without.$$("[data-printer-words] button")).toEqual([]);
    await act(async () => root!.unmount());
    const said: string[] = [];
    vi.stubGlobal("speechSynthesis", { cancel: () => undefined, speak: (u: { text: string }) => said.push(u.text) });
    vi.stubGlobal("SpeechSynthesisUtterance", class { lang = ""; constructor(public text: string) {} });
    const withVoice = await show({ "GET /printers/printer-1/access": () => loud(), "GET /printers/printer-1/history": () => simHistory("printer-1") });
    const button = withVoice.$$("[data-printer-words] button")[0] as HTMLButtonElement;
    expect(button.textContent).toBe("Read aloud");
    await act(async () => button.click());
    expect(said).toEqual(["Alarm. Print failed."]);
  });

  it("says in a sentence, not as an error, that an older server does not have the routes", async () => {
    const p = await show({});
    expect(p.text()).toContain("This server does not give the plain words or the history of a printer yet.");
    expect(p.$$("[data-printer-words] [role=alert]").length).toBe(0);
  });

  it("tells a refusal of the server for one printer in words and keeps the others", async () => {
    const p = await show({
      "GET /printers/printer-1/access": () => refusal(403, "forbidden_scope", "needs machines:view"),
      "GET /printers/printer-1/history": () => simHistory("printer-1"),
      "GET /printers/printer-2/access": () => simAccess("printer-2"),
      "GET /printers/printer-2/history": () => simHistory("printer-2"),
    });
    expect(p.$$("[role=alert]").length).toBeGreaterThan(0);
    expect(p.text()).toContain("The state is not current.");
  });
});
