// =============================================================================
// EH3D-STUDIO - src/importmatch.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* Importing a container over a project, listing every project and dropping the answers that come late, against doubles of the server. */
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { text as say } from "./i18n";
import { FactoryPage } from "./pages/FactoryPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { box, button, click, pick, settle, show, text, type, unmount } from "./services/pagekit";
import { json, refusal } from "./services/testkit";
import type { Handler } from "./services/testkit";
import { StoreClient } from "./services/store";

afterEach(unmount);

const item = (id: string, name: string) => ({ id, app: "studio", name, owner: "ana", etag: `tag-${id}`, files: 1, updated: 1700000000 });
const detail = (id: string, name: string, file: string) => ({ id, app: "studio", name, owner: "ana", etag: `tag-${id}`, bytes: 1, lock: null, files: [{ name: file, version: 1, sha256: "a".repeat(64), size: 20 }] });

const routes = (more: Record<string, Handler> = {}): Record<string, Handler> => ({
  "GET /auth/apps": () => ({ apps: ["studio"], known_only: true }),
  "GET /apps/studio/projects": () => ({ total: 2, offset: 0, limit: 200, items: [item("p-1", "Board A"), item("p-2", "Laser jig")] }),
  "GET /apps/studio/projects/p-1": () => detail("p-1", "Board A", "board.txt"),
  "GET /apps/studio/projects/p-2": () => detail("p-2", "Laser jig", "jig.txt"),
  ...more,
});

const row = (name: string) => [...box!.querySelectorAll(".prow")].find((r) => r.textContent?.includes(name));
const container = () => box!.querySelector<HTMLInputElement>('input[type="file"][accept*=".eh3dproj"]:not([data-new])');
const inputs = () => [...box!.querySelectorAll<HTMLInputElement>('input[type="file"][accept*=".eh3dproj"]')];
const file = () => new File(["PK"], "copy.eh3dproj");

/** A ZIP with one empty entry of each name, marked as deflated (the only method of a container): enough for the list of what it holds. */
function holding(...names: string[]): File {
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const text of names) {
    const name = new TextEncoder().encode(text);
    const head = new Uint8Array(30 + name.length);
    new DataView(head.buffer).setUint32(0, 0x04034b50, true);
    new DataView(head.buffer).setUint16(8, 8, true);
    new DataView(head.buffer).setUint16(26, name.length, true);
    head.set(name, 30);
    const dir = new Uint8Array(46 + name.length);
    new DataView(dir.buffer).setUint32(0, 0x02014b50, true);
    new DataView(dir.buffer).setUint16(10, 8, true);
    new DataView(dir.buffer).setUint16(28, name.length, true);
    new DataView(dir.buffer).setUint32(42, offset, true);
    dir.set(name, 46);
    local.push(head);
    central.push(dir);
    offset += head.length;
  }
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, names.length, true);
  view.setUint16(10, names.length, true);
  view.setUint32(12, central.reduce((n, c) => n + c.length, 0), true);
  view.setUint32(16, offset, true);
  return new File([...local, ...central, end] as BlobPart[], "copy.eh3dproj");
}

describe("importing a container over a project that has files", () => {
  it("asks first, and sends the tag of the project the person saw", async () => {
    const p = await show(<ProjectsPage route="" />, routes({ "POST /apps/studio/projects/p-1/import": () => ({ imported: 1, unchanged: 0 }) }));
    await click(row("Board A"));
    await pick(inputs().at(-1) ?? container(), [file()]);
    expect(p.sent()).toEqual([]);
    expect(text()).toContain(say("en", "pj_import_confirm", { file: "copy.eh3dproj", n: 1 }));
    await click(button(say("en", "act_confirm")));
    await settle(12);
    const post = p.server.calls.find((c) => c.method === "POST")!;
    expect(post.path).toBe("/apps/studio/projects/p-1/import");
    expect(post.headers["if-match"]).toBe('"tag-p-1"');
  });

  it("names the files of the project that the container carries too", async () => {
    await show(<ProjectsPage route="" />, routes());
    await click(row("Board A"));
    await pick(inputs().at(-1), [holding("board.txt", "other.txt")]);
    await settle(12);
    expect([...box!.querySelectorAll(".warn-box li")].map((li) => li.textContent)).toEqual(["board.txt"]);
  });

  it.each([412, 428])("on %i says that nothing was imported, reads the project again and does not send it again", async (status) => {
    const p = await show(<ProjectsPage route="" />, routes({ "POST /apps/studio/projects/p-1/import": () => refusal(status, "precondition_failed") }));
    await click(row("Board A"));
    const reads = () => p.server.calls.filter((c) => c.method === "GET" && c.path === "/apps/studio/projects/p-1").length;
    const before = reads();
    await pick(inputs().at(-1), [file()]);
    await click(button(say("en", "act_confirm")));
    await settle(12);
    expect(text()).toContain(say("en", "pj_import_changed"));
    expect(reads()).toBeGreaterThan(before);
    expect(p.sent()).toEqual(["POST /apps/studio/projects/p-1/import"]);
    expect(button(say("en", "pj_conflict_overwrite"))).toBeUndefined();
  });
});

