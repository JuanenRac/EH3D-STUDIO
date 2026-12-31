// =============================================================================
// EH3D-STUDIO - src/wholejob.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* What is said before a job is made and started: the spindle it asks too much of, the files that are not used, and the copies left to make. */
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { SummaryFacts } from "./components/StartJob";
import { text as say } from "./i18n";
import { PreparePage } from "./pages/Prepare";
import { box, button, click, pick, show, text, type, unmount } from "./services/pagekit";
import type { JobView } from "./types";

afterEach(unmount);

const view: JobView = {
  kind: "drill",
  name: "board",
  tools: [{ number: 1, spindle_rpm: 24000, count: 1, feed_mm_min: 1000, depth_mm: null, iterations: null }],
  holes: [{ tool: 1, x_mm: 2, y_mm: 2 }],
  paths: [],
  bounds_mm: [0, 0, 10, 10],
  items: 1,
  hole_ends: [1],
  estimate_s: 10,
  travel_mm: 4,
} as JobView;

describe("the summary before a job starts", () => {
  it("says what the job asks of the spindle beyond what it gives", async () => {
    await show(<SummaryFacts view={{ ...view, spindle_warnings: [{ code: "rpm_above_max", tool: 1, value: 24000, limit: 12000 }] } as unknown as JobView} />);
    expect(box!.querySelector('[data-testid="sum-spindle"]')).toBeTruthy();
    expect(text()).toContain(say("en", "spindle_warn_title"));
  });
});

const machine = { id: "m1", name: "Drill", model: "x", station: "", connection: { kind: "demo", address: "", token_set: false }, dcf: "", rcf: "", cfg: "" };
const files = () => box!.querySelector<HTMLInputElement>('input[type="file"][multiple]');

describe("the files of a job", () => {
  it("takes none when two are of the same kind, and names the ones it does not read", async () => {
    await show(<PreparePage />, {}, { machines: async () => [machine] });
    await pick(files(), [new File(["a"], "one.ncd"), new File(["b"], "two.ncd"), new File(["c"], "notes.pdf")]);
    expect(text()).toContain(say("en", "prep_files_twice", { files: "one.ncd, two.ncd" }));
    expect(text()).toContain(say("en", "prep_files_ignored", { files: "notes.pdf" }));
  });
});

describe("copies of a job that fail half way", () => {
  it("are not made twice when the person asks again", async () => {
    const made: string[] = [];
    let fail = true;
    const createJob = async (_machine: string, body: { name: string }) => {
      if (made.length === 1 && fail) {
        fail = false;
        throw new ApiError(500, "internal", "boom");
      }
      made.push(body.name);
      return { id: `j-${made.length}` };
    };
    await show(<PreparePage />, {}, { machines: async () => [machine], createJob });
    await pick(files(), [new File(["a"], "one.ncd"), new File(["b"], "one.dtd")]);
    const copies = box!.querySelector<HTMLInputElement>('input[type="number"][max="50"]');
    await type(copies, "3");
    await click(button(say("en", "prep_keep")));
    expect(made).toHaveLength(1);
    await click(button(say("en", "prep_keep")));
    expect(made).toHaveLength(3);
    expect(new Set(made).size).toBe(3);
  });
});
