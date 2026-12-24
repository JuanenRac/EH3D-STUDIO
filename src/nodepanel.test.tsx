// =============================================================================
// EH3D-STUDIO - src/nodepanel.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The link to the web panel of a node: the address it may be made from, and the page of the machines drawn against a double of the client. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Api } from "./api";
import { AppContext } from "./context";
import { nodePanelUrl } from "./model";
import { MachinesPage } from "./pages/Configure";
import { makeApp } from "./services/testkit";
import type { Machine } from "./types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the address of the web panel of a node", () => {
  it("is the Machine page over http on the host, without the port of the control link", () => {
    expect(nodePanelUrl("192.168.0.50:5800")).toBe("http://192.168.0.50/#/machine");
    expect(nodePanelUrl(" bungard-node.local:5800 ")).toBe("http://bungard-node.local/#/machine");
    expect(nodePanelUrl("[fd00::1]:5800")).toBe("http://[fd00::1]/#/machine");
  });

  it("is nothing for what is not a plain host and port", () => {
    const bad = [
      undefined,
      "",
      "192.168.0.50",
      "host:0",
      "host:65536",
      "http://192.168.0.50:80",
      "https://node.local:443",
      "javascript:alert(1)",
      "data:text/html,x",
      "file:///etc/passwd",
      "admin:secret@192.168.0.50:5800",
      "good.example@evil.example:80",
      "host/path:80",
      "host?x=1:80",
      "host#a:80",
      "host name:80",
      "999.999.999.999:80",
    ];
    for (const address of bad) expect(nodePanelUrl(address), String(address)).toBeNull();
  });
});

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

const machine = (id: string, kind: Machine["connection"]["kind"], address = ""): Machine => ({ id, name: id, model: "ccd-mtc", station: "", connection: { kind, address, token_set: kind === "node" }, dcf: "", rcf: "", cfg: "" });

async function show(machines: Machine[]) {
  const api = { machines: async () => machines } as unknown as Api;
  root = createRoot(box!);
  await act(async () =>
    root!.render(
      <AppContext.Provider value={{ ...makeApp("admin"), api }}>
        <MachinesPage />
      </AppContext.Provider>,
    ),
  );
  await settle();
}

const links = () => [...box!.querySelectorAll("a")];
const button = (name: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;

describe("the page of the machines", () => {
  it("links the panel of a node, in a new tab that is told nothing, and not the panel of a simulator", async () => {
    await show([machine("n1", "node", "10.0.0.5:5800"), machine("d1", "demo")]);
    expect(links()).toHaveLength(1);
    const a = links()[0];
    expect(a.getAttribute("href")).toBe("http://10.0.0.5/#/machine");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    expect(a.textContent).toBe("Open the node's web panel");
  });

  it("says in the form where the stop options are changed", async () => {
    await show([machine("n1", "node", "10.0.0.5:5800")]);
    await act(async () => button("Edit").click());
    await settle();
    expect(links()).toHaveLength(2);
    expect(box!.textContent).toContain("Studio does not change them and never sends that password.");
  });

  it("shows no link for an address that is not one", async () => {
    await show([machine("n1", "node", "javascript:alert(1)")]);
    expect(links()).toHaveLength(0);
  });
});
