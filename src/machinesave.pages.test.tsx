// =============================================================================
// EH3D-STUDIO - src/machinesave.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* A machine is saved over the version that was read (`If-Match`), and a refusal of that version keeps what was typed and leaves the choice to the person. */
import { afterEach, describe, expect, it } from "vitest";
import { Api } from "./api";
import { MachinesPage } from "./pages/Configure";
import { fakeServer, json, refusal } from "./services/testkit";
import type { Handler } from "./services/testkit";
import { text as say } from "./i18n";
import { box, button, click, show, text, type, unmount } from "./services/pagekit";

afterEach(async () => {
  await unmount();
});

const machine = { id: "m1", name: "Drill", model: "ccd-mtc", station: "", connection: { kind: "demo", address: "", token_set: false }, dcf: "", rcf: "", cfg: "" };

/** A server with one machine; `write` answers its saving. */
function server(write: Handler) {
  const now = { name: "Drill", tag: '"v1"' };
  const s = fakeServer({
    "GET /machines": () => [{ ...machine, name: now.name }],
    "GET /machines/m1": () => json({ ...machine, name: now.name }, 200, { etag: now.tag }),
    "PUT /machines/m1": write,
  });
  const api = new Api("t", s.fetcher);
  const writes = () => s.calls.filter((c) => c.method === "PUT");
  return { now, api, writes };
}

async function open(api: Api) {
  const p = await show(<MachinesPage />, {}, { machines: api.machines, readMachine: api.readMachine, updateMachine: api.updateMachine }, "admin");
  await click(button(say("en", "act_edit")));
  return p;
}

const fields = () => [...box!.querySelectorAll<HTMLInputElement>("input")];
const typed = () => fields().map((i) => i.value);
const rename = (to: string) => type(fields().find((i) => i.value === "Drill"), to);

describe("saving a machine over the version that was read", () => {
  it("sends the tag of the version it read", async () => {
    const s = server(() => machine);
    await open(s.api);
    await click(button(say("en", "act_save")));
    expect(s.writes().map((c) => c.headers["if-match"])).toEqual(['"v1"']);
  });

  it("keeps what was typed on a 412 and writes it only when the person says so", async () => {
    let late = true;
    const s = server(() => {
      if (!late) return machine;
      // somebody saves between the read and the write
      late = false;
      s.now.name = "Renamed by another";
      s.now.tag = '"v2"';
      return refusal(412, "precondition_failed");
    });
    const p = await open(s.api);
    await rename("Mine");
    await click(button(say("en", "act_save")));
    expect(p.said.map((x) => x[0])).toContain(say("en", "mach_changed"));
    expect(typed()).toContain("Mine");
    expect(text()).toContain(say("en", "mach_name"));
    expect(s.writes()).toHaveLength(1);
    await click(button(say("en", "mach_keep_mine")));
    expect(s.writes().map((c) => c.headers["if-match"])).toEqual(['"v1"', '"v2"']);
    expect((s.writes()[1].body as { name: string }).name).toBe("Mine");
  });

  it("loads what the other person saved when what was typed is given up", async () => {
    const s = server(() => machine);
    await open(s.api);
    await rename("Mine");
    s.now.name = "Renamed by another";
    await click(button(say("en", "act_save")));
    await click(button(say("en", "mach_take_theirs")));
    expect(typed()).toContain("Renamed by another");
    expect(typed()).not.toContain("Mine");
    expect(s.writes()).toEqual([]);
  });

  it("keeps what was typed on a 428", async () => {
    const s = server(() => refusal(428, "precondition_required"));
    const p = await open(s.api);
    await rename("Mine");
    await click(button(say("en", "act_save")));
    expect(p.said.map((x) => x[0])).toContain(say("en", "mach_no_tag"));
    expect(typed()).toContain("Mine");
  });
});
