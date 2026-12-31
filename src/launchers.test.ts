// =============================================================================
// EH3D-STUDIO - src/launchers.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

describe("the build and test launchers", () => {
  it.each(["build.bat", "test.bat"])("%s ends with the code of the step that failed", (name) => {
    const script = read(name);
    // the code of the last step is kept and given back, and a failed install stops the script
    expect(script).toContain('set "RESULT=%ERRORLEVEL%"');
    expect(script).toMatch(/exit \/b %RESULT%/);
    expect(script).toMatch(/call npm ci\nif errorlevel 1 goto :end\n/);
    // inside a block of parentheses a bare `exit /b` makes `cmd /c` end with 0: the panel is left by a label instead
    expect(script).toContain("if not errorlevel 9009 goto :panel_done");
    expect(script).toMatch(/\n:panel_done\nexit \/b %ERRORLEVEL%\n/);
  });
});
