// =============================================================================
// EH3D-STUDIO - src/components/SystemCards.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The cards of the system against a double of the server: what an administrator sees, what is sent for a backup and a restore, and who sees nothing. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Api } from "../api";
import { AppContext } from "../context";
import { fakeServer, makeApp, refusal } from "../services/testkit";
import type { Handler } from "../services/testkit";
import { SystemCards } from "./SystemCards";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let box: HTMLElement;

beforeEach(() => {
  box = document.createElement("div");
  document.body.appendChild(box);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  box.remove();
});

const HEALTH = {
  cpu: { cores: 4, usage_pct: 12.5, load_1m: 0.2 },
  memory: { total_mb: 8192, available_mb: 4096, used_pct: 50 },
  disk: null,
  temperature_c: 82,
  warnings: ["temperature_high"],
};
const RESTORE = { enabled: true, max_mb: 4096, uploaded_bytes: 10, pending: null };

async function show(routes: Record<string, Handler>, role: "admin" | "operator" = "admin") {
  const server = fakeServer(routes);
  const api = new Api("t", server.fetcher);
  const said: string[] = [];
  const app = { ...makeApp(role), api };
  root = createRoot(box);
  await act(async () => {
    root!.render(
      <AppContext.Provider value={{ ...app, say: (m: string) => said.push(m) }}>
        <SystemCards />
      </AppContext.Provider>,
    );
  });
  await act(async () => new Promise((r) => setTimeout(r, 0)));
  return { calls: server.calls, said };
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === label)!;
const twice = async (b: HTMLButtonElement) => {
  await act(async () => b.click());
  await act(async () => b.click());
  await act(async () => new Promise((r) => setTimeout(r, 0)));
};

describe("the cards of the system", () => {
  it("are for an administrator alone, and a server without the routes shows none", async () => {
    const other = await show({ "GET /system/health": () => HEALTH }, "operator");
    expect(box.textContent).toBe("");
    expect(other.calls).toHaveLength(0);
    await act(async () => root!.unmount());
    await show({});
    expect(box.textContent).toBe("");
  });

  it("show the figures and the warnings, with a dash for what the system does not say", async () => {
    await show({ "GET /system/health": () => HEALTH, "GET /system/restore": () => ({ ...RESTORE, enabled: false }) });
    expect(box.textContent).toContain("12.5 %");
    expect(box.textContent).toContain("8.0 GB");
    expect(box.textContent).toContain("82 °C");
    expect(box.textContent).toContain("backup_enabled");
    // with backups off the only password field is the one of the login, asked again to switch them on
    expect(box.querySelectorAll("input[type=password]")).toHaveLength(1);
  });

  it("send the password of a backup only when it is long enough and typed twice, and clear it", async () => {
    const create = vi.fn(() => "blob:x");
    (URL as unknown as { createObjectURL: unknown }).createObjectURL = create;
    (URL as unknown as { revokeObjectURL: unknown }).revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const page = await show({ "GET /system/restore": () => RESTORE, "POST /system/backup": () => new Response("EH3DBKUP") });
    const [first, again] = [...box.querySelectorAll<HTMLInputElement>("input[autocomplete=new-password]")];
    await act(async () => type(first, "a long password"));
    expect(button("Make the backup").disabled).toBe(true);
    await act(async () => type(again, "a long password"));
    // without the password of the login asked again nothing is sent
    expect(button("Make the backup").disabled).toBe(true);
    const [mine, code] = [...box.querySelectorAll<HTMLInputElement>("[data-proof]")];
    await act(async () => type(mine, "login password"));
    await act(async () => type(code, " 123456 "));
    await twice(button("Make the backup"));
    const sent = page.calls.find((c) => c.method === "POST" && c.path === "/system/backup")!;
    expect(sent.body).toEqual({ password: "a long password", confirm: "backup", account_password: "login password", code: "123456" });
    expect(box.querySelector<HTMLInputElement>("[data-proof=password]")!.value).toBe("");
    expect(create).toHaveBeenCalled();
    expect(first.value).toBe("");
    vi.restoreAllMocks();
  });

  it("ask for the restore of the uploaded file and say what the server refuses", async () => {
    const page = await show({ "GET /system/restore": () => RESTORE, "POST /system/restore": () => refusal(422, "bad_backup") });
    const opening = box.querySelector<HTMLInputElement>("input[autocomplete=off]")!;
    await act(async () => type(opening, "another password"));
    // the second proof of the card is the one of the restore
    await act(async () => type([...box.querySelectorAll<HTMLInputElement>("[data-proof=password]")][1], "login password"));
    await twice(button("Restore"));
    const sent = page.calls.find((c) => c.method === "POST" && c.path === "/system/restore")!;
    expect(sent.body).toEqual({ password: "another password", confirm: "restore", account_password: "login password" });
    expect(page.said.join(" ")).toContain("wrong password");
  });
});
