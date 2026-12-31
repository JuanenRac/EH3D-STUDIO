// =============================================================================
// EH3D-STUDIO - src/failedreads.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* A read that fails is said, and what stays on the page from before is marked as old, against doubles of the server. */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { SystemCards } from "./components/SystemCards";
import { TwoStepCard } from "./components/TwoStepCard";
import { text as say } from "./i18n";
import { AccessPage } from "./pages/Configure";
import { FleetPage } from "./pages/Monitor";
import { WorkPage } from "./pages/WorkPage";
import { box, button, click, show, tab, text, unmount } from "./services/pagekit";
import { refusal, until } from "./services/testkit";

afterEach(unmount);

const broken = () => Promise.reject(new ApiError(500, "internal", "boom"));
const absent = () => Promise.reject(new ApiError(404, "unknown_route", "no"));
const stale = () => box!.querySelector("[data-stale]");

describe("a card that could not be read", () => {
  it("says so and offers to ask again", async () => {
    await show(<SystemCards />, {}, { systemHealth: broken, restoreState: broken, totpStatus: absent }, "admin");
    expect(box!.querySelectorAll('[role="alert"]').length).toBe(2);
    expect(button(say("en", "act_retry"))).toBeTruthy();
    await show(<TwoStepCard />, {}, { totpStatus: broken });
    expect(box!.querySelector('[role="alert"]')).toBeTruthy();
  });

  it("is not shown at all when the server does not have it", async () => {
    await show(<SystemCards />, {}, { systemHealth: absent, restoreState: absent, totpStatus: absent }, "admin");
    expect(text()).toBe("");
  });

  it("of the tokens says the failure instead of nothing", async () => {
    await show(<AccessPage />, {}, { users: async () => [], tokens: broken, totpStatus: absent }, "admin");
    expect(button(say("en", "act_retry"))).toBeTruthy();
  });

  it("of the notifications does not say that there are none", async () => {
    await show(<WorkPage route="notices" />, {
      "GET /work/machines": () => ({ machines: [] }),
      "GET /plugins": () => ({ plugins: [] }),
      "GET /work/jobs": () => ({ total: 0, offset: 0, limit: 200, items: [] }),
      "GET /notifications": () => refusal(500, "internal"),
    });
    await click(tab(say("en", "wk_tab_notices")));
    expect(text()).not.toContain(say("en", "wk_no_notes"));
    expect(button(say("en", "act_retry"))).toBeTruthy();
  });
});

describe("what is left from an earlier read", () => {
  it("is marked as old on the page of the machines", async () => {
    let reads = 0;
    const fleet = async () => {
      reads += 1;
      if (reads > 1) throw new ApiError(500, "internal", "boom");
      return { stations: [], machines: [{ id: "m1", name: "Drill", station: "", state: "idle", job: null, connection: "demo" }], summary: { machines: 1, idle: 1, busy: 0, waiting: 0, stations: 0 } };
    };
    await show(<FleetPage />, {}, { fleet }, "operator", { refreshS: 0.05 });
    await until(() => expect(stale()).toBeTruthy(), 5000);
    expect(text()).toContain("Drill");
  });
});
