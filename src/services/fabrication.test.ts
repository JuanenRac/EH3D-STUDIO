// =============================================================================
// EH3D-STUDIO - src/services/fabrication.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The rules of the editor of the branches `code` and `firmware`, and what the client sends. The files and the answers are made up here: no factory and no chip. */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FabricationClient,
  base64,
  dependenciesText,
  emptyRecord,
  filesAfter,
  hexText,
  inventoryComponents,
  irreversibleSteps,
  isCopyleftWarning,
  isIrreversible,
  parseDependencies,
  parseNumber,
  parseTools,
  recordProblems,
  sha256Of,
  toolsText,
  withOptional,
} from "./fabrication";
import type { FabRecord, Target } from "./fabrication";
import { ServiceHttp } from "./http";
import { fakeServer } from "./testkit";

const IMAGE = new TextEncoder().encode("image bytes");

function firmware(change: Partial<Target> = {}): FabRecord {
  return {
    schema: 1,
    targets: [
      {
        id: "mcu",
        component: { chip: "ESP32-S3", reference: "U1" },
        interface: "uart",
        images: [{ id: "app", file: "images/app.bin", kind: "bin", address: 0x10000, version: "1.0", size: IMAGE.length, sha256: sha256Of(IMAGE) }],
        steps: [{ kind: "write", image: "app" }],
        ...change,
      },
    ],
  };
}

const held = () => filesAfter([], { "images/app.bin": IMAGE }, new Set());
const problems = (record: FabRecord, files = held()) => recordProblems("firmware", record, files).map((p) => p.key);

describe("the record of firmware", () => {
  it("is taken when its images are the files of the branch", () => {
    expect(problems(firmware())).toEqual([]);
  });

  it("says what the server would refuse", () => {
    const [target] = firmware().targets!;
    const image = target.images[0];
    expect(problems(firmware(), new Map())).toEqual(["fab_image_file"]);
    expect(problems(firmware({ images: [{ ...image, address: undefined }] }))).toEqual(["fab_bin_address"]);
    expect(problems(firmware({ images: [{ ...image, sha256: "0".repeat(64) }] }))).toEqual(["fab_image_file"]);
    expect(problems(firmware({ component: { chip: "" }, interface: "" }))).toEqual(["fab_needed", "fab_needed"]);
    expect(problems(firmware({ steps: [{ kind: "verify", image: "other" }] }))).toEqual(["fab_step_image"]);
    expect(problems(firmware({ steps: [{ kind: "fuse", name: "SECURE_BOOT" }] }))).toEqual(["fab_step_fuse"]);
    expect(problems(firmware({ steps: [{ kind: "provision", name: "key", value: "1" }] }))).toEqual(["fab_step_provision"]);
    expect(problems(firmware({ id: "no spaces" }))).toEqual(["fab_bad_id"]);
    expect(problems({ schema: 1, targets: [target, target] })).toEqual(["fab_twice"]);
  });

  it("marks as irreversible a fuse step that does not say otherwise, and any step that says it is", () => {
    expect(isIrreversible({ kind: "fuse" })).toBe(true);
    expect(isIrreversible({ kind: "fuse", irreversible: false })).toBe(false);
    expect(isIrreversible({ kind: "erase", irreversible: true })).toBe(true);
    expect(isIrreversible({ kind: "write" })).toBe(false);
    expect(irreversibleSteps(firmware({ steps: [{ kind: "write", image: "app" }, { kind: "fuse", name: "JTAG_OFF", value: "1" }] }))).toEqual(["mcu: fuse JTAG_OFF 1"]);
  });
});

