// =============================================================================
// EH3D-STUDIO - src/unusedtexts.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* No text is left without a user: every key of texts.ts is named somewhere in the code, whole or by the fixed start of a template (`err_${code}`). */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROWS } from "./texts";

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !e.name.includes(".test.") && e.name !== "texts.ts" ? [readFileSync(path, "utf8")] : [];
  });
}

export function unusedKeys(keys: readonly string[], code: string): string[] {
  const words = new Set(code.match(/\b[A-Za-z][A-Za-z0-9_]*\b/g) ?? []);
  const starts = [...code.matchAll(/`([A-Za-z][A-Za-z0-9_]*_)\$\{/g)].map((m) => m[1]);
  return keys.filter((k) => !words.has(k) && !starts.some((s) => k.startsWith(s)));
}

describe("the texts of the interface", () => {
  it("finds a key that nothing names, and not one named whole or by a template", () => {
    expect(unusedKeys(["a_one", "a_two", "err_x", "lost_one"], 't("a_one"); const k = a_two; t(`err_${code}`)')).toEqual(["lost_one"]);
  });

  it("are all used by the code", () => {
    expect(unusedKeys(Object.keys(ROWS), sources(join(process.cwd(), "src")).join("\n"))).toEqual([]);
  });
});
