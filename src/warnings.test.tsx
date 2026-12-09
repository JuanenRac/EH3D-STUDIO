// =============================================================================
// EH3D-STUDIO - src/warnings.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The warnings of the view of a drilling or routing job: the twelve of the catalog of the server (docs/warning-codes.json) are written in the eight languages, in the page of a job and in the summary
 * before the start. Checked as logic and as pages; not tried on a machine. GPL-3.0-or-later. */
import { existsSync, readFileSync } from "node:fs";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Api } from "./api";
import catalog from "./data/warning-codes.json";
import { SummaryFacts } from "./components/StartJob";
import { AppContext, makeErr, makeText } from "./context";
import { LANGS } from "./i18n";
import type { Lang } from "./i18n";
import { catalogSentence, startSummary, warningEntries, warningKey, warningLine } from "./model";
import { JobPage } from "./pages/JobDetail";
import { makeApp } from "./services/testkit";
import type { Job, JobView, WorkWarning } from "./types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The twelve codes of the catalog of the server, as `WorkWarning` knows them. */
const CODES: WorkWarning["code"][] = [
  "compensate_without_cutter", "cutter_paths_as_sent", "far", "out_of_course", "rack_needs_v2", "rack_no_changer", "rack_unknown_field", "request_version_newer", "scale", "tiny", "too_big",
  "units_supposed",
];

/** The numbers that the warnings with a text of their own are written with. */
const VALUES: Record<string, { values: number[]; axis?: string }> = {
  tiny: { values: [0.5, 0.3] },
  too_big: { values: [500, 400, 300, 200] },
  far: { values: [4321] },
  scale: { values: [2, 2] },
  out_of_course: { values: [3.2], axis: "X" },
};
const warning = (code: WorkWarning["code"]): WorkWarning => ({ ...VALUES[code], code, values: VALUES[code]?.values ?? [] });

const view = (warnings: WorkWarning[]): JobView => ({ kind: "route", name: "r", tools: [], holes: [], paths: [], bounds_mm: null, items: 0, hole_ends: [], estimate_s: null, travel_mm: null, warnings });

describe("the catalog of warnings of the server", () => {
  it("has the twelve codes, each with a sentence in the eight languages", () => {
    expect(catalog.map((w) => w.code).sort()).toEqual([...CODES].sort());
    for (const w of catalog) {
      for (const lang of ["en", "es", "de", "fr", "it", "ja", "zh", "pt-PT"] as const) {
        expect(w.message[lang].trim().length, `${w.code}/${lang}`).toBeGreaterThan(10);
      }
    }
  });

  it("is the file of the server when its repository is next to this one", () => {
    const file = new URL("../../EH3D-SERVER/docs/warning-codes.json", import.meta.url);
    if (!existsSync(file)) return; // a checkout of this repository alone has no sibling: tools/sync_settings_contract.py --check judges the copy
    const norm = (p: URL) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
    expect(norm(new URL("./data/warning-codes.json", import.meta.url))).toBe(norm(file));
  });

  it("reads each language of Studio from its column of the catalog, European Portuguese included", () => {
    expect(catalogSentence("pt", "compensate_without_cutter")).toBe(catalog.find((w) => w.code === "compensate_without_cutter")!.message["pt-PT"]);
    for (const lang of LANGS) expect(catalogSentence(lang, "rack_no_changer"), lang).toBeTruthy();
    expect(catalogSentence("en", "no_such_warning")).toBeNull();
  });
});

