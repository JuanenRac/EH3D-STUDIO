// =============================================================================
// EH3D-STUDIO - src/services/hand.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* Moving by hand and the test fire: the button that is held (its beats, and every way it ends) and the panel that asks for the password, against a stand-in server with made-up
 * data. Everything that takes the finger off the page has to let the button go. No machine is behind any of it. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Api, ApiError, CLIENT_HEADER } from "../api";
import { HandMoveCard } from "../components/HandMove";
import type { Role } from "../types";
import { HAND_DEFAULTS, HAND_KEY, HandClient, HeldOrder, parseHandNumber, readHand, saveHand, validHand } from "./hand";
import type { HoldEvents } from "./hand";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";
import type { WorkMachineInfo } from "./types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// ---- the held button alone

function fakeClient(beatMs = 500, maxS = 60) {
  const said: string[] = [];
  const client = {
    arm: vi.fn(async (m: string) => {
      said.push(`arm ${m}`);
      return { hold: "h-1", beatMs, maxS };
    }),
    beat: vi.fn(async () => {
      said.push("beat");
    }),
    release: vi.fn(async () => {
      said.push("release");
    }),
    order: vi.fn(async (_m: string, route: string, body: Record<string, unknown>) => {
      said.push(`${route} ${body.hold}`);
    }),
  };
  const events = { held: vi.fn(), failed: vi.fn(), done: vi.fn(), used: vi.fn() } satisfies HoldEvents;
  return { client, events, said, order: new HeldOrder(client as unknown as HandClient, events) };
}

