// =============================================================================
// EH3D-STUDIO - src/services/pagekit.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* What the tests of the pages share: a page drawn in a box against a server of routes, the buttons found by their words and the clicks. Not part of the application.
 * GPL-3.0-or-later. */
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { expect } from "vitest";
import type { Api } from "../api";
import type { AppState } from "../context";
import type { Role } from "../types";
import { Providers, fakeServer, makeApp, makeServices } from "./testkit";
import type { Handler } from "./testkit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
export let box: HTMLElement | null = null;

export async function unmount() {
  if (root) await act(async () => root!.unmount());
  root = null;
  box?.remove();
  box = null;
}

export async function settle(times = 6) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

export async function show(ui: ReactNode, routes: Record<string, Handler> = {}, api: Partial<Record<keyof Api, unknown>> = {}, role: Role = "operator", more: Partial<AppState> = {}) {
  await unmount();
  box = document.createElement("div");
  document.body.appendChild(box);
  const server = fakeServer(routes);
  const said: [string, string | undefined][] = [];
  const app: AppState = { ...makeApp(role), api: api as unknown as Api, say: (m, k) => void said.push([m, k]), ...more };
  const services = makeServices(server.fetcher, role);
  root = createRoot(box);
  await act(async () => root!.render(<Providers app={app} services={services}>{ui}</Providers>));
  await settle();
  const sent = () => server.calls.filter((c) => c.method !== "GET").map((c) => `${c.method} ${c.path}`);
  return { server, services, said, sent };
}

export const text = () => box!.textContent ?? "";
export const button = (name: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement | undefined;
export const tab = (name: string) => [...box!.querySelectorAll("[role=tab]")].find((t) => t.textContent?.startsWith(name));

export async function click(el: Element | undefined | null) {
  expect(el, "the element to click").toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
}

export async function type(el: Element | undefined | null, value: string) {
  expect(el, "the field to type in").toBeTruthy();
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el!.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  await settle();
}

export async function pick(input: Element | undefined | null, files: File[]) {
  expect(input, "the file field").toBeTruthy();
  await act(async () => {
    Object.defineProperty(input, "files", { value: files, configurable: true });
    input!.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle(12);
}
