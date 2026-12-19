// =============================================================================
// EH3D-STUDIO - src/services/machinesettings.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The settings of the machines of the contract: the copy Studio keeps carries them, each with its words in the eight languages and which way is stricter. */
import { describe, expect, it } from "vitest";
import { EMBEDDED_CONTRACT } from "./embeddedcontract";
import { findMachineSettings, machineDefault, machinePlugins, machineRange } from "./machinesettings";

const plugins = machinePlugins(EMBEDDED_CONTRACT.machine_settings);
const setting = (plugin: string, key: string) => plugins.find((p) => p.plugin === plugin)!.settings.find((s) => s.key === key)!;

describe("the settings of the machines", () => {
  it("are in the copy of the contract, each with its words in the eight languages", () => {
    expect(plugins.map((p) => p.plugin)).toContain("laser");
    for (const p of plugins) {
      for (const s of p.settings) {
        for (const text of [p.title, s.label, s.help]) {
          for (const lang of ["en", "es", "de", "fr", "it", "ja", "zh", "pt"] as const) expect(text[lang], `${p.plugin}.${s.key}`).toBeTruthy();
        }
      }
    }
  });

  it("say the range, the default and which way is stricter", () => {
    const power = setting("laser", "power_limit_pct");
    expect(power.stricter).toBe("lower");
    expect(machineRange(power)).toBe("1 – 100 %");
    expect(machineDefault(power)).toBe("40 %");
    expect(setting("laser", "require_enclosure_closed").stricter).toBe(true);
    expect(machineRange(setting("laser", "over_limit"))).toBe("reject | clamp");
    expect(setting("printer3d", "connection").secret).toBe(true);
  });

  it("list the fields of the Bungard machines and the strict word of a list", () => {
    expect(setting("bungard", "spindle_guard").stricter).toBe("reject");
    expect(setting("bungard", "allow_dollar").stricter).toBe(false);
    expect(setting("bungard", "connection").secret).toBe(true);
    expect(setting("laser", "over_limit").stricter).toBe("reject");
  });

  it("are searched by every word, and an older server has none", () => {
    expect(findMachineSettings(plugins, "power_limit", "en").flatMap((p) => p.settings.map((s) => s.key))).toEqual(["power_limit_pct"]);
    expect(findMachineSettings(plugins, "no-such-setting-anywhere", "en")).toEqual([]);
    expect(machinePlugins(undefined)).toEqual([]);
    expect(machinePlugins({ schema: "eh3d.machines.settings/2", plugins: [] })).toEqual([]);
  });
});