describe("a file left over from a refused upload", () => {
  it("is forgotten when the notice is closed", async () => {
    await show(
      <ProjectsPage route="" />,
      routes({
        "PUT /apps/studio/projects/p-1/files/content": () => refusal(412, "precondition_failed"),
        "PUT /apps/studio/projects/p-1": () => refusal(412, "precondition_failed"),
      }),
    );
    await click(row("Board A"));
    await pick(box!.querySelector('form.upload input[type="file"]'), [file()]);
    await click(button(say("en", "act_upload")));
    expect(button(say("en", "pj_conflict_overwrite"))).toBeTruthy();
    await click(button(say("en", "act_close")));
    const name = [...box!.querySelectorAll<HTMLInputElement>("input")].find((i) => i.value === "Board A");
    await type(name, "Board A2");
    await click(button(say("en", "act_save")));
    expect(text()).toContain(say("en", "pj_conflict_reload"));
    expect(button(say("en", "pj_conflict_overwrite"))).toBeUndefined();
  });
});

describe("the list of projects", () => {
  it("asks page by page until it has every one", async () => {
    const offsets: string[] = [];
    const p = await show(
      <ProjectsPage route="" />,
      routes({
        "GET /apps/studio/projects": (c) => {
          const offset = Number(c.query.get("offset") ?? 0);
          offsets.push(String(offset));
          return { total: 2, offset, limit: 200, items: offset === 0 ? [item("p-1", "Board A")] : [item("p-2", "Laser jig")] };
        },
      }),
    );
    expect(offsets).toContain("1");
    expect(row("Laser jig")).toBeTruthy();
    expect(p.sent()).toEqual([]);
    expect(typeof StoreClient.prototype).toBe("object");
  });

  it("drops the answer about a project that is not the chosen one any more", async () => {
    let late: (r: Response) => void = () => undefined;
    await show(<ProjectsPage route="" />, routes({ "GET /apps/studio/projects/p-1": () => new Promise<Response>((r) => (late = r)) }));
    await click(row("Board A"));
    await click(row("Laser jig"));
    expect(text()).toContain("jig.txt");
    await act(async () => late(json(detail("p-1", "Board A", "board.txt"))));
    await settle();
    expect(text()).toContain("jig.txt");
    expect(text()).not.toContain("board.txt");
  });
});

describe("the reports of the design checks", () => {
  const check = (code: string, severity: string) => ({
    schema: "phoenix-check/1",
    passes: false,
    confirmed: [{ rank: 5, rule: "copper_clearance", code, severity, location: "track x", at_nm: [1, 2], measured_nm: 1, limit_nm: 2, detail: "" }],
    inconclusive: [],
  });
  const factory = (more: Record<string, Handler> = {}): Record<string, Handler> => ({
    "GET /apps/pcb/projects": () => ({ total: 2, offset: 0, limit: 200, items: [{ id: "a", app: "pcb", name: "First", owner: "ana", etag: "e" }, { id: "b", app: "pcb", name: "Second", owner: "ana", etag: "e" }] }),
    "GET /apps/pcb/projects/a/files": () => ({ files: [{ name: "reports/check.json", version: 1, sha256: "c".repeat(64), size: 400 }] }),
    "GET /apps/pcb/projects/a/files/content": () => new Response(JSON.stringify(check("CODE-OF-A", "error"))),
    "GET /apps/pcb/projects/b/files": () => ({ files: [{ name: "reports/check.json", version: 1, sha256: "c".repeat(64), size: 400 }] }),
    "GET /apps/pcb/projects/b/files/content": () => new Response(JSON.stringify(check("CODE-OF-B", "critical"))),
    ...more,
  });
  const chooser = () => [...box!.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.textContent === "Second"))!;
  const choose = async (value: string) => {
    await act(async () => {
      const s = chooser();
      s.value = value;
      s.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle(12);
  };

  it("shows a severity it does not know as a warning, not as a note", async () => {
    await show(<FactoryPage />, factory(), {}, "viewer");
    await choose("b");
    expect(text()).toContain("CODE-OF-B");
    expect(text()).toContain(`▲ ${say("en", "fx_sev_warning")}`);
  });

  it("drops the reports of a project that is not the chosen one any more", async () => {
    let late: (r: Response) => void = () => undefined;
    await show(<FactoryPage />, factory({ "GET /apps/pcb/projects/a/files": () => new Promise<Response>((r) => (late = r)) }), {}, "viewer");
    await choose("a");
    await choose("b");
    await act(async () => late(json({ files: [{ name: "reports/check.json", version: 1, sha256: "c".repeat(64), size: 400 }] })));
    await settle(12);
    expect(text()).toContain("CODE-OF-B");
    expect(text()).not.toContain("CODE-OF-A");
  });
});
