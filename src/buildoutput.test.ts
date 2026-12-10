// =============================================================================
// EH3D-STUDIO - src/buildoutput.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// read as text: the configuration of the build tool is not part of the code of the pages that the type check reads
const config = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

describe("the folder the pages are built into", () => {
  it("is not dist, which holds the releases and would be emptied by the build", () => {
    expect(config).toContain('build: { outDir: "build/web", emptyOutDir: true },');
    expect(config.match(/outDir\s*:/g)).toHaveLength(1);
  });
});
