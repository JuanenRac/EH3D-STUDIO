// =============================================================================
// EH3D-STUDIO - src/services/records.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The records, the revisions and the files of a printer against a server that answers from a table of routes (a double: nothing real is kept or read). */
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MaterialTestsCard, PnpProcessesCard, PrinterFilesPanel, ProjectRevisions } from "../components/Records";
import { text } from "../i18n";
import type { Role } from "../types";
import { EMPTY_TEST, parsePrinterFiles, parseRevisions, testBody } from "./records";
import { Providers, fakeServer, makeApp, makeServices, until } from "./testkit";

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

async function show(server: ReturnType<typeof fakeServer>, role: Role, name: string, what: ReactNode) {
  root = createRoot(box!);
  await act(async () =>
    root!.render(
      <Providers app={makeApp(role, name)} services={makeServices(server.fetcher, role)}>
        {what}
      </Providers>,
    ),
  );
}

const button = (label: string, inside: ParentNode = box!) => [...inside.querySelectorAll("button")].find((b) => b.textContent === label);
/** The two clicks of a button that asks twice. */
async function twice(el: HTMLButtonElement) {
  await act(async () => el.click());
  await act(async () => el.click());
}

const revision = (number: number, withdrawn = false) => ({ number, artifact_id: `art-${number}`, by: "ana", at: 1_900_000_000, ...(withdrawn ? { withdrawn: { by: "ana", at: 1_900_000_100 } } : {}) });

describe("the revisions of a project", () => {
  const routes = () => ({
    "GET /projects/p1": (c: { query: URLSearchParams }) => ({ head: 2, withdrawn_count: 1, revisions: c.query.get("withdrawn") === "true" ? [revision(1), revision(2), revision(3, true)] : [revision(1), revision(2)] }),
    "POST /projects/p1/revisions/2/withdraw": () => revision(2, true),
    "POST /projects/p1/revisions/3/restore": () => revision(3),
  });

  it("leaves the withdrawn ones out until asked, and the owner withdraws and restores after asking twice", async () => {
    const server = fakeServer(routes());
    let changes = 0;
    await show(server, "operator", "ana", <ProjectRevisions project="p1" owner="ana" changed={() => changes++} />);
    await until(() => expect(box!.querySelectorAll("[data-revision]")).toHaveLength(2));
    await twice(button(text("en", "rv_withdraw"), box!.querySelector('[data-revision="2"]')!)!);
    await act(async () => box!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    await until(() => expect(box!.querySelectorAll("[data-revision]")).toHaveLength(3));
    await twice(button(text("en", "rv_restore"), box!.querySelector('[data-revision="3"]')!)!);
    await until(() => expect(changes).toBe(2));
    expect(server.calls.filter((c) => c.method === "POST").map((c) => c.path)).toEqual(["/projects/p1/revisions/2/withdraw", "/projects/p1/revisions/3/restore"]);
  });

  it("offers nothing to a person who is neither the owner nor an administrator", async () => {
    const server = fakeServer(routes());
    await show(server, "operator", "bo", <ProjectRevisions project="p1" owner="ana" changed={() => undefined} />);
    await until(() => expect(box!.querySelectorAll("[data-revision]")).toHaveLength(2));
    expect(button(text("en", "rv_withdraw"))).toBeUndefined();
  });

  it("refuses an answer of another shape", () => {
    expect(() => parseRevisions({ head: 1 })).toThrow();
  });
});

describe("the records", () => {
  it("lists the processes of boards and deletes one after asking twice", async () => {
    const server = fakeServer({
      "GET /pnp/processes": () => ({ processes: [{ id: "pr1", name: "Board A", job: "j", revision: 2, by: "ana", updated: 1_900_000_000, phases: [{ name: "one", tasks: ["place top"], state: "going" }] }] }),
      "DELETE /pnp/processes/pr1": () => ({ ok: true }),
    });
    await show(server, "operator", "ana", <PnpProcessesCard />);
    await until(() => expect(box!.textContent).toContain("Board A"));
    expect(box!.textContent).toContain(text("en", "pp_going"));
    await twice(button(text("en", "act_delete"))!);
    await until(() => expect(server.calls.some((c) => c.method === "DELETE")).toBe(true));
  });

  it("shows nothing on a server without them", async () => {
    const server = fakeServer({});
    await show(server, "operator", "ana", <PnpProcessesCard />);
    await until(() => expect(box!.textContent).toBe(""));
    expect(server.calls.map((c) => c.path)).toContain("/pnp/processes");
  });

  it("shows the material tests to a viewer without a form", async () => {
    const server = fakeServer({ "GET /laser/material-tests": () => ({ tests: [{ id: "m1", material: "birch", kind: "cut", power_pct: 70, speed_mm_min: 300, passes: 2, by: "ana" }] }) });
    await show(server, "viewer", "vi", <MaterialTestsCard />);
    await until(() => expect(box!.textContent).toContain("birch"));
    expect(box!.textContent).toContain(text("en", "mt_kind_cut"));
    expect(box!.querySelector("form")).toBeNull();
  });

  it("builds a result only from values the server takes", () => {
    const good = { ...EMPTY_TEST, material: " birch ", power: "70", speed: "300", thickness: "3,5" };
    expect(testBody(good)).toEqual({ material: "birch", kind: "power_speed", power_pct: 70, speed_mm_min: 300, passes: 1, thickness_mm: 3.5 });
    for (const bad of [{ material: "" }, { power: "101" }, { power: "0" }, { speed: "" }, { passes: "1.5" }, { kerf: "6" }, { interval: "-1" }]) expect(testBody({ ...good, ...bad }), JSON.stringify(bad)).toBeNull();
  });
});

describe("the files of a printer", () => {
  it("lists them when asked and only for an operator or more", async () => {
    const server = fakeServer({ "GET /work/machines/b1/bambu/files": () => ({ files: [{ name: "cube.3mf", bytes: 2048 }], skipped: 1, max_bytes: 1048576 }) });
    await show(server, "operator", "ana", <PrinterFilesPanel machine="b1" />);
    expect(server.calls).toHaveLength(0);
    await act(async () => button(text("en", "bf_list"))!.click());
    await until(() => expect(box!.textContent).toContain("cube.3mf"));
    expect(box!.textContent).toContain(text("en", "bf_skipped", { n: 1 }));
  });

  it("offers nothing to a viewer", async () => {
    await show(fakeServer({}), "viewer", "vi", <PrinterFilesPanel machine="b1" />);
    expect(box!.textContent).toBe("");
  });

  it("refuses an answer of another shape", () => {
    expect(() => parsePrinterFiles([])).toThrow();
  });
});
