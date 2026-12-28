// =============================================================================
// EH3D-STUDIO - src/services/fabricationfactory.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The rules of the editor of the branches `assembly`, `test` and `product`. The records are made up here: no factory and no instrument. */
import { describe, expect, it } from "vitest";
import { emptyRecord, filesAfter, parseCount, parseDecimal, recordProblems, withLanguage } from "./fabrication";
import type { FabBranch, FabRecord, WorkStep } from "./fabrication";

const files = () => filesAfter([], { "media/a.png": new Uint8Array([1]), "labels/a.svg": new Uint8Array([2]) }, new Set());
const problems = (branch: FabBranch, record: FabRecord) => recordProblems(branch, record, files()).map((p) => p.key);

describe("the empty records", () => {
  it("are refused only where a person has to write something", () => {
    expect(problems("assembly", emptyRecord("assembly"))).toEqual([]);
    expect(problems("product", emptyRecord("product"))).toEqual([]);
    expect(problems("test", emptyRecord("test"))).toEqual(["fab_bad_id"]);
  });
});

describe("the record of assembly", () => {
  const step: WorkStep = { id: "close", title: { en: "Close" }, parts: [{ id: "lid", quantity: 2 }], media: ["media/a.png"], torque_nm: 0.6 };
  const record = (s: WorkStep = step): FabRecord => ({ schema: 1, parts: [{ id: "lid", name: "Lid", quantity: 2, file: "media/a.png" }], steps: [s] });

  it("is taken when it names what is there", () => {
    expect(problems("assembly", record())).toEqual([]);
  });

  it("says what the server would refuse", () => {
    expect(problems("assembly", record({ ...step, title: { es: "Cerrar" } }))).toEqual(["fab_needs_english"]);
    expect(problems("assembly", record({ ...step, text: { en: "a\tb" } }))).toEqual(["fab_control_char"]);
    expect(problems("assembly", record({ ...step, text: { en: "a\nb" } }))).toEqual([]);
    expect(problems("assembly", record({ ...step, parts: [{ id: "base", quantity: 0 }] }))).toEqual(["fab_unknown_part", "fab_count"]);
    expect(problems("assembly", record({ ...step, media: ["media/b.png"] }))).toEqual(["fab_missing_file"]);
    expect(problems("assembly", record({ ...step, torque_nm: -1 }))).toEqual(["fab_not_number"]);
    expect(problems("assembly", record({ ...step, torque_nm: NaN }))).toEqual(["fab_not_number"]);
    expect(problems("assembly", { schema: 1, parts: [{ id: "lid", name: "", quantity: NaN, file: "media/x" }], steps: [] })).toEqual(["fab_needed", "fab_count", "fab_missing_file"]);
  });
});

describe("the record of the test plan", () => {
  const step: WorkStep = { id: "rail", title: { en: "3V3" }, kind: "measure", instrument: "dmm", unit: "V", min: 3.2, max: 3.4, firmware: { target: "mcu", image: "test" } };
  const record = (s: WorkStep = step): FabRecord => ({ schema: 1, plan: { id: "p", version: 1 }, instruments: [{ id: "dmm", name: "Multimeter" }], steps: [s] });

  it("is taken with its limits, and a kind it does not know", () => {
    expect(problems("test", record())).toEqual([]);
    expect(problems("test", record({ ...step, kind: "thermal", min: -5, max: -5 }))).toEqual([]);
  });

  it("says what the server would refuse", () => {
    expect(problems("test", record({ ...step, min: 3.5 }))).toEqual(["fab_min_max"]);
    expect(problems("test", record({ ...step, max: NaN }))).toEqual(["fab_not_number"]);
    expect(problems("test", record({ ...step, instrument: "scope" }))).toEqual(["fab_unknown_instrument"]);
    expect(problems("test", record({ ...step, kind: "" }))).toEqual(["fab_needed"]);
    expect(problems("test", record({ ...step, firmware: { target: "mcu", image: "" } }))).toEqual(["fab_bad_id"]);
    expect(problems("test", { ...record(), plan: { id: "p", version: 0 } })).toEqual(["fab_count"]);
  });
});

describe("the record of the product", () => {
  const good: FabRecord = {
    schema: 1,
    variants: [{ id: "eu", name: { en: "Europe", "pt-PT": "Europa" } }],
    labels: [{ id: "box", file: "labels/a.svg", variant: "eu" }],
    manuals: [{ lang: "en", path: "docs/manual/a.pdf" }, { url: "https://example.invalid/m" }],
    declarations: [{ kind: "conformity", file: "labels/a.svg" }],
    spares: [{ part_number: "X-1", name: "Knob" }],
    support: { url: "https://example.invalid" },
  };

  it("is taken whole", () => {
    expect(problems("product", good)).toEqual([]);
  });

  it("says what the server would refuse", () => {
    const bad = (change: Partial<FabRecord>) => problems("product", { ...good, ...change });
    expect(bad({ labels: [{ id: "box", file: "labels/b.svg", variant: "us" }] })).toEqual(["fab_missing_file", "fab_unknown_variant"]);
    expect(bad({ packaging: [{ id: "box", file: "" }] })).toEqual(["fab_missing_file"]);
    expect(bad({ manuals: [{}] })).toEqual(["fab_manual_one"]);
    expect(bad({ manuals: [{ path: "docs/a", url: "https://example.invalid" }] })).toEqual(["fab_manual_one"]);
    expect(bad({ manuals: [{ path: "media/a.png" }] })).toEqual(["fab_manual_path"]);
    expect(bad({ support: { url: "ftp://example.invalid" } })).toEqual(["fab_web_address"]);
    expect(bad({ declarations: [{ kind: "", file: "x" }] })).toEqual(["fab_needed", "fab_missing_file"]);
    expect(bad({ spares: [{ part_number: "", name: "" }] })).toEqual(["fab_needed", "fab_needed"]);
  });
});

describe("the numbers and the texts of the forms", () => {
  it("never drop in silence what is not a number", () => {
    expect([parseDecimal(""), parseDecimal("3,3"), parseDecimal("-5."), parseDecimal(".5")]).toEqual([undefined, 3.3, -5, 0.5]);
    for (const bad of ["3.3V", "-", "1e3", "Infinity"]) expect(parseDecimal(bad), bad).toBeNaN();
    expect([parseCount(""), parseCount("12")]).toEqual([undefined, 12]);
    for (const bad of ["-1", "1.5", "two"]) expect(parseCount(bad), bad).toBeNaN();
  });

  it("set and take out one language and keep the others", () => {
    expect(withLanguage({ en: "a", ko: "k" }, "es", "b")).toEqual({ en: "a", ko: "k", es: "b" });
    expect(withLanguage({ en: "a" }, "en", "")).toEqual({});
  });
});
