// =============================================================================
// EH3D-STUDIO - src/stopall.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The stop of every machine against doubles of the server: one request, the report, and nothing called stopped that the server did not call so. Nothing here has run against a machine. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Api, ApiError } from "./api";
import { stopWordKey } from "./components/StopAll";
import { ROWS } from "./texts";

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

function answering(status: number, body: unknown) {
  const sent: string[] = [];
  const api = new Api("t", async (input: string, init?: RequestInit) => {
    sent.push(`${init?.method} ${input}`);
    return new Response(JSON.stringify(body), { status });
  });
  return { api, sent };
}

describe("the stop of every machine", () => {
  it("is one request, and a report with a machine that was not reached needs attention", async () => {
    const { api, sent } = answering(200, { needs_attention: false, machines: [{ id: "c1", name: "Router", kind: "cnc", outcome: "stopped", evidence: "controller" }, { id: "l1", name: "Laser", kind: "laser", outcome: "not_reached", evidence: "none" }] });
    const report = await api.stopAll();
    expect(sent).toEqual(["POST /api/v1/stop-all"]);
    expect(report.needs_attention).toBe(true);
  });

  it("never reads an answer that is not a report as a stop", async () => {
    await expect(answering(200, { ok: true }).api.stopAll()).rejects.toBeInstanceOf(ApiError);
    await expect(answering(404, { error: "not_found" }).api.stopAll()).rejects.toMatchObject({ status: 404 });
  });

  it("says stopped only for stopped, tells a simulation apart and reads an unknown outcome as a failure", () => {
    expect(stopWordKey({ outcome: "stopped", evidence: "controller" })).toBe("sa_stopped");
    expect(stopWordKey({ outcome: "stopped", evidence: "simulator" })).toBe("sa_simulator");
    expect(stopWordKey({ outcome: "asked", evidence: "none" })).toBe("sa_asked");
    expect(stopWordKey({ outcome: "something_new", evidence: "none" })).toBe("sa_error");
    expect(ROWS.sa_button).toHaveLength(8);
  });
});
