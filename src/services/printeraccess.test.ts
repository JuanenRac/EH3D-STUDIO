// =============================================================================
// EH3D-STUDIO - src/services/printeraccess.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The plain words of a printer and the history of its prints: what is read, what is refused and what is asked of the server (a simulator: no real printer was read). */
import { describe, expect, it } from "vitest";
import { ApiError } from "../api";
import { simAccess, simHistory } from "../simserver";
import { fakeServer, makeServices } from "./testkit";
import { HISTORY_KINDS, historyLimit, kindKey, momentText, parseAccess, parseHistory, parseVoice, urgencyKey, voicePath } from "./printeraccess";

describe("the plain words of a printer", () => {
  it("reads the document of the server field by field", () => {
    const a = parseAccess({
      ...simAccess("printer-1"), urgency: "urgent", sound: "alarm", speak: "Alarm. Printing.", large_text: true,
      alerts: [{ source: "hms", code: "HMS_0700", severity: "warning", urgency: "attention", sound: "soft", plain: "The AMS needs a look.", detail: "x" }],
    });
    expect(a).toMatchObject({ printer: "printer-1", name: "Simulated A", lang: "en", urgency: "urgent", sound: "alarm", largeText: true, reviewed: false });
    expect(a.speak).toBe("Alarm. Printing.");
    expect(a.alerts).toEqual([{ source: "hms", code: "HMS_0700", severity: "warning", urgency: "attention", sound: "soft", plain: "The AMS needs a look.", detail: "x" }]);
  });

  it("refuses an answer that is not the contract", () => {
    for (const odd of [null, [], "x", {}, { schema: "eh3d.printers.status/1" }]) expect(() => parseAccess(odd)).toThrow(ApiError);
  });

  it("does not take an urgency or a sound it does not know as calm or as loud", () => {
    const a = parseAccess({ ...simAccess("printer-1"), urgency: "panic", sound: "siren", alerts: [{ plain: "x", urgency: "??", sound: "??" }, 7, null] });
    expect(a.urgency).toBe("attention");
    expect(a.sound).toBe("none");
    expect(a.alerts).toHaveLength(1);
    expect(a.alerts[0]).toMatchObject({ urgency: "attention", sound: "none" });
  });

  it("cuts long texts, drops control characters and keeps the list of alerts bounded", () => {
    const a = parseAccess({ ...simAccess("p"), summary: `a\u0007b${"x".repeat(1000)}`, alerts: Array.from({ length: 100 }, () => ({ plain: "y" })) });
    expect(a.summary.startsWith("ab")).toBe(true);
    expect(a.summary.length).toBe(400);
    expect(a.alerts).toHaveLength(32);
  });

  it("has a text for every urgency and for every kind of event", () => {
    expect(urgencyKey("urgent")).toBe("pw_urgency_urgent");
    for (const k of HISTORY_KINDS) expect(kindKey(k)).toBe(`pw_kind_${k}`);
  });
});

describe("the history of the prints", () => {
  it("reads the events, the newest first as the server sends them", () => {
    const h = parseHistory({
      ...simHistory("printer-1"),
      events: [
        { at_unix: 20, printer: "printer-1", kind: "failed", job_name: "box", alerts: ["HMS_1", 5, ""] },
        { at_unix: 10, printer: "printer-1", kind: "started", job_name: "box", alerts: [] },
      ],
    });
    expect(h.kept).toBe(200);
    expect(h.events.map((e) => [e.atUnix, e.kind, e.job, e.alerts])).toEqual([
      [20, "failed", "box", ["HMS_1"]],
      [10, "started", "box", []],
    ]);
  });

  it("drops an event of a kind it does not know, without date or with a date that is not a time", () => {
    const h = parseHistory({
      schema: "eh3d.printers.history/1",
      events: [{ at_unix: 1, kind: "exploded" }, { kind: "started" }, { at_unix: -1, kind: "started" }, { at_unix: Number.NaN, kind: "started" }, { at_unix: 2, kind: "finished" }, "x"],
    });
    expect(h.events).toHaveLength(1);
    expect(h.events[0].kind).toBe("finished");
  });

  it("refuses an answer that is not the contract or has no list", () => {
    for (const odd of [null, {}, { schema: "eh3d.printers.history/1" }, { schema: "eh3d.printers.history/1", events: {} }, { schema: "x", events: [] }]) {
      expect(() => parseHistory(odd)).toThrow(ApiError);
    }
  });

  it("keeps the number of events asked for between 1 and what the server keeps", () => {
    expect([historyLimit(0), historyLimit(-5), historyLimit(50.9), historyLimit(100000)]).toEqual([1, 1, 50, 200]);
  });

  it("writes a moment in the language of the person and never fails on a language it does not know", () => {
    expect(momentText(1_700_000_000, "en").length).toBeGreaterThan(5);
    expect(momentText(1_700_000_000, "not a language!!").length).toBeGreaterThan(5);
  });
});

