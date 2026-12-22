// =============================================================================
// EH3D-STUDIO - src/services/folderprojects.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The card of the project files of the folder of the server, drawn in a small DOM against a server that answers from a table of routes (a simulator: nothing here has talked to a
 * real server). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FolderProjectsCard } from "../components/FolderProjects";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";
import type { Role } from "../types";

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

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

async function show(role: Role, routes: Record<string, Handler>) {
  const server = fakeServer(routes);
  const services = makeServices(server.fetcher, role);
  root = createRoot(box!);
  await act(async () => root!.render(<Providers app={makeApp(role)} services={services}><FolderProjectsCard /></Providers>));
  await settle();
  const button = (label: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
  const press = async (label: string) => {
    const b = button(label);
    expect(b, label).toBeTruthy();
    await act(async () => b!.click());
    await settle();
  };
  return { server, press };
}

const BRANCH = { id: "pcb", app: "pcb", format: "eh3d.branch/1", app_version: "0.3.0", files: 4, hash: "ab12", codes: ["signed", "encrypted", "from_the_future"] };
const LIST = {
  schema: "eh3d.project-list/1",
  truncated: false,
  projects: [
    { file: "board.eh3d", name: "Board A", id: "proj-a", branches: [BRANCH], warnings: [] },
    { file: "broken.eh3d", error: { code: "EH3D-PKG-007", message: "not a container" } },
  ],
};

describe("the project files of the folder of the server", () => {
  it("lists the files, shows a bad file as a row with its code and never writes anything", async () => {
    const p = await show("viewer", { "GET /folder-projects": () => LIST });
    expect(box!.textContent).toContain("Project files of the server folder");
    expect(box!.textContent).toContain("Board A");
    expect(box!.textContent).toContain("board.eh3d");
    expect(box!.textContent).toContain("broken.eh3d");
    expect(box!.textContent).toContain("Cannot be read (EH3D-PKG-007)");
    expect(p.server.calls.every((c) => c.method === "GET")).toBe(true);
  });

  it("opens the branches with the notes in words and a code it does not know as it is", async () => {
    const p = await show("viewer", { "GET /folder-projects": () => LIST });
    expect(box!.textContent).not.toContain("Encrypted (not opened)");
    await p.press("Branches");
    expect(box!.textContent).toContain("Signed");
    expect(box!.textContent).toContain("Encrypted (not opened)");
    expect(box!.textContent).toContain("from_the_future");
    expect(box!.textContent).toContain("pcb 0.3.0");
  });

  it("reads the branches of one project again by its identifier", async () => {
    const again = { schema: "eh3d.project-list/1", id: "proj-a", name: "Board A", warnings: [], branches: [{ ...BRANCH, id: "cad", app: "cad", codes: ["sealed"] }] };
    const p = await show("viewer", { "GET /folder-projects": () => LIST, "GET /folder-projects/proj-a/branches": () => again });
    await p.press("Branches");
    await p.press("Read again");
    expect(p.server.calls.some((c) => c.path === "/folder-projects/proj-a/branches")).toBe(true);
    expect(box!.textContent).toContain("Sealed");
  });

  it("tells that the server has no folder, as a plain fact, with the sentence of the refusal", async () => {
    await show("viewer", { "GET /folder-projects": () => refusal(409, "project_folder_off") });
    expect(box!.textContent).toContain("The server lists no project files: its folder is not set");
  });

  it("says that the folder cannot be read with the sentence of the refusal", async () => {
    await show("viewer", { "GET /folder-projects": () => refusal(500, "project_folder_unreadable") });
    expect(box!.textContent).toContain("The server cannot read its folder of project files");
  });

  it("says how many are listed when the server cut the list", async () => {
    await show("viewer", { "GET /folder-projects": () => ({ ...LIST, truncated: true }) });
    expect(box!.textContent).toContain("only the first 500 by name");
  });

  it("says that an empty folder is empty", async () => {
    await show("viewer", { "GET /folder-projects": () => ({ schema: "eh3d.project-list/1", truncated: false, projects: [] }) });
    expect(box!.textContent).toContain("The folder has no project files.");
  });
});
