// =============================================================================
// EH3D-STUDIO - src/components/TwoStepCard.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The second step of the sign-in against a double of the server: turning it on and off, the recovery codes shown once, the code asked at sign-in and the switch of the backups. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Api } from "../api";
import { AppContext } from "../context";
import { Login } from "../pages/Login";
import { fakeServer, makeApp, refusal } from "../services/testkit";
import type { Handler } from "../services/testkit";
import { SystemCards } from "./SystemCards";
import { TwoStepCard } from "./TwoStepCard";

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

const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));

async function show(routes: Record<string, Handler>, node: ReactNode) {
  const server = fakeServer(routes);
  const api = new Api("t", server.fetcher);
  const said: string[] = [];
  const app = { ...makeApp("admin"), api };
  root = createRoot(box);
  await act(async () => {
    root!.render(<AppContext.Provider value={{ ...app, say: (m: string) => said.push(m) }}>{node}</AppContext.Provider>);
  });
  await settle();
  return { calls: server.calls, said, api };
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === label)!;
const click = async (label: string) => {
  await act(async () => button(label).click());
  await settle();
};
const password = () => box.querySelector<HTMLInputElement>("input[type=password]")!;
const code = () => box.querySelector<HTMLInputElement>("input[autocomplete=one-time-code]")!;

describe("two-step sign-in", () => {
  it("is not shown by a server without the routes", async () => {
    await show({}, <TwoStepCard />);
    expect(box.textContent).toBe("");
  });

  it("is turned on with the password and the first code, and shows the recovery codes once", async () => {
    let on = false;
    const page = await show(
      {
        "GET /auth/totp": () => ({ enabled: on, recovery_left: on ? 2 : 0 }),
        "POST /auth/totp/setup": () => ({ secret: "ABCDEFGH", uri: "otpauth://totp/x?secret=ABCDEFGH" }),
        "POST /auth/totp/enable": () => {
          on = true;
          return { recovery_codes: ["aaaa-bbbb", "cccc-dddd"] };
        },
      },
      <TwoStepCard />,
    );
    await act(async () => type(password(), "a long password"));
    await click("Turn on");
    expect(page.calls.find((c) => c.path === "/auth/totp/setup")!.body).toEqual({ password: "a long password" });
    expect(box.textContent).toContain("ABCDEFGH");
    await act(async () => type(code(), " 123456 "));
    await click("Confirm the code");
    expect(page.calls.find((c) => c.path === "/auth/totp/enable")!.body).toEqual({ code: "123456" });
    expect(box.querySelector("[data-testid=recovery-codes]")!.textContent).toBe("aaaa-bbbb\ncccc-dddd");
    await click("I have saved them");
    expect(box.textContent).not.toContain("aaaa-bbbb");
    expect(box.textContent).toContain("2 recovery codes left");
  });

  it("says what the server refuses", async () => {
    const page = await show(
      { "GET /auth/totp": () => ({ enabled: true, recovery_left: 9 }), "POST /auth/totp/recovery-codes": () => refusal(403, "totp_used") },
      <TwoStepCard />,
    );
    await act(async () => type(password(), "a long password"));
    await act(async () => type(code(), "123456"));
    await click("New recovery codes");
    expect(page.said.join(" ")).toContain("used already");
  });

  it("asks for the code at sign-in only when the server says so", async () => {
    let asked = 0;
    const sent: unknown[] = [];
    const server = fakeServer({
      "GET /setup": () => ({ needed: false }),
      "POST /auth/login": () => {
        asked += 1;
        return asked === 1 ? refusal(401, "totp_required") : { token: "t2", name: "ana", role: "viewer", expires_s: 60 };
      },
    });
    const api = new Api("", server.fetcher);
    let signed = false;
    root = createRoot(box);
    await act(async () => {
      root!.render(<Login api={api} lang="en" onLang={() => undefined} onSignedIn={() => (signed = true)} />);
    });
    await settle();
    expect(code()).toBeNull();
    const name = box.querySelector<HTMLInputElement>("input:not([type])")!;
    await act(async () => type(name, "ana"));
    await act(async () => type(password(), "a long password"));
    const submit = async () => {
      await act(async () => box.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
      await settle();
    };
    await submit();
    expect(code()).not.toBeNull();
    await act(async () => type(code(), "654321"));
    await submit();
    sent.push(...server.calls.filter((c) => c.path === "/auth/login").map((c) => c.body));
    expect(sent).toHaveLength(2);
    expect(sent[0]).not.toHaveProperty("code");
    expect(sent[1]).toHaveProperty("code", "654321");
    expect(signed).toBe(true);
  });
});

describe("the switch of the backups", () => {
  it("is turned on from the card, confirmed as a looser value", async () => {
    const page = await show(
      {
        "GET /system/health": () => ({ cpu: { cores: 1, usage_pct: null, load_1m: null }, memory: null, disk: null, temperature_c: null, warnings: [] }),
        "GET /system/restore": () => ({ enabled: false, max_mb: 10, uploaded_bytes: 0, pending: null }),
        "PUT /auth/policy": () => ({}),
      },
      <SystemCards />,
    );
    const turnOn = button("Turn backups on");
    expect(turnOn.disabled).toBe(true);
    const mine = document.querySelector<HTMLInputElement>("[data-proof=password]")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(mine, "login password");
      mine.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => turnOn.click());
    await act(async () => turnOn.click());
    await settle();
    const sent = page.calls.find((c) => c.method === "PUT" && c.path === "/auth/policy")!;
    expect(sent.body).toEqual({ key: "backup_enabled", value: true, confirm_weak: true, account_password: "login password" });
  });
});
