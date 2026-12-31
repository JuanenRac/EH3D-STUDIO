// =============================================================================
// EH3D-STUDIO - src/restartzones.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* A restart of the server that waits for a person, and the keep-out boxes of a machine, against doubles of the server. Nothing here has run against a machine. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import type { Api } from "./api";
import { text as say } from "./i18n";
import { machineExport, machineImport } from "./jobtools";
import { MachinesPage, UpdatesPage } from "./pages/Configure";
import { box, button, click, show, text, type, unmount } from "./services/pagekit";

afterEach(unmount);

const waiting = (more: Record<string, unknown> = {}) => ({
  id: "r-1",
  why: "old",
  mark_jobs: 1,
  mark_age_s: 90,
  discards: { jobs_known: true, jobs: [{ id: "j-7", machine: "m1", name: "Board", state: "running" }], logins_end: true },
  ...more,
});
const view = (restart: unknown) => async () => ({ enabled: true, state: "idle", pending: false, message: "", log: [], components: [], restart });
const updates = (restart: unknown, restartServer = vi.fn(async () => ({}))) => ({ api: { updates: view(restart), restartServer } as unknown as Partial<Record<keyof Api, unknown>>, restartServer });

describe("a restart that waits for a person", () => {
  it("shows what is lost before it can be confirmed, and confirms exactly that", async () => {
    const u = updates(waiting());
    await show(<UpdatesPage />, {}, u.api, "admin");
    expect(text()).toContain(say("en", "rs_why_old"));
    expect(button(say("en", "rs_confirm"))).toBeUndefined();
    await click(button(say("en", "rs_open")));
    expect(text()).toContain("m1: Board");
    expect(text()).toContain(say("en", "rs_logins"));
    expect(u.restartServer).not.toHaveBeenCalled();
    await click(button(say("en", "rs_confirm")));
    expect(u.restartServer.mock.calls).toEqual([["r-1", ["j-7"]]]);
  });

  it("says that any job may be running when the server could not read them", async () => {
    await show(<UpdatesPage />, {}, updates(waiting({ discards: { jobs_known: false, jobs: [], logins_end: false } })).api, "admin");
    await click(button(say("en", "rs_open")));
    expect(text()).toContain(say("en", "rs_unknown"));
    expect(text()).not.toContain(say("en", "rs_none"));
  });

  it("does not confirm again by itself when the server says it changed", async () => {
    const refused = vi.fn(async () => {
      throw new ApiError(409, "restart_changed", "");
    });
    const p = await show(<UpdatesPage />, {}, updates(waiting(), refused).api, "admin");
    await click(button(say("en", "rs_open")));
    await click(button(say("en", "rs_confirm")));
    expect(refused).toHaveBeenCalledTimes(1);
    expect(button(say("en", "rs_confirm"))).toBeUndefined();
    expect(p.said.at(-1)![1]).toBe("error");
  });

  it("is not there when no restart waits", async () => {
    await show(<UpdatesPage />, {}, updates(null).api, "admin");
    expect(box!.querySelector('[data-testid="restart-waiting"]')).toBeNull();
  });
});

const machine = { id: "m1", name: "Drill", model: "ccd-mtc", station: "", connection: { kind: "demo" as const, address: "", token_set: false }, dcf: "", rcf: "", cfg: "" };

describe("the keep-out boxes of a machine", () => {
  it("are edited in its form and sent without the empty lines", async () => {
    const updateMachine = vi.fn(async (_id: string, _body: unknown) => ({}));
    const boxed = { ...machine, keepouts: ["clamp 0 0 0 10 10 10"], keepout_margin_mm: 1 };
    const api = { machines: async () => [boxed], readMachine: async () => ({ machine: boxed, tag: '"v1"' }), updateMachine } as unknown as Partial<Record<keyof Api, unknown>>;
    await show(<MachinesPage />, {}, api, "admin");
    await click(button(say("en", "act_edit")));
    const boxes = box!.querySelector<HTMLTextAreaElement>('[data-field="keepouts"]')!;
    expect(boxes.value).toBe("clamp 0 0 0 10 10 10");
    await type(boxes, "clamp 0 0 0 10 10 10\nvise 20 0 0 30 10 10\n");
    await type(box!.querySelector('[data-field="keepout-margin"]'), "2.5");
    await click(button(say("en", "act_save")));
    expect(updateMachine.mock.calls[0]![1]).toMatchObject({ keepouts: ["clamp 0 0 0 10 10 10", "vise 20 0 0 30 10 10"], keepout_margin_mm: 2.5 });
  });

  it("have no fields on a server that does not know them", async () => {
    await show(<MachinesPage />, {}, { machines: async () => [machine] }, "admin");
    await click(button(say("en", "act_edit")));
    expect(box!.querySelector('[data-field="keepouts"]')).toBeNull();
  });

  it("are carried by the file of the machines", () => {
    const file = machineExport([{ ...machine, keepouts: ["clamp 0 0 0 1 1 1"], keepout_margin_mm: 3 }]);
    expect(machineImport(file)![0]).toMatchObject({ keepouts: ["clamp 0 0 0 1 1 1"], keepout_margin_mm: 3 });
  });
});
