// =============================================================================
// EH3D-STUDIO - src/services/machinesettings.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The settings of the machines of each plugin, from the section `machine_settings` of the settings contract of the server (`eh3d.machines.settings/1`). Studio only shows them: an
 * administrator sets them on the machine, and nothing here writes or loosens one. GPL-3.0-or-later. */
import type { Lang } from "../i18n";
import { contractText, shownValue } from "./settingscontract";
import type { Localized } from "./settingscontract";

export const MACHINE_SCHEMA = "eh3d.machines.settings/1";

export interface MachineSetting {
  key: string;
  type: string;
  default: unknown;
  unit: string | null;
  /** `lower` or `higher` for a number, true or false for a switch, the strict word of a list (`reject`): which way is stricter; null when neither is. */
  stricter: "lower" | "higher" | (string & {}) | boolean | null;
  secret: boolean;
  min?: number;
  max?: number;
  values?: string[];
  label: Localized;
  help: Localized;
}

export interface MachinePlugin {
  plugin: string;
  title: Localized;
  settings: MachineSetting[];
}

export interface MachineSettingsSection {
  schema: string;
  plugins: MachinePlugin[];
}

/** The plugins of the section, or none when it is missing (an older server) or of another schema. A setting that is not well formed is left out. */
export function machinePlugins(section: unknown): MachinePlugin[] {
  const s = section as Partial<MachineSettingsSection> | null | undefined;
  if (!s || s.schema !== MACHINE_SCHEMA || !Array.isArray(s.plugins)) return [];
  return s.plugins
    .filter((p) => p && typeof p.plugin === "string" && Array.isArray(p.settings))
    .map((p) => ({ ...p, settings: p.settings.filter((e) => e && typeof e.key === "string" && typeof e.type === "string") }))
    .filter((p) => p.settings.length > 0);
}

/** What a setting may hold, as text: the two ends of a number, or the words of a list; empty when the contract says neither. */
export function machineRange(s: MachineSetting): string {
  const unit = s.unit ? ` ${s.unit}` : "";
  if (typeof s.min === "number" && typeof s.max === "number") return `${s.min} – ${s.max}${unit}`;
  return s.values?.join(" | ") ?? "";
}

/** The default as text; a switch is left to the caller, which says it in the language of the person. */
export function machineDefault(s: MachineSetting): string {
  if (s.default === null || s.default === undefined || s.default === "") return "";
  const text = shownValue(s.default);
  return s.unit && typeof s.default === "number" ? `${text} ${s.unit}` : text;
}

const folded = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** The plugins with only the settings that hold every word of the search, in the key, the label, the help or the name of the plugin. */
export function findMachineSettings(plugins: readonly MachinePlugin[], query: string, lang: Lang): MachinePlugin[] {
  const words = folded(query).split(/\s+/).filter((w) => w !== "");
  return plugins
    .map((p) => ({
      ...p,
      settings: p.settings.filter((s) => {
        const text = folded(`${p.plugin} ${contractText(p.title, lang)} ${s.key} ${contractText(s.label, lang)} ${contractText(s.help, lang)}`);
        return words.every((w) => text.includes(w));
      }),
    }))
    .filter((p) => p.settings.length > 0);
}
