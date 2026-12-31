// =============================================================================
// EH3D-STUDIO - src/twice.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* Delicate actions that take two touches, a sign-in with a second step and a late answer to a sign-out, against doubles of the server. */
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Api, ApiError } from "./api";
import { LaserAdjust } from "./components/LaserAdjust";
import { text as say } from "./i18n";
import { UpdatesPage } from "./pages/Configure";
import { Login } from "./pages/Login";
import { MachinePage } from "./pages/MachinePage";
import { JobsPage } from "./pages/Monitor";
import { box, button, click, show, type, unmount } from "./services/pagekit";
import { until } from "./services/testkit";
import type { WorkMachineInfo } from "./services/types";

afterEach(unmount);

describe("the delete of a finished job", () => {
  it("takes two touches", async () => {
    const deleteJob = vi.fn(async () => ({}));
    const jobs = async () => [{ id: "j1", name: "Board", machine: "m1", state: "done", by: "ana", created: 1, progress: 100, items: 1, done: 1, kind: "drill" }];
    await show(<JobsPage />, {}, { jobs, machines: async () => [], deleteJob });
    await click(button(say("en", "act_delete")));
    expect(deleteJob).not.toHaveBeenCalled();
    await click(button(say("en", "sure")));
    expect(deleteJob).toHaveBeenCalledTimes(1);
  });
});

describe("the live adjustment of a laser", () => {
  const laser = (id: string): WorkMachineInfo => ({ id, name: id, plugin: "laser", state: "busy", job: "job-7", capabilities: {}, detail: { live_adjust: { enabled: true, job: "job-7", bounds: { power_pct: { min: 10, max: 100 }, speed_pct: { min: 100, max: 150 } } } } });

  it("is sent with the second touch only", async () => {
    const p = await show(<LaserAdjust machines={[laser("l1")]} />, { "POST /work/machines/l1/laser/adjust": () => ({ power_pct: 50, speed_pct: 100 }) });
    await type(box!.querySelector('[data-field="power"]'), "50");
    await click(button(say("en", "la_send")));
    expect(p.sent()).toEqual([]);
    await click(button(say("en", "sure")));
    expect(p.sent()).toHaveLength(1);
  });

  it("does not carry what was typed to another machine when the chosen one goes", async () => {
    let list = [laser("l1"), laser("l2")];
    let update: () => void = () => undefined;
    const { useState } = await import("react");
    const Host = () => {
      const [, set] = useState(0);
      update = () => set((n) => n + 1);
      return <LaserAdjust machines={list} />;
    };
    await show(<Host />);
    await type(box!.querySelector('[data-field="power"]'), "50");
    list = [laser("l2")];
    await act(async () => update());
    expect(box!.querySelector("select")!.value).toBe("");
    expect(box!.querySelector('[data-field="power"]')).toBeNull();
  });
});

describe("the spindle of a machine", () => {
  it("changes only after it is confirmed", async () => {
    const absent = async () => {
      throw new ApiError(404, "unknown_route", "no");
    };
    const setSpindle = vi.fn(async () => ({}));
    const api = {
      fleet: async () => ({ stations: [], machines: [{ id: "m1", name: "Drill", station: "", state: "idle", job: null, connection: "demo" }], summary: { machines: 1, idle: 1, busy: 0, waiting: 0, stations: 0 } }),
      jobs: async () => [],
      spindle: async () => ({ spindle: "", guard: "reject", limits: null }),
      headStatus: absent,
      headLight: absent,
      headInspection: absent,
      setSpindle,
    };
    await show(<MachinePage id="m1" />, {}, api, "admin");
    const select = [...box!.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "vfd"))!;
    await type(select, "vfd");
    expect(setSpindle).not.toHaveBeenCalled();
    await click(button(say("en", "act_confirm")));
    expect(setSpindle).toHaveBeenCalledWith("m1", { spindle: "vfd" });
  });
});

describe("a sign-out whose answer comes late", () => {
  it("does not throw away the login made in the meantime", async () => {
    let answer: (r: Response) => void = () => undefined;
    const api = new Api("old", () => new Promise<Response>((r) => (answer = r)));
    expect(api.token).toBe("old");
    const out = api.logout().catch(() => undefined);
    api.token = "new";
    answer(new Response("{}", { headers: { "content-type": "application/json" } }));
    await out;
    expect(api.token).toBe("new");
  });
});

describe("the first account", () => {
  it("is not set up again when only the sign-in failed", async () => {
    const setup = vi.fn(async () => ({}));
    const login = vi.fn(async () => {
      throw new ApiError(500, "internal", "boom");
    });
    const api = { setupNeeded: async () => true, setup, login } as unknown as Api;
    await show(<Login api={api} lang="en" onLang={() => undefined} onSignedIn={() => undefined} />);
    const fields = [...box!.querySelectorAll("input")].filter((i) => i.type !== "checkbox");
    for (const [i, value] of ["CODE-1", "admin", "a long enough password"].entries()) await type(fields[i], value);
    await act(async () => void box!.querySelector("form")!.requestSubmit());
    await act(async () => void box!.querySelector("form")!.requestSubmit());
    expect(setup).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledTimes(2);
  });
});

describe("signing in again during an update", () => {
  it("asks for the code of the second step", async () => {
    let reads = 0;
    const updates = async () => {
      reads += 1;
      if (reads > 1) throw new ApiError(401, "unauthorized", "no");
      return { enabled: true, state: "updating", pending: false, message: "", log: [], components: [], steps: [], history: [] };
    };
    const login = vi.fn(async (_n: string, _p: string, _r?: boolean, otp?: string) => {
      if (!otp) throw new ApiError(401, "totp_required", "code");
      return {};
    });
    await show(<UpdatesPage />, {}, { updates, login }, "admin");
    await until(() => expect(box!.querySelector(".up-relogin")).toBeTruthy(), 8000);
    await type(box!.querySelector('.up-relogin input[type="password"]'), "secret password");
    await click(button(say("en", "login_signin")));
    const code = box!.querySelector('.up-relogin input[autocomplete="one-time-code"]');
    expect(code).toBeTruthy();
    await type(code, "123456");
    await click(button(say("en", "login_signin")));
    expect(login).toHaveBeenLastCalledWith("ana", "secret password", false, "123456");
  });
});
