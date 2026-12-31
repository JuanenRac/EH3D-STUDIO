// =============================================================================
// EH3D-STUDIO - src/keepsafe.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* A machine changed by somebody else, what an export leaves out, edits that are not saved and values that cannot be read, against doubles of the server. */
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Api } from "./api";
import { AtcEditor } from "./components/AtcEditor";
import { Fabrication } from "./components/Fabrication";
import { text as say } from "./i18n";
import { machineExport, machineImport, unknownMachineMembers } from "./jobtools";
import { MachinesPage } from "./pages/Configure";
import { box, button, click, show, text, type, unmount } from "./services/pagekit";
import type { Handler } from "./services/testkit";

afterEach(async () => {
  await unmount();
  vi.restoreAllMocks();
});

const machine = { id: "m1", name: "Drill", model: "ccd-mtc", station: "", connection: { kind: "demo", address: "", token_set: false }, dcf: "", rcf: "", cfg: "" };

describe("saving the form of a machine", () => {
  it("does not write over what another person saved since the form was opened", async () => {
    let name = "Drill";
    const updateMachine = vi.fn(async () => ({}));
    const api = { machines: async () => [{ ...machine, name }], readMachine: async () => ({ machine: { ...machine, name }, tag: null }), updateMachine } as unknown as Partial<Record<keyof Api, unknown>>;
    const p = await show(<MachinesPage />, {}, api, "admin");
    await click(button(say("en", "act_edit" as never)));
    name = "Renamed by another";
    await click(button(say("en", "act_save" as never)));
    expect(updateMachine).not.toHaveBeenCalled();
    expect(p.said.map((s) => s[0])).toContain(say("en", "mach_changed"));
  });
});

describe("the file of the machines", () => {
  it("carries the head of the tool and names what it leaves out", () => {
    const file = machineExport([{ ...machine, tool_head: "laser" }]);
    expect(machineImport(file)![0].tool_head).toBe("laser");
    expect(unknownMachineMembers(JSON.stringify({ eh3d_machines: 1, machines: [{ ...machine, spindle: "x" }] }))).toEqual(["spindle"]);
  });
});

const BASE = "/apps/pcb/projects/p-1";
const TAG = "a".repeat(64);
const VIEW = { branch: "firmware", tag: TAG, exists: false, encrypted: false, files: [], warnings: [], record: null };
const routes: Record<string, Handler> = {
  [`GET ${BASE}/files`]: () => ({ files: [{ name: "product.eh3d", version: 1, sha256: TAG, size: 10 }] }),
  [`GET ${BASE}/fabrication`]: () => ({ file: "product.eh3d", tag: TAG, project_id: "x", name: "p", signed: false, findings: [], branches: [] }),
  [`GET ${BASE}/fabrication/branches/code`]: () => ({ ...VIEW, branch: "code" }),
  [`GET ${BASE}/fabrication/branches/assembly`]: () => ({ ...VIEW, branch: "assembly" }),
};
const field = (label: string) => box!.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
const chip = (name: string) => [...box!.querySelectorAll<HTMLButtonElement>("button.chip")].find((b) => b.textContent === name);
const card = () => show(<Fabrication app="pcb" project="p-1" />, routes, { totpStatus: async () => ({ enabled: false }) });

describe("the edits of a branch that are not saved", () => {
  it("are kept until the person says to drop them", async () => {
    await card();
    await click(button("Add a software project"));
    await type(field("Identifier"), "fw");
    await click(chip("Assembly"));
    expect(text()).toContain(say("en", "fab_unsaved"));
    expect(field("Identifier")!.value).toBe("fw");
    await click(button(say("en", "fab_discard")));
    expect(text()).not.toContain(say("en", "fab_unsaved"));
    expect(field("Identifier")).toBeNull();
  });

  it("hold the closing of the page", async () => {
    await card();
    await click(button("Add a software project"));
    const closing = new Event("beforeunload", { cancelable: true });
    await act(async () => void window.dispatchEvent(closing));
    expect(closing.defaultPrevented).toBe(true);
  });
});

describe("a value that cannot be read", () => {
  it("is marked and the branch is not saved without it", async () => {
    await card();
    await click(chip("Assembly"));
    await click(button("Add a part"));
    await type(field("Identifier"), "lid");
    await type(field("Name"), "Lid");
    await type(field("Quantity"), "four");
    expect(field("Quantity")!.getAttribute("aria-invalid")).toBe("true");
    expect(text()).toContain(say("en", "fab_unreadable"));
    expect(button("Save the branch")!.disabled).toBe(true);
  });
});

describe("the changer of tools with a request that cannot be read", () => {
  it("leaves the request as the person has it", async () => {
    const onRequest = vi.fn();
    await show(<AtcEditor request="{ not json" onRequest={onRequest} canEdit />);
    const selects = [...box!.querySelectorAll("select")].filter((s) => [...s.options].some((o) => o.value === "1"));
    for (const [i, s] of selects.slice(0, 3).entries()) await type(s, String(i + 1));
    await click(button(say("en", "atc_use")));
    expect(onRequest).not.toHaveBeenCalled();
    expect(text()).toContain(say("en", "atc_request_unread"));
  });
});