describe("the button that is held", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("takes a hold, beats it twice in each window, sends the order once and lets go when the finger leaves", async () => {
    const f = fakeClient();
    f.order.press("c1", "jog", (hold) => ({ hold }));
    f.order.press("c1", "jog", (hold) => ({ hold }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.client.arm).toHaveBeenCalledTimes(1);
    expect(f.client.order).toHaveBeenCalledTimes(1);
    expect(f.client.beat).toHaveBeenCalledTimes(4);
    f.order.release();
    f.order.release();
    await vi.advanceTimersByTimeAsync(5000);
    expect(f.client.beat).toHaveBeenCalledTimes(4);
    expect(f.client.release).toHaveBeenCalledTimes(1);
    expect(f.events.held.mock.calls).toEqual([[true], [false]]);
    expect(f.events.failed).not.toHaveBeenCalled();
    expect(f.order.active).toBe(false);
  });

  it("never sends the order when the finger left before the hold was given", async () => {
    const f = fakeClient();
    f.order.press("c1", "jog", (hold) => ({ hold }));
    f.order.release();
    await vi.advanceTimersByTimeAsync(2000);
    expect(f.client.order).not.toHaveBeenCalled();
    expect(f.client.beat).not.toHaveBeenCalled();
    expect(f.client.release).toHaveBeenCalledWith("c1", "h-1");
  });

  it("ends when a beat does not get through", async () => {
    const f = fakeClient();
    f.client.beat.mockRejectedValueOnce(new ApiError(0, "unreachable", ""));
    f.order.press("l1", "laser/test-fire", (hold) => ({ hold }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(f.client.beat).toHaveBeenCalledTimes(1);
    expect(f.client.release).toHaveBeenCalledTimes(1);
    expect(f.events.failed).toHaveBeenCalledWith("failed", expect.objectContaining({ code: "unreachable" }));
    expect(f.order.active).toBe(false);
  });

  it("ends when a beat gets no answer within one window of the server", async () => {
    const f = fakeClient();
    f.client.beat.mockImplementation(() => new Promise<void>(() => undefined));
    f.order.press("c1", "jog", (hold) => ({ hold }));
    await vi.advanceTimersByTimeAsync(749);
    expect(f.order.active).toBe(true);
    await vi.advanceTimersByTimeAsync(2);
    expect(f.order.active).toBe(false);
    expect(f.events.failed).toHaveBeenCalledWith("failed", expect.objectContaining({ code: "timeout" }));
    expect(f.client.release).toHaveBeenCalledTimes(1);
  });

  it("ends after the longest time the server allows", async () => {
    const f = fakeClient(500, 5);
    f.order.press("c1", "jog", (hold) => ({ hold }));
    await vi.advanceTimersByTimeAsync(6000);
    expect(f.events.failed).toHaveBeenCalledWith("too_long", undefined);
    expect(f.client.release).toHaveBeenCalledTimes(1);
    expect(f.order.active).toBe(false);
  });

  it("ends when the order is refused", async () => {
    const f = fakeClient();
    f.client.order.mockRejectedValueOnce(new ApiError(409, "enclosure_open", ""));
    f.order.press("l1", "laser/test-fire", (hold) => ({ hold }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.events.failed).toHaveBeenCalledWith("failed", expect.objectContaining({ code: "enclosure_open" }));
    expect(f.client.release).toHaveBeenCalledTimes(1);
  });
});

describe("the settings of the hand", () => {
  afterEach(() => window.localStorage.clear());

  it("keeps what is inside the ranges and nothing else", () => {
    expect(readHand()).toEqual(HAND_DEFAULTS);
    expect(saveHand({ ...HAND_DEFAULTS, feed: 900 })).toBe(true);
    expect(readHand().feed).toBe(900);
    expect(saveHand({ ...HAND_DEFAULTS, feed: 0 })).toBe(false);
    window.localStorage.setItem(HAND_KEY, '{"fireSeconds":99}');
    expect(readHand()).toEqual(HAND_DEFAULTS);
    window.localStorage.setItem(HAND_KEY, "not json");
    expect(readHand()).toEqual(HAND_DEFAULTS);
    expect(validHand({ ...HAND_DEFAULTS, stepsMm: [0.1, 1, Number.NaN] })).toBe(false);
    expect(parseHandNumber("0,5")).toBe(0.5);
    expect(parseHandNumber("")).toBeNaN();
  });
});

describe("the login in the cookie of the server", () => {
  it("sends the header of Studio with the requests of the services too", async () => {
    const seen: Record<string, string>[] = [];
    const api = new Api(null, async (_input, init) => {
      seen.push((init?.headers ?? {}) as Record<string, string>);
      return new Response("{}");
    });
    api.cookieMode = true;
    await api.transport().fetcher("/api/v1/plugins", { headers: { a: "b" } });
    api.cookieMode = false;
    await api.transport().fetcher("/api/v1/plugins", {});
    expect(seen[0]).toMatchObject({ a: "b", [CLIENT_HEADER]: "studio" });
    expect(seen[1]?.[CLIENT_HEADER]).toBeUndefined();
  });
});

// ---- the panel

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
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
});

async function settle(times = 4) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

const MACHINES: WorkMachineInfo[] = [
  { id: "c1", name: "Router", plugin: "cnc", state: "idle", job: null, detail: { latched: false } },
  { id: "l1", name: "Bench laser", plugin: "laser", state: "idle", job: null, detail: { estop_latched: false } },
  { id: "c2", name: "Held router", plugin: "cnc", state: "idle", job: null, detail: { latched: true } },
];

const ROUTES: Record<string, Handler> = {
  "GET /auth/motion-unlock": () => ({ enabled: true, required: true, unlocked: false, expires_in_s: 0, timeout_s: 300 }),
  "POST /auth/motion-unlock": (c) => ((c.body as { password: string }).password === "right" ? { required: true, unlocked: true, expires_in_s: 300, timeout_s: 300 } : refusal(403, "wrong_password")),
  "DELETE /auth/motion-unlock": () => ({ required: true, unlocked: false, expires_in_s: 0, timeout_s: 300 }),
  "POST /work/machines/c1/hold": () => ({ hold: "h-c1", beat_ms: 2000, max_s: 60 }),
  "POST /work/machines/l1/hold": () => ({ hold: "h-l1", beat_ms: 2000, max_s: 60 }),
  "POST /work/machines/c1/hold/h-c1/beat": () => ({ ok: true }),
  "POST /work/machines/l1/hold/h-l1/beat": () => ({ ok: true }),
  "DELETE /work/machines/c1/hold/h-c1": () => ({ ok: true }),
  "DELETE /work/machines/l1/hold/h-l1": () => ({ ok: true }),
  "POST /work/machines/c1/jog": () => ({ axis: "x" }),
  "POST /work/machines/l1/laser/test-fire": () => ({ fired: true }),
};

async function show(role: Role = "operator", routes: Record<string, Handler> = ROUTES, machines = MACHINES) {
  const server = fakeServer(routes);
  const services = makeServices(server.fetcher, role);
  root = createRoot(box!);
  const draw = (list: WorkMachineInfo[]) =>
    act(async () =>
      root!.render(
        <Providers app={makeApp(role)} services={services}>
          <HandMoveCard machines={list} />
        </Providers>,
      ),
    );
  await draw(machines);
  const sent = (method: string, path: string) => server.calls.filter((c) => c.method === method && c.path === path);
  return { server, sent, draw, text: () => box!.textContent ?? "" };
}

const button = (name: string, within: ParentNode = box!) => [...within.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement | undefined;
const machine = (id: string) => box!.querySelector(`[data-hand="${id}"]`) as HTMLElement;
const password = () => box!.querySelector("input[type=password]") as HTMLInputElement | null;

async function click(el: Element | undefined | null) {
  expect(el, "the element to click").toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
}

const confirmation = () => box!.querySelector("input[name=motion-confirm]") as HTMLInputElement | null;

async function typePassword(value: string) {
  if (!confirmation()!.checked) await click(confirmation());
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(password(), value);
    password()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await click(button("Unlock movement"));
}

async function fire(target: EventTarget, event: Event) {
  await act(async () => {
    target.dispatchEvent(event);
  });
  await settle();
}

const pointer = (type: string, extra: MouseEventInit = {}) => new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...extra });
const key = (type: string, k: string, repeat = false) => new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, repeat });

