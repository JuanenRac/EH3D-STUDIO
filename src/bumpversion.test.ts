// =============================================================================
// EH3D-STUDIO - src/bumpversion.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The version utility of the repository, run on a copy of its manifest: it must bump this repository, not look for a file of another one. */
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const python = ["python3", "python", "py"].find((name) => spawnSync(name, ["-c", "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)"]).status === 0);

describe("the version utility", () => {
  it.skipIf(!python)("bumps the version of the manifest and of package.json", () => {
    const dir = mkdtempSync(join(tmpdir(), "eh3d-bump-"));
    try {
      copyFileSync("bump_manifest_version.py", join(dir, "bump_manifest_version.py"));
      copyFileSync("eh3d.project.json", join(dir, "eh3d.project.json"));
      writeFileSync(join(dir, "package.json"), '{\n  "version": "0.7.9"\n}\n');
      writeFileSync(join(dir, "CHANGELOG.md"), "# Changelog\n");
      const manifest = JSON.parse(readFileSync(join(dir, "eh3d.project.json"), "utf-8"));
      writeFileSync(join(dir, "eh3d.project.json"), JSON.stringify({ ...manifest, version: "0.7.9" }));
      // twice: the fourth component appears with 0.8.0 and must be read back
      for (const expected of ["0.8.0.0", "0.8.0.1"]) {
        const run = spawnSync(python!, ["-I", join(dir, "bump_manifest_version.py")], { encoding: "utf-8" });
        expect(run.stdout).toContain(`-> v${expected}`);
        expect(JSON.parse(readFileSync(join(dir, "package.json"), "utf-8")).version).toBe(expected);
        expect(JSON.parse(readFileSync(join(dir, "eh3d.project.json"), "utf-8")).version).toBe(expected);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
