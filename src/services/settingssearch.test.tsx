// =============================================================================
// EH3D-STUDIO - src/services/settingssearch.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The search of the settings of the server: by words in any of what a person reads of a setting, and only the ones that are not at their default. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ServerSettings } from "../components/ServerSettings";
import { EMBEDDED_CONTRACT } from "./embeddedcontract";
import { findSettings, groupSettings, isChanged } from "./settingscontract";
import { Providers, fakeServer, makeApp, makeServices } from "./testkit";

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

const groups = groupSettings(EMBEDDED_CONTRACT);
const keys = (found: ReturnType<typeof findSettings>) => found.flatMap((g) => g.settings.map((s) => s.key));

describe("the search of the settings", () => {
  it("finds by the key, by every word and without minding accents or capitals", () => {
    expect(keys(findSettings(groups, "BAMBU_REMEMBER", "en"))).toEqual(["bambu_remember_certificate"]);
    expect(keys(findSettings(groups, "remember bambu certificate", "en"))).toContain("bambu_remember_certificate");
    expect(keys(findSettings(groups, "sesion", "es")).length).toBeGreaterThan(0);
    expect(findSettings(groups, "no-such-setting-anywhere", "en")).toEqual([]);
    expect(keys(findSettings(groups, "  ", "en"))).toHaveLength(EMBEDDED_CONTRACT.settings.length);
  });

  it("counts as changed what is not at its default or waits for a restart", () => {
    const one = EMBEDDED_CONTRACT.settings.find((s) => s.key === "bambu_remember_certificate")!;
    expect(isChanged(one, {})).toBe(false);
    expect(isChanged(one, { bambu_remember_certificate: false })).toBe(false);
    expect(isChanged(one, { bambu_remember_certificate: true })).toBe(true);
    expect(isChanged(one, { bambu_remember_certificate: false }, { bambu_remember_certificate: true })).toBe(true);
  });

  it("narrows the page and says how many it shows", async () => {
    const values: Record<string, unknown> = {};
    for (const s of EMBEDDED_CONTRACT.settings) values[s.key] = s.default;
    values.bambu_remember_certificate = true;
    const server = fakeServer({ "GET /settings/contract": () => ({ ...EMBEDDED_CONTRACT, values, server_version: "1.2.3" }) });
    root = createRoot(box!);
    await act(async () => root!.render(<Providers app={makeApp("admin")} services={makeServices(server.fetcher, "admin")}><ServerSettings /></Providers>));
    for (let i = 0; i < 6; i++) await act(async () => new Promise<void>((r) => setTimeout(r, 0)));
    const rows = () => [...box!.querySelectorAll("tr[data-setting]")].map((r) => r.getAttribute("data-setting"));
    expect(rows()).toHaveLength(EMBEDDED_CONTRACT.settings.length);
    await act(async () => (box!.querySelector('[role="search"] input[type="checkbox"]') as HTMLInputElement).click());
    expect(rows()).toEqual(["bambu_remember_certificate"]);
    expect(box!.textContent).toContain(`1 of ${EMBEDDED_CONTRACT.settings.length} settings`);
    const input = box!.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "laser");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(rows()).toEqual([]);
  });
});
