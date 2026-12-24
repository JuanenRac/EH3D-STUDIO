// =============================================================================
// EH3D-STUDIO - src/services/eh3dintegrity.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { crc32 as nodeCrc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { Eh3dError, openProject } from "./eh3d";
import { Sha256, crc32 } from "./sha256";

/** Test files of the `.eh3d` specification (EH3D-SPEC, `vectors/`), copied byte for byte. */
const vector = (name: string) => new Blob([new Uint8Array(readFileSync(new URL(`../fixtures/eh3d/${name}.eh3d`, import.meta.url)))]);

describe("the integrity of an .eh3d file", () => {
  it.each(["minimal", "attachments", "unknown-branch-and-extension", "newer-minor"])("opens %s", async (name) => {
    await expect(openProject(vector(`valid-${name}`))).resolves.toHaveProperty("entries");
  });

  it.each([
    ["no-integrity", "integrity"],
    ["wrong-digest", "integrity"],
    ["unlisted-entry", "integrity"],
    ["crc-mismatch", "damaged"],
    ["size-mismatch", "damaged"],
    ["truncated", "damaged"],
    ["data-after-end", "damaged"],
    ["duplicate-name", "damaged"],
    ["too-large", "too_large"],
    ["newer-major", "unsupported"],
    ["newer-schema", "unsupported"],
    ["newer-container", "unsupported"],
  ] as const)("refuses %s", async (name, problem) => {
    await expect(openProject(vector(`invalid-${name}`))).rejects.toEqual(new Eh3dError(problem));
  });

  it("hashes like the platform, in any cut of pieces", () => {
    const data = new Uint8Array(1000).map((_, i) => (i * 31 + 7) & 0xff);
    for (const length of [0, 1, 55, 56, 63, 64, 65, 127, 128, 1000]) {
      for (const cut of [1, 13, 64, 1000]) {
        const hash = new Sha256();
        let crc = 0;
        for (let at = 0; at < length; at += cut) {
          const piece = data.subarray(at, Math.min(at + cut, length));
          hash.update(piece);
          crc = crc32(piece, crc);
        }
        expect(hash.hex()).toBe(createHash("sha256").update(data.subarray(0, length)).digest("hex"));
        expect(crc).toBe(nodeCrc32(data.subarray(0, length)));
      }
    }
  });
});
