// =============================================================================
// EH3D-STUDIO - src/components/MachineSettings.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The settings a machine of each plugin may have, to read: label, help, range, default and which way is stricter, in the language of the person. There is no control here: an
 * administrator sets them on the machine, and Studio does not loosen a limit. GPL-3.0-or-later. */
import { useApp } from "../context";
import { contractText } from "../services/settingscontract";
import { findMachineSettings, machineDefault, machinePlugins, machineRange } from "../services/machinesettings";
import type { MachineSetting } from "../services/machinesettings";

export function MachineSettings({ section, query = "" }: { section: unknown; query?: string }) {
  const { t, lang } = useApp();
  const plugins = findMachineSettings(machinePlugins(section), query, lang);
  if (plugins.length === 0) return null;
  const stricter = (s: MachineSetting) =>
    s.stricter === null || s.stricter === undefined
      ? ""
      : t("mset_stricter", { way: stricterWay(s.stricter) });
  const stricterWay = (way: string | boolean) => {
    if (typeof way === "boolean") return t(way ? "srv_on" : "srv_off");
    if (way === "lower") return t("mset_lower");
    return way === "higher" ? t("mset_higher") : way;
  };
  const byDefault = (s: MachineSetting) => (typeof s.default === "boolean" ? t(s.default ? "srv_on" : "srv_off") : machineDefault(s));
  return (
    <section data-machine-settings>
      <h4>{t("mset_title")}</h4>
      <p className="hint">{t("mset_help")}</p>
      {plugins.map((p) => (
        <details key={p.plugin} data-machine-plugin={p.plugin} open={query.trim() !== ""}>
          <summary>
            {contractText(p.title, lang) || p.plugin} ({p.settings.length})
          </summary>
          <dl>
            {p.settings.map((s) => (
              <div key={s.key} data-machine-setting={s.key}>
                <dt>
                  <strong>{contractText(s.label, lang) || s.key}</strong> <code>{s.key}</code>
                </dt>
                <dd>
                  {contractText(s.help, lang)}
                  <div className="hint">
                    {[machineRange(s), byDefault(s) && `${t("srv_default")}: ${byDefault(s)}`, stricter(s)].filter(Boolean).join(" · ")}
                  </div>
                </dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
    </section>
  );
}
