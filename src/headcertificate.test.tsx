// =============================================================================
// EH3D-STUDIO - src/headcertificate.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The certificate of the node of a drill head is written in the machine only when an administrator has seen it and confirmed it. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "./api";
import type { Api } from "./api";
import { HeadCertificate } from "./components/HeadCertificate";
import { AppContext } from "./context";
import { cfgValue, setCfgValue, shownCertificate } from "./model";
import { makeApp } from "./services/testkit";
import type { Machine, MachineInput, Role } from "./types";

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

async function settle(times = 8) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

const OLD = "a".repeat(64);
const NEW = "b".repeat(64);
const refusal = (code: string, shown: string) => new ApiError(409, code, `the node at head_address shows ${shown}`);

async function show(saved: string, role: Role = "admin", nodeNow = NEW) {
  const sent: MachineInput[] = [];
  const said: string[] = [];
  const cfg = `head_node = server\nhead_address = https://head.local\nhead_token =\n${saved ? `head_certificate = ${saved}\n` : ""}`;
  const machine = { id: "m1", name: "M", model: "ccd-mtc", station: "", connection: { kind: "demo", address: "" }, dcf: "", rcf: "", cfg } as unknown as Machine;
  const api = {
    readMachine: async () => ({ machine, tag: '"v1"' }),
    updateMachine: async (_: string, m: MachineInput, tag?: string | null) => {
      expect(tag).toBe('"v1"');
      sent.push(m);
      return machine;
    },
    headStatus: async () => {
      throw refusal(saved ? "node_certificate_changed" : "node_certificate_unconfirmed", nodeNow);
    },
  } as unknown as Api;
  const app = { ...makeApp(role), api, say: (m: string) => void said.push(m) };
  root = createRoot(box!);
  const code = saved ? "node_certificate_changed" : "node_certificate_unconfirmed";
  await act(async () =>
    root!.render(
      <AppContext.Provider value={app}>
        <HeadCertificate machine="m1" error={refusal(code, NEW)} onAccepted={() => undefined} />
      </AppContext.Provider>,
    ),
  );
  await settle();
  const button = (label: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent === label);
  const click = async (label: string) => {
    const b = button(label);
    expect(b, label).toBeDefined();
    await act(async () => b!.click());
    await settle();
  };
  return { sent, said, button, click, text: () => box!.textContent ?? "" };
}

describe("the certificate of the node of the drill head", () => {
  it("reads the fingerprint of a refusal and changes one key of a configuration", () => {
    expect(shownCertificate(`shows another certificate (${NEW}) than head_certificate`)).toBe(NEW);
    expect(shownCertificate("no fingerprint here")).toBeNull();
    // the field of the refusal wins over its words; a server of before has only the words
    expect(shownCertificate(`shows ${OLD}`, NEW.toUpperCase())).toBe(NEW);
    expect(shownCertificate(`shows ${OLD}`, "not a fingerprint")).toBe(OLD);
    const cfg = `x_search_hz = 2700\r\nhead_certificate = ${OLD}\r\n# head_certificate = note\r\n`;
    expect(cfgValue(cfg, "head_certificate")).toBe(OLD);
    expect(setCfgValue(cfg, "head_certificate", NEW)).toBe(`x_search_hz = 2700\r\nhead_certificate = ${NEW}\r\n# head_certificate = note\r\n`);
    expect(setCfgValue("head_node = server", "head_certificate", NEW)).toBe(`head_node = server\nhead_certificate = ${NEW}\n`);
  });

  it("is written only after it has been shown and confirmed", async () => {
    const page = await show("");
    expect(page.sent).toEqual([]);
    await page.click("Accept the certificate…");
    expect(page.text()).toContain(NEW);
    expect(page.sent).toEqual([]);
    await page.click("It is the same: save it");
    expect(page.sent).toHaveLength(1);
    expect(page.sent[0].cfg).toContain(`head_certificate = ${NEW}`);
    expect(page.sent[0].cfg).toContain("head_token =");
  });

  it("warns and needs the tick before a saved one is replaced", async () => {
    const page = await show(OLD);
    await page.click("Accept the certificate…");
    expect(page.text()).toContain("WARNING");
    expect(page.text()).toContain(OLD);
    expect(page.button("Replace the saved certificate")?.disabled).toBe(true);
    await act(async () => box!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    await page.click("Replace the saved certificate");
    expect(page.sent).toHaveLength(1);
    expect(page.sent[0].cfg).toContain(`head_certificate = ${NEW}`);
    expect(page.sent[0].cfg).not.toContain(OLD);
  });

  it("is not written when the node shows another one by the time it is confirmed", async () => {
    const page = await show("", "admin", "c".repeat(64));
    await page.click("Accept the certificate…");
    await page.click("It is the same: save it");
    expect(page.sent).toEqual([]);
    expect(page.said.join(" ")).toContain("nothing was saved");
  });

  it("is offered to an administrator only", async () => {
    const page = await show("", "operator");
    expect(page.button("Accept the certificate…")).toBeUndefined();
    expect(page.text()).toContain("Only an administrator");
  });
});