describe("what is asked of the server", () => {
  it("asks with GET only, the language and the limit in the query, and the id written safe", async () => {
    const server = fakeServer({
      "GET /printers/a%20b/access": () => simAccess("a b"),
      "GET /printers/a%20b/history": () => simHistory("a b"),
    });
    const sv = makeServices(server.fetcher, "viewer");
    expect((await sv.printers.access("a b", "pt")).printer).toBe("a b");
    expect((await sv.printers.history("a b", 500)).printer).toBe("a b");
    expect(server.calls.map((c) => [c.method, c.path, c.query.get("lang"), c.query.get("limit")])).toEqual([
      ["GET", "/printers/a%20b/access", "pt", null],
      ["GET", "/printers/a%20b/history", null, "200"],
    ]);
  });
});

const WAV = new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 65, 86, 69, 1, 2, 3]);

describe("the voice of the server", () => {
  it("is offered only when the server says so, and an older server that says nothing offers nothing", () => {
    expect(parseAccess({ ...simAccess("p"), voice: { offered: true } }).voiceOffered).toBe(true);
    for (const odd of [undefined, null, {}, { offered: "yes" }, { offered: false }, [true]]) {
      expect(parseAccess({ ...simAccess("p"), voice: odd }).voiceOffered, JSON.stringify(odd)).toBe(false);
    }
  });

  it("takes a WAV, takes 204 as nothing to say and refuses anything else", () => {
    expect(parseVoice({ status: 200, body: WAV })).toBe(WAV);
    expect(parseVoice({ status: 204, body: new Uint8Array() })).toBeNull();
    expect(parseVoice({ status: 200, body: new Uint8Array() })).toBeNull();
    for (const odd of [new Uint8Array([1, 2, 3]), new TextEncoder().encode("<html>not a sound</html>"), new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 65, 86, 73, 32])]) {
      expect(() => parseVoice({ status: 200, body: odd })).toThrow(ApiError);
    }
  });

  it("writes the id safe in the route", () => {
    expect(voicePath("a b/c")).toBe("/printers/a%20b%2Fc/access/voice");
  });

  it("asks with GET once, with the language, and gives the bytes of the WAV", async () => {
    const server = fakeServer({ "GET /printers/printer-1/access/voice": () => new Response(WAV, { status: 200, headers: { "content-type": "audio/wav" } }) });
    const sv = makeServices(server.fetcher, "viewer");
    expect([...(await sv.printers.voice("printer-1", "pt-PT"))!]).toEqual([...WAV]);
    expect(server.calls.map((c) => [c.method, c.path, c.query.get("lang")])).toEqual([["GET", "/printers/printer-1/access/voice", "pt-PT"]]);
  });

  it("gives null for 204 and the refusals of the server as they are, without trying a voice again", async () => {
    let calls = 0;
    const quiet = fakeServer({ "GET /printers/printer-1/access/voice": () => new Response(null, { status: 204 }) });
    expect(await makeServices(quiet.fetcher, "viewer").printers.voice("printer-1", "en")).toBeNull();
    for (const [status, code] of [[409, "voice_off"], [502, "voice_failed"]] as const) {
      const refused = fakeServer({
        "GET /printers/printer-1/access/voice": () => {
          calls += 1;
          return new Response(JSON.stringify({ error: code, detail: "x" }), { status });
        },
      });
      const sv = makeServices(refused.fetcher, "viewer");
      await expect(sv.printers.voice("printer-1", "en")).rejects.toMatchObject({ status, code });
    }
    // a 502 is a read that could be tried again: the voice is not
    expect(calls).toBe(2);
  });

  it("refuses a voice that is bigger than it keeps", async () => {
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(WAV);
    const server = fakeServer({ "GET /printers/printer-1/access/voice": () => new Response(big, { status: 200 }) });
    await expect(makeServices(server.fetcher, "viewer").printers.voice("printer-1", "en")).rejects.toMatchObject({ code: "download_too_big" });
  });
});
