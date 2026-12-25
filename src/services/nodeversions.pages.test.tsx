// =============================================================================
// EH3D-STUDIO - src/services/nodeversions.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The card of the versions of the nodes against a server that answers from a table of routes (a double: no real node has been read). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NodeVersionsCard } from "../components/NodeVersions";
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
});

async function show(routes: Record<string, Handler>) {
  const server = fakeServer(routes);
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={makeApp("viewer")} services={makeServices(server.fetcher, "viewer")}><NodeVersionsCard /></Providers>));
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  return { server, text: () => box!.textContent ?? "" };
}

const node = (id: string, state: string, version: string | null, notice: boolean) => ({ kind: "feeder", id, name: `Node ${id}`, machine: "pnp-1", version, expected: "0.1.8", state, enabled: true, notice });

describe("the versions of the nodes", () => {
  it("shows the version, the expected one and the state of each node, warns about the old ones and offers no update", async () => {
    const page = await show({ "GET /nodes/versions": () => ({ nodes: [node("a", "behind", "0.1.7", true), node("b", "unknown", null, false)], update: "at_the_node" }) });
    expect(page.text()).toContain("Version 0.1.7, expected 0.1.8");
    expect(page.text()).toContain("Version not known, expected 0.1.8");
    expect(page.text()).toContain("Nodes that need a look: 1");
    expect(page.text()).toContain("A node is updated at its own panel");
    expect([...box!.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Refresh"]);
    expect(page.server.calls.every((c) => c.method === "GET")).toBe(true);
  });

  it("says that the server does not read them while the switch is off", async () => {
    const page = await show({ "GET /nodes/versions": () => refusal(501, "node_versions_off") });
    expect(page.text()).toContain("node_versions_enabled");
  });

  it("shows no card with a server that has no such route", async () => {
    const page = await show({});
    expect(page.text()).toBe("");
  });
});
