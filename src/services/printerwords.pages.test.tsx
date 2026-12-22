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
  describe("the voice of the server", () => {
    const WAV = new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 65, 86, 69]);
    const offered = () => ({ ...loud(), voice: { offered: true } });
    const sound = () => {
      const played: string[] = [];
      vi.stubGlobal("Audio", class { constructor(public src: string) {} addEventListener() {} async play() { played.push(this.src); } });
      vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:voice", revokeObjectURL: () => undefined }));
      return played;
    };
    const routes = (voice: Handler) => ({ "GET /printers/printer-1/access": () => offered(), "GET /printers/printer-1/history": () => simHistory("printer-1"), "GET /printers/printer-1/access/voice": voice });
    const labels = (p: { $$: (s: string) => Element[] }) => p.$$("[data-printer-words] button").map((b) => b.textContent);
    const status = (p: { $$: (s: string) => Element[] }) => p.$$("[role=status]").map((n) => n.textContent).join(" ");

    it("shows the button only while the server says it has a voice, and asks for nothing until it is pressed", async () => {
      const off = await show({ "GET /printers/printer-1/access": () => loud(), "GET /printers/printer-1/history": () => simHistory("printer-1") });
      expect(labels(off)).toEqual([]);
      await act(async () => root!.unmount());
      const p = await show(routes(() => new Response(WAV)));
      expect(labels(p)).toEqual(["Hear it with the voice of the server"]);
      expect(p.server.calls.filter((c) => c.path.endsWith("/voice"))).toEqual([]);
      expect(p.text()).toContain("off every time this page opens");
      expect((p.$$("input[type=checkbox]")[0] as HTMLInputElement).checked).toBe(false);
    });

    it("plays the WAV of the server when the button is pressed", async () => {
      const played = sound();
      const p = await show(routes(() => new Response(WAV, { status: 200, headers: { "content-type": "audio/wav" } })));
      await act(async () => (p.$$("[data-printer-words] button")[0] as HTMLButtonElement).click());
      await settle();
      expect(played).toEqual(["blob:voice"]);
      expect(p.server.calls.filter((c) => c.path.endsWith("/voice")).map((c) => c.query.get("lang"))).toEqual(["en"]);
    });

    it("says that the server has no voice (voice_off) and reads the text with the voice of the browser", async () => {
      const said: string[] = [];
      vi.stubGlobal("speechSynthesis", { cancel: () => undefined, speak: (u: { text: string }) => said.push(u.text) });
      vi.stubGlobal("SpeechSynthesisUtterance", class { lang = ""; constructor(public text: string) {} });
      const p = await show(routes(() => refusal(409, "voice_off", "off")));
      const server = p.$$("[data-printer-words] button").find((b) => b.textContent === "Hear it with the voice of the server") as HTMLButtonElement;
      await act(async () => server.click());
      await settle();
      expect(status(p)).toContain("The server has no voice");
      expect(said).toEqual(["Alarm. Print failed."]);
    });

    it("says that the voice failed (voice_failed) and says when there is nothing to say (204)", async () => {
      const failed = await show(routes(() => refusal(502, "voice_failed", "boom")));
      await act(async () => (failed.$$("[data-printer-words] button")[0] as HTMLButtonElement).click());
      await settle();
      expect(status(failed)).toContain("did not start, took too long, failed");
      await act(async () => root!.unmount());
      const quiet = await show(routes(() => new Response(null, { status: 204 })));
      await act(async () => (quiet.$$("[data-printer-words] button")[0] as HTMLButtonElement).click());
      await settle();
      expect(status(quiet)).toContain("nothing urgent to say");
    });

    it("says it cannot play the sound when the browser has no Audio", async () => {
      vi.stubGlobal("Audio", undefined);
      const p = await show(routes(() => new Response(WAV)));
      await act(async () => (p.$$("[data-printer-words] button")[0] as HTMLButtonElement).click());
      await settle();
      expect(status(p)).toContain("cannot play the sound of the server");
    });
  });
});
