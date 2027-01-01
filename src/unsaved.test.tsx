// =============================================================================
// EH3D-STUDIO - src/unsaved.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* Leaving a page with edits that are not saved asks first. */
import { afterEach, describe, expect, it } from "vitest";
import { button, click, settle, show, text, unmount } from "./services/pagekit";
import { holdUnsaved, useGuardedRoute } from "./unsaved";

afterEach(async () => {
  await unmount();
  window.location.hash = "";
});

function Shell() {
  const { route, guard, open, waiting, drop, stay } = useGuardedRoute();
  return (
    <div>
      <p>page:{route.page}</p>
      <button onClick={() => guard(() => open("#/security"))}>leave</button>
      {waiting && <button onClick={drop}>drop</button>}
      {waiting && <button onClick={stay}>stay</button>}
    </div>
  );
}

describe("edits that are not saved", () => {
  it("keep the page until the person says to drop them", async () => {
    window.location.hash = "#/projects";
    await show(<Shell />);
    const release = holdUnsaved();
    await click(button("leave"));
    expect(text()).toContain("page:projects");
    await click(button("stay"));
    expect(button("drop")).toBeUndefined();
    await click(button("leave"));
    await click(button("drop"));
    expect(text()).toContain("page:security");
    release();
  });

  it("keep the page when the address is changed by hand", async () => {
    window.location.hash = "#/projects";
    await show(<Shell />);
    const release = holdUnsaved();
    window.location.hash = "#/security";
    await settle(12);
    expect(text()).toContain("page:projects");
    expect(window.location.hash).toBe("#/projects");
    expect(button("drop")).toBeTruthy();
    release();
  });
});
