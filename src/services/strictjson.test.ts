// =============================================================================
// EH3D-STUDIO - src/services/strictjson.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MAX_DEPTH, strictJson } from "./strictjson";

const nested = (n: number) => "[".repeat(n) + "]".repeat(n);

describe("the strict reading of a record", () => {
  it("reads what every reader takes the same way", () => {
    expect(strictJson('{"a":[{"a":1},{"a":-2.5e3}],"b":{"a":"{\\"a\\":1,\\"a\\":2}"},"c":"\\ud83d\\ude00"}')).toMatchObject({ c: "\u{1F600}" });
    expect(strictJson(nested(MAX_DEPTH))).toBeDefined();
  });

  it("refuses a member named twice, half a surrogate pair, a number out of range and too deep a nesting", () => {
    for (const bad of ['{"a":1,"a":2}', '{"x":{"a":1,"\\u0061":2}}', '"\\ud800"', '{"\\udc00":1}', "1e999", '{"a":-1e400}', nested(MAX_DEPTH + 1), "{"]) {
      expect(() => strictJson(bad), bad).toThrow();
    }
  });
});