describe("the record of code", () => {
  it("asks for the identifier, the name and whole lines of tools", () => {
    expect(recordProblems("code", emptyRecord("code"), new Map())).toEqual([]);
    const record: FabRecord = { schema: 1, projects: [{ id: "", name: "", build: { toolchain: [{ name: "gcc", version: "" }], command: "" } }] };
    expect(recordProblems("code", record, new Map()).map((p) => p.key)).toEqual(["fab_bad_id", "fab_needed", "fab_tool_line"]);
  });

  it("reads and writes the lines of tools and dependencies, keeping what it does not know", () => {
    const before = [{ name: "esp-idf", version: "5.3", extra: 1 }];
    expect(parseTools("esp-idf 5.4\n\n  cmake 3.30  ", before)).toEqual([
      { name: "esp-idf", version: "5.4", extra: 1 },
      { name: "cmake", version: "3.30" },
    ]);
    expect(toolsText(before)).toBe("esp-idf 5.3");
    const sha = "a".repeat(64);
    const list = parseDependencies(`lib 1.0 ${sha} https://example.invalid/lib`);
    expect(list).toEqual([{ name: "lib", version: "1.0", sha256: sha, url: "https://example.invalid/lib" }]);
    expect(dependenciesText(list)).toBe(`lib 1.0 ${sha} https://example.invalid/lib`);
  });

  it("leaves out an optional member that is empty", () => {
    expect(withOptional({ a: 1, b: "x" }, "b", "")).toEqual({ a: 1 });
    expect(withOptional({ a: 1 }, "a", 0)).toEqual({ a: 0 });
  });

  it("reads addresses in decimal and hexadecimal and nothing else", () => {
    expect(parseNumber("0x10000")).toBe(65536);
    expect(parseNumber(" 4096 ")).toBe(4096);
    for (const bad of ["", "-1", "1.5", "0x", "ten", "99999999999999999999"]) expect(parseNumber(bad), bad).toBeNull();
    expect(hexText(65536)).toBe("0x10000");
  });
});

describe("the inventory", () => {
  it("lists the components with their licence and knows a copyleft warning", () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ components: [{ name: "a", version: "1", licenses: [{ license: { id: "GPL-3.0" } }] }, { name: "b", version: "2" }] }));
    expect(inventoryComponents(bytes)).toEqual([
      { name: "a", version: "1", licence: "GPL-3.0" },
      { name: "b", version: "2", licence: "" },
    ]);
    expect(inventoryComponents(new TextEncoder().encode("{}"))).toBeNull();
    expect(inventoryComponents(new TextEncoder().encode("not JSON"))).toBeNull();
    expect(isCopyleftWarning("copyleft licence: a 1 (GPL-3.0); it may require the sources to be offered")).toBe(true);
    expect(isCopyleftWarning("unknown licence: b 2 (not stated)")).toBe(false);
  });
});

describe("the client of fabrication", () => {
  it("writes a branch from the version read, with its files in base64", async () => {
    const server = fakeServer({ "PUT /apps/pcb/projects/p-1/fabrication/branches/firmware": () => ({}) });
    const http = new ServiceHttp(() => "t", server.fetcher, { retries: 0 }, async () => undefined);
    await new FabricationClient(http, "pcb", "p-1").write("firmware", "product.eh3d", "abc", { record: firmware(), files: { "images/app.bin": IMAGE }, remove: ["images/old.bin"] });
    const [call] = server.calls;
    expect(call.query.get("file")).toBe("product.eh3d");
    expect(call.headers["if-match"]).toBe('"abc"');
    expect(call.body).toEqual({ record: firmware(), files: { "images/app.bin": base64(IMAGE) }, remove: ["images/old.bin"] });
    expect(atob(base64(IMAGE))).toBe("image bytes");
    expect(base64(new Uint8Array(100000)).length).toBe(133336);
  });

  it("calls routes that the server has (when the repository of the server is next to this one)", () => {
    const file = new URL("../../../EH3D-SERVER/docs/openapi.json", import.meta.url);
    if (!existsSync(file)) return;
    const paths = (JSON.parse(readFileSync(file, "utf8")) as { paths: Record<string, Record<string, unknown>> }).paths;
    const base = "/apps/{app}/projects/{id}/fabrication";
    expect(paths[base]).toHaveProperty("get");
    expect(paths[base]).toHaveProperty("post");
    expect(paths[`${base}/branches/{branch}`]).toHaveProperty("get");
    expect(paths[`${base}/branches/{branch}`]).toHaveProperty("put");
    expect(paths["/auth/stations/{id}"]).toHaveProperty("put");
  });
});
