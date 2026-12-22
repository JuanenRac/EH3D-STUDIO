// =============================================================================
// EH3D-STUDIO - src/services/folderprojects.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
import { describe, expect, it } from "vitest";
import { ApiError } from "../api";
import { LANGS, text } from "../i18n";
import { BRANCH_CODES, branchCodeKey, folderIsOff, parseFolderBranches, parseFolderList } from "./folderprojects";

const SCHEMA = "eh3d.project-list/1";

describe("the project files of the folder of the server, parsed", () => {
  it("reads a list with a good file and a bad one, and keeps no path", () => {
    const l = parseFolderList({
      schema: SCHEMA,
      truncated: true,
      projects: [
        { file: "a.eh3d", name: "A", id: "id-a", branches: [{ id: "pcb", app: "pcb", format: "f", app_version: "1", files: 3, hash: "h", codes: ["signed", 5, ""] }], warnings: ["unknown"] },
        { file: "b.eh3d", error: { code: "EH3D-PKG-009", message: "bad" } },
        { name: "no file name" },
      ],
    });
    expect(l.truncated).toBe(true);
    expect(l.projects.map((p) => p.file)).toEqual(["a.eh3d", "b.eh3d"]);
    expect(l.projects[0].branches[0]).toMatchObject({ id: "pcb", appVersion: "1", files: 3, codes: ["signed"] });
    expect(l.projects[0].warnings).toEqual(["unknown"]);
    expect(l.projects[1].error).toEqual({ code: "EH3D-PKG-009", message: "bad" });
    expect(l.projects[1].branches).toEqual([]);
  });

  it("gives the plain code EH3D-PKG-000 to an error without one", () => {
    expect(parseFolderList({ schema: SCHEMA, truncated: false, projects: [{ file: "x.eh3d", error: {} }] }).projects[0].error?.code).toBe("EH3D-PKG-000");
  });

  it("refuses a schema it does not know and an answer of another shape", () => {
    expect(() => parseFolderList({ schema: "eh3d.project-list/2", truncated: false, projects: [] })).toThrow();
    expect(() => parseFolderList({ schema: SCHEMA, projects: "no" })).toThrow();
    expect(() => parseFolderList(null)).toThrow();
    expect(() => parseFolderBranches({ schema: "other/1", id: "x", branches: [] })).toThrow();
    expect(() => parseFolderBranches({ schema: SCHEMA, id: "x" })).toThrow();
  });

  it("reads the branches of one project", () => {
    const b = parseFolderBranches({ schema: SCHEMA, id: "x", name: "N", warnings: [], branches: [{ id: "cad", app: "-", format: "f", app_version: "", files: null, hash: "", codes: [] }, { app: "no id" }] });
    expect(b.id).toBe("x");
    expect(b.branches).toHaveLength(1);
    expect(b.branches[0].files).toBeNull();
  });

  it("cuts a list longer than the server allows", () => {
    const projects = Array.from({ length: 700 }, (_, i) => ({ file: `f${i}.eh3d` }));
    expect(parseFolderList({ schema: SCHEMA, truncated: false, projects }).projects).toHaveLength(500);
  });

  it("has a text in the eight languages for each code of a branch and none for a code it does not know", () => {
    for (const code of BRANCH_CODES) {
      const key = branchCodeKey(code);
      expect(key, code).not.toBeNull();
      for (const lang of LANGS) expect(text(lang, key!).trim().length, `${code}/${lang}`).toBeGreaterThan(0);
    }
    expect(branchCodeKey("from_the_future")).toBeNull();
  });

  it("knows the refusal of a server without a folder", () => {
    expect(folderIsOff(new ApiError(409, "project_folder_off", ""))).toBe(true);
    expect(folderIsOff(new ApiError(500, "project_folder_unreadable", ""))).toBe(false);
    expect(folderIsOff(new Error("x"))).toBe(false);
  });
});