describe("the sentence of every warning", () => {
  it("is written in each of the eight languages for the twelve codes, with no marker left", () => {
    for (const code of CODES) {
      const sentences = new Set<string>();
      for (const lang of LANGS) {
        const line = warningLine(lang, warningEntries(view([warning(code)]))[0]);
        expect(line.trim().length, `${code}/${lang}`).toBeGreaterThan(10);
        expect(line, `${code}/${lang}`).not.toContain("{");
        expect(line, `${code}/${lang}`).not.toBe(code);
        sentences.add(line);
      }
      expect(sentences.size, code).toBeGreaterThan(5);
    }
  });

  it("is the sentence of the catalog for the codes that Studio has no text of its own for", () => {
    for (const code of ["compensate_without_cutter", "rack_needs_v2", "rack_no_changer", "rack_unknown_field", "request_version_newer"] as const) {
      expect(warningKey(code), code).toBeNull();
      for (const lang of LANGS) expect(warningLine(lang, warningEntries(view([warning(code)]))[0]), `${code}/${lang}`).toBe(catalogSentence(lang, code));
    }
  });

  it("keeps the text with the numbers for the codes that have one, and says what a rack warning names", () => {
    expect(warningKey("tiny")).toBe("warn_tiny");
    expect(warningLine("en", warningEntries(view([warning("far")]))[0])).toContain("4321");
    const named = warningEntries(view([{ code: "rack_unknown_field", values: [], detail: "shelf" }]))[0];
    expect(warningLine("de", named)).toBe(`${catalogSentence("de", "rack_unknown_field")} (shelf)`);
  });

  it("is the code itself when the server sends one that Studio does not know yet", () => {
    const entry = warningEntries(view([{ code: "from_the_future" as WorkWarning["code"], values: [] }]))[0];
    expect(warningLine("en", entry)).toBe("from_the_future");
    expect(startSummary(view([{ code: "from_the_future" as WorkWarning["code"], values: [] }])).warnings).toHaveLength(1);
  });

  it("keeps the order of the server in the summary", () => {
    const s = startSummary(view([warning("compensate_without_cutter"), warning("tiny")]));
    expect(s.warnings.map((w) => w.code)).toEqual(["compensate_without_cutter", "tiny"]);
  });
});

describe("the pages", () => {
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

  const appIn = (lang: Lang, job?: Job) => {
    const app = makeApp("operator");
    app.lang = lang;
    app.t = makeText(lang);
    app.err = makeErr(lang);
    if (job) app.api = { job: async () => job } as unknown as Api;
    return app;
  };
  const showIn = async (ui: React.ReactNode, app: ReturnType<typeof appIn>) => {
    root = createRoot(box!);
    await act(async () => root!.render(<AppContext.Provider value={app}>{ui}</AppContext.Provider>));
  };
  const job = (warnings: WorkWarning[]): Job => ({
    id: "j1", machine: "m1", name: "board", kind: "route", state: "ready", created: 1, started: null, finished: null, by: "ana", items_total: 1, items_done: 0, holes_total: 0, holes_done: 0,
    message: null, pause: null, estimate_s: 10, view: view(warnings),
  });

  it("the page of a job writes the twelve warnings, each in the language of the person", async () => {
    for (const lang of LANGS) {
      await showIn(<JobPage id="j1" />, appIn(lang, job(CODES.map(warning))));
      await act(async () => undefined);
      const lines = [...box!.querySelectorAll("[data-testid=job-warnings] li")];
      expect(lines.map((li) => li.getAttribute("data-code")), lang).toEqual(CODES);
      lines.forEach((li, i) => expect(li.textContent, `${CODES[i]}/${lang}`).toBe(warningLine(lang, warningEntries(view([warning(CODES[i])]))[0])));
      await act(async () => root!.unmount());
      root = null;
    }
  });

  it("the page of a job with no warning has no alert of warnings", async () => {
    await showIn(<JobPage id="j1" />, appIn("en", job([])));
    await act(async () => undefined);
    expect(box!.querySelector("[data-testid=job-warnings]")).toBeNull();
  });

  it("the summary before the start writes the new warning of the compensation", async () => {
    await showIn(<SummaryFacts view={view([warning("compensate_without_cutter")])} />, appIn("es"));
    expect(box!.querySelector("[role=alert] li")?.textContent).toBe(catalogSentence("es", "compensate_without_cutter"));
  });
});