async function open() {
  const p = await show();
  await click(button("Activate"));
  await typePassword("right");
  return p;
}

describe("the panel of moving by hand", () => {
  it("is not there for a viewer, nor without a machine that moves by hand", async () => {
    const p = await show("viewer");
    expect(p.text()).toBe("");
    await p.draw([]);
    expect(p.text()).toBe("");
  });

  it("asks for the password when it is activated, and shows nothing that moves until the server takes it", async () => {
    const p = await show();
    expect(password()).toBeNull();
    await click(button("Activate"));
    expect(button("+X")).toBeUndefined();
    await typePassword("wrong");
    expect(box!.querySelector("[role=alert]")?.textContent).toContain("That is not your password.");
    expect(password()!.value).toBe("");
    expect(button("+X")).toBeUndefined();
    await typePassword("right");
    expect(button("+X")).toBeTruthy();
    expect(button("Hold to fire")).toBeTruthy();
    expect(machine("c2").querySelectorAll("button")).toHaveLength(0);
    expect(p.sent("POST", "/auth/motion-unlock").map((c) => c.body)).toEqual([{ password: "wrong" }, { password: "right" }]);
  });

  it("jogs with the hold while the button is held and lets it go when it comes up", async () => {
    const p = await open();
    await fire(button("+X", machine("c1"))!, pointer("pointerdown"));
    expect(p.sent("POST", "/work/machines/c1/hold").map((c) => c.body)).toEqual([{ confirm: true }]);
    expect(p.sent("POST", "/work/machines/c1/jog").map((c) => c.body)).toEqual([{ axis: "x", distance_mm: 1, feed: 600, hold: "h-c1" }]);
    expect(p.sent("DELETE", "/work/machines/c1/hold/h-c1")).toHaveLength(0);
    await fire(button("+X", machine("c1"))!, pointer("pointerup"));
    expect(p.sent("DELETE", "/work/machines/c1/hold/h-c1")).toHaveLength(1);
  });

  it("fires the laser with the hold, by the keyboard too, and a key that repeats presses once", async () => {
    const p = await open();
    const b = button("Hold to fire")!;
    await fire(b, key("keydown", " "));
    await fire(b, key("keydown", " ", true));
    expect(p.sent("POST", "/work/machines/l1/laser/test-fire").map((c) => c.body)).toEqual([{ power_pct: 1, seconds: 0.2, hold: "h-l1" }]);
    await fire(b, key("keyup", " "));
    expect(p.sent("DELETE", "/work/machines/l1/hold/h-l1")).toHaveLength(1);
  });

  const ways: [string, (b: HTMLButtonElement) => Promise<void>][] = [
    ["the finger slides off the button", (b) => fire(b, pointer("pointerout", { relatedTarget: document.body }))],
    ["the gesture is taken away", (b) => fire(b, pointer("pointercancel"))],
    ["the button loses the focus", (b) => fire(b, new FocusEvent("focusout", { bubbles: true }))],
    ["the window loses the focus", () => fire(window, new Event("blur"))],
    ["the network goes", () => fire(window, new Event("offline"))],
    ["the page is closed", () => fire(window, new Event("pagehide"))],
    ["the page is frozen", () => fire(document, new Event("freeze"))],
    ["Escape is pressed", () => fire(window, key("keydown", "Escape"))],
    [
      "another tab of the browser is shown",
      () => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        return fire(document, new Event("visibilitychange"));
      },
    ],
  ];

  for (const [how, away] of ways) {
    it(`lets the button go when ${how}`, async () => {
      const p = await open();
      for (const [name, path] of [["+X", "/work/machines/c1/hold/h-c1"], ["Hold to fire", "/work/machines/l1/hold/h-l1"]] as const) {
        if (!button(name)) break;
        const b = button(name)!;
        await fire(b, pointer("pointerdown"));
        expect(p.sent("DELETE", path)).toHaveLength(0);
        await away(b);
        expect(p.sent("DELETE", path)).toHaveLength(1);
      }
    });
  }

  it("asks for the confirmation each time it is armed", async () => {
    const p = await show();
    await click(button("Activate"));
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(password(), "right");
      password()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(button("Unlock movement")!.disabled).toBe(true);
    await click(confirmation());
    await click(button("Unlock movement"));
    expect(button("+X")).toBeTruthy();
    await click(button("Lock again"));
    expect(confirmation()!.checked).toBe(false);
    expect(p.sent("POST", "/auth/motion-unlock")).toHaveLength(1);
  });

  it("only says that it is off when the server has it switched off", async () => {
    const p = await show("operator", { ...ROUTES, "GET /auth/motion-unlock": () => ({ enabled: false, required: true, unlocked: false, expires_in_s: 0, timeout_s: 300 }) });
    await click(button("Activate"));
    expect(p.text()).toContain("hand_motion_enabled");
    expect(password()).toBeNull();
    expect(button("+X")).toBeUndefined();
  });

  it("takes everything away when the server switches it off while a button is held", async () => {
    const p = await show("operator", { ...ROUTES, "POST /work/machines/c1/jog": () => refusal(409, "hand_motion_off") });
    await click(button("Activate"));
    await typePassword("right");
    await fire(button("+X")!, pointer("pointerdown"));
    expect(button("+X")).toBeUndefined();
    expect(password()).toBeNull();
    expect(p.sent("DELETE", "/work/machines/c1/hold/h-c1")).toHaveLength(1);
  });

  it("locks again when the page is closed", async () => {
    const p = await open();
    await fire(window, new Event("pagehide"));
    expect(p.sent("DELETE", "/auth/motion-unlock")).toHaveLength(1);
    expect(password()).toBeTruthy();
  });

  it("lets go and locks when the panel is closed, and asks for the password again", async () => {
    const p = await open();
    await fire(button("+X")!, pointer("pointerdown"));
    await click(button("Close"));
    expect(p.sent("DELETE", "/work/machines/c1/hold/h-c1")).toHaveLength(1);
    expect(p.sent("DELETE", "/auth/motion-unlock")).toHaveLength(1);
    await click(button("Activate"));
    expect(password()).toBeTruthy();
    expect(button("+X")).toBeUndefined();
  });

  it("lets go and locks when the page of Studio is left", async () => {
    const p = await open();
    await fire(button("+X")!, pointer("pointerdown"));
    await act(async () => root!.unmount());
    root = null;
    expect(p.sent("DELETE", "/work/machines/c1/hold/h-c1")).toHaveLength(1);
    expect(p.sent("DELETE", "/auth/motion-unlock")).toHaveLength(1);
  });

  it("takes the button away from a machine that latches while it is held", async () => {
    const p = await open();
    await fire(button("+X")!, pointer("pointerdown"));
    await p.draw(MACHINES.map((m) => (m.id === "c1" ? { ...m, detail: { latched: true } } : m)));
    await settle();
    expect(p.sent("DELETE", "/work/machines/c1/hold/h-c1")).toHaveLength(1);
    expect(machine("c1").querySelectorAll("button")).toHaveLength(0);
  });

  it("asks for the password again when the server says the unlock ended", async () => {
    const p = await show("operator", { ...ROUTES, "POST /work/machines/c1/hold": () => refusal(403, "motion_locked") });
    await click(button("Activate"));
    await typePassword("right");
    await fire(button("+X")!, pointer("pointerdown"));
    expect(password()).toBeTruthy();
    expect(p.sent("POST", "/work/machines/c1/jog")).toHaveLength(0);
  });
});
