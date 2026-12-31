// =============================================================================
// EH3D-STUDIO - src/heatersoff.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The notice of heaters switched off by the server, and the button that switches a heater off, against doubles of the server. */
import { afterEach, describe, expect, it } from "vitest";
import { PrinterMachinesCard } from "./components/PrinterMachines";
import { WorkPage } from "./pages/WorkPage";
import { button, click, show, tab, text, unmount } from "./services/pagekit";

afterEach(unmount);

const notice = (id: number, sent: boolean) => ({ id, kind: "printer.heaters_off", title: "Heaters switched off", at: 1, read: false, data: { machine: "p1", heaters: ["hotend", "bed"], minutes: 30, sent } });

describe("the notice of heaters switched off", () => {
  it("says it in the language of the person, and says apart that the printer did not take the order", async () => {
    await show(<WorkPage route="notices" />, {
      "GET /work/machines": () => ({ machines: [] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 200, items: [] }),
      "GET /notifications": () => ({ notifications: [notice(1, true), notice(2, false)] }),
    });
    await click(tab("Notifications"));
    expect(text()).toContain("switched off after 30 minutes: Nozzle, Bed");
    expect(text()).toContain("could NOT be switched off");
    expect(text()).not.toContain("Heaters switched off ");
  });
});

describe("the button that switches a heater off", () => {
  it("is ready when the target of the heater is not known", async () => {
    const p = await show(<PrinterMachinesCard machines={[{ id: "p1", name: "P", plugin: "printer3d", state: "idle", detail: { latched: true } }]} />, {
      "GET /work/machines/p1/temperatures": () => ({ heaters: [{ name: "hotend", current_c: 210, power_pct: 0, limit_c: 300 }], history: [] }),
      "GET /work/machines/p1/layer": () => ({}),
      "PUT /work/machines/p1/temperatures": () => ({}),
    });
    await click(button("Show the heaters"));
    expect(button("Switch the heater off")!.disabled).toBe(false);
    await click(button("Switch the heater off"));
    expect(p.sent()).toEqual(["PUT /work/machines/p1/temperatures"]);
  });
});
