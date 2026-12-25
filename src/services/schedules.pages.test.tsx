// =============================================================================
// EH3D-STUDIO - src/services/schedules.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The scheduled jobs against a server that answers from a table of routes (a double: no job is queued by it). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ScheduledJobsCard } from "../components/ScheduledJobs";
import { LANGS, text } from "../i18n";
import { instantOfLocal } from "./schedules";
import type { Schedule } from "./schedules";
import { Providers, fakeServer, makeApp, makeServices } from "./testkit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let box: HTMLElement | null = null;

beforeEach(() => {
  box = document.createElement("div");
  document.body.appendChild(box);
});

afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  box?.remove();
  box = null;
});

const item = (id: string, state: Schedule["state"], reason: string | null = null): Schedule => ({ id, machine: "demo-1", name: `run ${id}`, at: 1_900_000_000, state, reason });

describe("the scheduled jobs", () => {
  it("turns the local time of the field into an instant and refuses what is not a time", () => {
    expect(instantOfLocal("2031-06-15T10:30")).toBe(new Date(2031, 5, 15, 10, 30).getTime() / 1000);
    for (const bad of ["", "2031-06-15", "2031-02-30T10:00", "2031-06-15T25:00"]) expect(instantOfLocal(bad), bad).toBeNull();
  });

  it("lists each one with its state and why nothing was queued, and removes one after asking twice", async () => {
    const server = fakeServer({ "DELETE /work/schedules/a": () => ({ ok: true }) });
    let reloads = 0;
    root = createRoot(box!);
    const items = [item("a", "pending"), item("b", "missed", "late"), item("c", "failed", "unknown_machine")];
    await act(async () =>
      root!.render(
        <Providers app={makeApp("operator")} services={makeServices(server.fetcher, "operator")}>
          <ScheduledJobsCard items={items} reload={() => reloads++} />
        </Providers>,
      ),
    );
    const shown = box!.textContent ?? "";
    for (const part of ["run a", "Waiting", "Missed", text("en", "sc_reason_late"), "Not queued", text("en", "err_unknown_machine")]) expect(shown, part).toContain(part);

    const remove = box!.querySelector<HTMLButtonElement>('[data-schedule="a"] button')!;
    await act(async () => remove.click());
    expect(server.calls).toHaveLength(0);
    await act(async () => remove.click());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(server.calls.map((c) => `${c.method} ${c.path}`)).toEqual(["DELETE /work/schedules/a"]);
    expect(reloads).toBe(1);
  });

  it("has the words of the three notifications in the eight languages", () => {
    for (const lang of LANGS) for (const key of ["wk_note_schedule_queued", "wk_note_schedule_missed", "wk_note_schedule_failed"] as const) expect(text(lang, key).length, `${key}/${lang}`).toBeGreaterThan(0);
  });
});
