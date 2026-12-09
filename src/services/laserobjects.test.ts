// =============================================================================
// EH3D-STUDIO - src/services/laserobjects.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The settings of single objects of a laser job: the section of the settings contract that Studio keeps, the codes and their sentences in the eight languages, the reading of what the
 * server answers, the rules that are checked before anything is sent (the same ones, in the same order, as the server) and the two routes. The data is made up; nothing here has talked
 * to a server or a laser. GPL-3.0-or-later. */
import { describe, expect, it } from "vitest";
import { ApiError } from "../api";
import { LANGS, text } from "../i18n";
import type { TextKey } from "../i18n";
import { ROWS } from "../texts";
import { ServiceHttp } from "./http";
import {
  BLANK_EDIT,
  EXAMPLE_DRAWING,
  LaserObjectsClient,
  MAX_OVERRIDES,
  OBJECTS,
  OBJECT_CODES,
  OBJ,
  allowedExcess,
  checkBody,
  codeKey,
  hardenedMax,
  isBlank,
  parseDrawing,
  previewRules,
  readChecked,
  readList,
  readObjectsSection,
  refusalOf,
  toOverride,
} from "./laserobjects";
import type { Edit, ObjectList } from "./laserobjects";
import { fakeServer, refusal } from "./testkit";

const edit = (over: Partial<Edit>): Edit => ({ ...BLANK_EDIT, ...over });

const LIST: ObjectList = {
  count: 3,
  digest: "d".repeat(64),
  objects: [
    { id: "logo", name: "Logo", layer: "cut", strokes: 1, length_mm: 68.284 },
    { id: "hole", name: "hole", layer: "cut", strokes: 1, length_mm: 15 },
    { id: "label", name: "label", layer: "mark", strokes: 1, length_mm: 20 },
  ],
  layers: [
    { layer: "cut", power_pct: 30, speed: 600 },
    { layer: "mark", power_pct: 10, speed: 3000 },
  ],
  limits: { max_power_pct: 40, max_speed: 6000, max_passes: 100, max_overrides: 1000, on_excess: ["reject"] },
};

const first = (edits: Record<string, Edit>, onExcess: "reject" | "clamp" = "reject", most = MAX_OVERRIDES) => previewRules(LIST, edits, onExcess, most).first;

describe("the section of the objects in the settings contract that Studio keeps", () => {
  it("is the one Studio understands, with the fifteen codes, the five keys of an object and the two of the whole set", () => {
    expect(OBJECTS).not.toBeNull();
    expect(OBJECTS!.plugin).toBe("laser");
    expect([...OBJECTS!.codes].sort()).toEqual([...OBJECT_CODES].sort());
    expect(OBJECTS!.keys.map((k) => k.key)).toEqual(["power", "speed", "passes", "mode", "layer"]);
    expect(OBJECTS!.set.map((k) => k.key)).toEqual(["on_excess", "max_overrides"]);
    const by = (key: string) => [...OBJECTS!.keys, ...OBJECTS!.set].find((k) => k.key === key)!;
    // what may only get harder
    expect(by("power").write).toEqual({ mode: "tighten_only", stricter: "lower" });
    expect(by("speed").write).toEqual({ mode: "tighten_only", stricter: "higher" });
    expect(by("max_overrides").write).toEqual({ mode: "tighten_only", stricter: "lower" });
    expect(by("on_excess").write.stricter).toBe("reject");
    expect(by("mode").write.mode).toBe("any");
    for (const k of [...OBJECTS!.keys, ...OBJECTS!.set]) {
      for (const lang of ["en", "es", "de", "fr", "it", "ja", "zh", "pt"]) {
        expect(k.label[lang]?.trim().length, `${k.key} label ${lang}`).toBeGreaterThan(0);
        expect(k.help[lang]?.trim().length, `${k.key} help ${lang}`).toBeGreaterThan(0);
      }
    }
  });

  it("is refused when it is not the section it understands", () => {
    expect(readObjectsSection(undefined)).toBeNull();
    expect(readObjectsSection({ ...OBJECTS, schema: "eh3d.objects.contract/2" })).toBeNull();
    expect(readObjectsSection({ ...OBJECTS, codes: [1] })).toBeNull();
    expect(readObjectsSection({ ...OBJECTS, keys: [{ key: "power" }] })).toBeNull();
  });

  it("has a sentence in the eight languages for every code, and for the refusal of the server", () => {
    expect(OBJECT_CODES).toHaveLength(15);
    for (const code of OBJECT_CODES) {
      const key = codeKey(code);
      expect(key, code).not.toBeNull();
      for (const lang of LANGS) expect(text(lang, key as TextKey).trim().length, `${code}/${lang}`).toBeGreaterThan(5);
    }
    expect(codeKey("PHOENIX-LASER-OBJ-NOT-A-CODE")).toBeNull();
    expect(codeKey("bad_objects")).toBeNull();
    expect(ROWS).toHaveProperty("err_bad_objects");
  });
});

describe("what the server answers", () => {
  const answer = {
    count: 1,
    digest: "a".repeat(64),
    objects: [{ id: "logo", name: "Logo", layer: "cut", strokes: 2, length_mm: 10.5 }],
    layers: [{ layer: "cut", power_pct: 30, speed: 600 }],
    limits: { max_power_pct: 40, max_speed: 6000, max_passes: 100, max_overrides: 5000, on_excess: ["clamp"] },
  };

  it("is read as a list of objects, with the limits only as hard as the server says and never over 1000 changes", () => {
    const list = readList(answer)!;
    expect(list.objects).toEqual([{ id: "logo", name: "Logo", layer: "cut", strokes: 2, length_mm: 10.5 }]);
    expect(list.limits.max_overrides).toBe(1000);
    // `reject` is always there: a server that lists only clamp is read as taking reject
    expect(list.limits.on_excess).toEqual(["reject"]);
    expect(readList({ ...answer, limits: { ...answer.limits, on_excess: ["reject", "clamp"] } })!.limits.on_excess).toEqual(["reject", "clamp"]);
    for (const bad of [null, [], {}, { ...answer, objects: [{ name: "x" }] }, { ...answer, layers: [{ layer: "cut" }] }, { ...answer, limits: {} }, { ...answer, objects: "x" }]) {
      expect(readList(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("is read as a check that says nothing was applied or sent", () => {
    const checked = readChecked({
      ok: true,
      applied: false,
      forwarded: false,
      count: 2,
      digest_matches: false,
      overrides: [{ id: "logo", power: 20, passes: 2 }, { id: "hole", mode: "skip", layer: "mark" }, { power: 1 }],
      notes: [{ code: OBJ.POWER_ABOVE_LAYER, object: "logo", message: "m" }, { nothing: 1 }],
    })!;
    expect(checked.applied).toBe(false);
    expect(checked.forwarded).toBe(false);
    expect(checked.digestMatches).toBe(false);
    expect(checked.overrides).toEqual([{ id: "logo", power: 20, passes: 2 }, { id: "hole", mode: "skip", layer: "mark" }]);
    expect(checked.notes).toEqual([{ code: OBJ.POWER_ABOVE_LAYER, object: "logo", message: "m" }]);
    expect(readChecked({ ok: true })!.digestMatches).toBeNull();
    expect(readChecked({ ok: false })).toBeNull();
    expect(readChecked("x")).toBeNull();
  });

  it("is told apart as a refusal with its code and the object", () => {
    const e = new ApiError(422, "bad_objects", `${OBJ.POWER_ABOVE_LAYER}: object 'logo': power 35 % is over the 30 %`);
    expect(refusalOf(e)).toEqual({ code: OBJ.POWER_ABOVE_LAYER, object: "logo" });
    expect(refusalOf(new ApiError(422, "bad_objects", `${OBJ.SYNTAX}: overrides is a list`))).toEqual({ code: OBJ.SYNTAX, object: "" });
    expect(refusalOf(new ApiError(422, "bad_objects", "no code here"))).toBeNull();
    expect(refusalOf(new ApiError(422, "bad_operation", `${OBJ.EMPTY}: x`))).toBeNull();
    expect(refusalOf(new Error("x"))).toBeNull();
  });
});

describe("the job typed by hand", () => {
  it("is a JSON object with paths and operations", () => {
    expect(parseDrawing(JSON.stringify(EXAMPLE_DRAWING))).toEqual({ ok: true, value: EXAMPLE_DRAWING });
    // what else the job holds stays out
    const parsed = parseDrawing(JSON.stringify({ kind: "vector", name: "x", ...EXAMPLE_DRAWING }));
    expect(parsed.ok && Object.keys(parsed.value)).toEqual(["paths", "operations"]);
    expect(parseDrawing("{")).toEqual({ ok: false, reason: "syntax" });
    for (const shape of ["[]", "{}", '{"paths": [], "operations": []}', '{"paths": [{}]}', '{"paths": {}, "operations": []}', "3"]) {
      expect(parseDrawing(shape), shape).toEqual({ ok: false, reason: "shape" });
    }
  });
});

describe("a change typed for an object", () => {
  it("is nothing when nothing was typed and keeps only what was", () => {
    expect(isBlank(BLANK_EDIT)).toBe(true);
    expect(isBlank(edit({ power: " " }))).toBe(true);
    expect(toOverride("logo", BLANK_EDIT)).toEqual({ ok: true, value: null });
    expect(toOverride("logo", edit({ power: "12,5", speed: "900", passes: "2", mode: "CUT", layer: " MARK " }))).toEqual({
      ok: true,
      value: { id: "logo", power: 12.5, speed: 900, passes: 2, mode: "cut", layer: "mark" },
    });
  });

  it("is refused with the code of a value that is not valid", () => {
    for (const bad of [
      { power: "0" },
      { power: "101" },
      { power: "x" },
      { speed: "0.5" },
      { speed: "30001" },
      { passes: "0" },
      { passes: "1001" },
      { passes: "1.5" },
      { mode: "burn" },
      { layer: "a,b" },
      { layer: "x".repeat(65) },
    ]) {
      expect(toOverride("logo", edit(bad)), JSON.stringify(bad)).toEqual({ ok: false, refusal: { code: OBJ.BAD_VALUE, object: "logo" } });
    }
  });
});

describe("what the rules would refuse before anything is sent", () => {
  it("accepts changes that are inside the rules and says nothing for an object with none", () => {
    expect(previewRules(LIST, {}, "reject").first).toBeNull();
    expect(previewRules(LIST, {}, "reject").overrides).toEqual([]);
    const p = previewRules(LIST, { logo: edit({ power: "20", passes: "2" }), label: edit({ speed: "4000", mode: "skip" }), hole: edit({ layer: "mark" }) }, "reject");
    expect(p.first).toBeNull();
    expect(p.overrides.map((o) => o.id)).toEqual(["logo", "hole", "label"]);
  });

  it("names the code and the object of each rule, with the numbers of the layer and of the machine", () => {
    expect(first({ logo: edit({ power: "31" }) })).toEqual({ code: OBJ.POWER_ABOVE_LAYER, object: "logo" });
    expect(first({ logo: edit({ power: "45" }) })).toEqual({ code: OBJ.POWER_ABOVE_LAYER, object: "logo" });
    expect(first({ label: edit({ speed: "2999" }) })).toEqual({ code: OBJ.SPEED_BELOW_LAYER, object: "label" });
    expect(first({ label: edit({ speed: "6001" }) })).toEqual({ code: OBJ.SPEED_OVER_LIMIT, object: "label" });
    expect(first({ logo: edit({ passes: "101" }) })).toEqual({ code: OBJ.PASSES_OVER_LIMIT, object: "logo" });
    expect(first({ logo: edit({ layer: "zzz" }) })).toEqual({ code: OBJ.UNKNOWN_LAYER, object: "logo" });
    expect(first({ logo: edit({ power: "0" }) })).toEqual({ code: OBJ.BAD_VALUE, object: "logo" });
    // the object is worked with the layer it is moved to: 11 % is over the 10 % of `mark`
    expect(first({ logo: edit({ power: "11", layer: "mark" }) })).toEqual({ code: OBJ.POWER_ABOVE_LAYER, object: "logo" });
    expect(first({ logo: edit({ power: "10", layer: "mark" }) })).toBeNull();
    // the same, at the limits
    expect(first({ logo: edit({ power: "30", speed: "600", passes: "100" }) })).toBeNull();
  });

  it("tells a value that does not read before a rule that is broken, as the server does", () => {
    expect(first({ logo: edit({ power: "99" }), label: edit({ power: "x" }) })).toEqual({ code: OBJ.BAD_VALUE, object: "label" });
  });

  it("holds the number of changes to what the machine says and to what a person lowered it to", () => {
    const two = { logo: edit({ power: "10" }), hole: edit({ power: "10" }) };
    expect(first(two)).toBeNull();
    expect(first(two, "reject", 1)).toEqual({ code: OBJ.TOO_MANY, object: "hole" });
    const strict: ObjectList = { ...LIST, limits: { ...LIST.limits, max_overrides: 1 } };
    expect(previewRules(strict, two, "reject", 1000).first).toEqual({ code: OBJ.TOO_MANY, object: "hole" });
  });

  it("brings a value back only with clamp, as a note, and still refuses what nothing brings back", () => {
    const p = previewRules(LIST, { logo: edit({ power: "35", passes: "500", speed: "100" }), label: edit({ speed: "9000" }) }, "clamp");
    expect(p.first).toBeNull();
    expect(p.notes).toEqual([
      { code: OBJ.POWER_ABOVE_LAYER, object: "logo" },
      { code: OBJ.SPEED_BELOW_LAYER, object: "logo" },
      { code: OBJ.PASSES_OVER_LIMIT, object: "logo" },
      { code: OBJ.SPEED_OVER_LIMIT, object: "label" },
    ]);
    // the layer is faster than the machine: bringing the speed up to the layer is over the limit of the machine
    const fast: ObjectList = { ...LIST, layers: [{ layer: "cut", power_pct: 30, speed: 9000 }, LIST.layers[1]] };
    expect(previewRules(fast, { logo: edit({ speed: "100" }) }, "clamp").first).toEqual({ code: OBJ.OVER_LIMIT, object: "logo" });
  });

  it("needs a layer with an operation for a power or a speed but not for a mode", () => {
    const none: ObjectList = { ...LIST, layers: [] };
    expect(previewRules(none, { logo: edit({ power: "1" }) }, "reject").first).toEqual({ code: OBJ.UNKNOWN_LAYER, object: "logo" });
    expect(previewRules(none, { logo: edit({ mode: "skip" }) }, "reject").first).toBeNull();
  });
});

describe("the limits that a client can only make harder", () => {
  it("never raise the number of changes and take the lower of what the machine says and what was typed", () => {
    expect(hardenedMax(1000, "")).toBe(1000);
    expect(hardenedMax(1000, "5")).toBe(5);
    expect(hardenedMax(1000, "5000")).toBe(1000);
    expect(hardenedMax(5000, "")).toBe(1000);
    expect(hardenedMax(50, "100")).toBe(50);
    expect(hardenedMax(1000, "abc")).toBe(1000);
    expect(hardenedMax(1000, "0")).toBe(1);
  });

  it("send clamp only when the person chose it and the machine takes it", () => {
    const takes = { ...LIST.limits, on_excess: ["reject", "clamp"] };
    expect(allowedExcess(takes, "clamp")).toBe("clamp");
    expect(allowedExcess(takes, "reject")).toBe("reject");
    expect(allowedExcess(LIST.limits, "clamp")).toBe("reject");
  });

  it("write the request with the digest, and the words that are not the default only when they are chosen", () => {
    const drawing = { paths: [{}], operations: [{}] };
    const preview = previewRules(LIST, { logo: edit({ power: "20" }) }, "reject");
    const plain = checkBody(drawing, LIST, preview, "reject", "");
    expect(plain).toEqual({ paths: [{}], operations: [{}], overrides: [{ id: "logo", power: 20 }], digest: LIST.digest });
    const asked = checkBody(drawing, LIST, preview, "clamp", "3");
    expect(asked.on_excess).toBe("clamp");
    expect(asked.max_overrides).toBe(3);
    expect(checkBody(drawing, LIST, preview, "reject", "9999")).not.toHaveProperty("max_overrides");
  });
});

describe("the two routes of the laser plugin", () => {
  const http = (routes: Parameters<typeof fakeServer>[0]) => {
    const server = fakeServer(routes);
    return { server, client: new LaserObjectsClient(new ServiceHttp(() => "tok", server.fetcher, { retries: 0 }, async () => undefined)) };
  };
  const listing = { count: 1, digest: "a".repeat(64), objects: [{ id: "logo", name: "Logo", layer: "cut", strokes: 1, length_mm: 3 }], layers: [{ layer: "cut", power_pct: 30, speed: 600 }], limits: LIST.limits };

  it("list the objects of a job of the machine and check the changes, sending what was asked", async () => {
    const { server, client } = http({
      "POST /work/machines/l%201/laser/objects": () => listing,
      "POST /work/machines/l%201/laser/objects/check": () => ({ ok: true, applied: false, forwarded: false, count: 1, digest_matches: true, overrides: [{ id: "logo", power: 20 }], notes: [] }),
    });
    const list = await client.list("l 1", EXAMPLE_DRAWING);
    expect(list.objects[0].id).toBe("logo");
    expect(server.calls[0].body).toEqual(EXAMPLE_DRAWING);
    const checked = await client.check("l 1", { ...EXAMPLE_DRAWING, overrides: [{ id: "logo", power: 20 }] });
    expect(checked.overrides).toEqual([{ id: "logo", power: 20 }]);
    expect(checked.applied || checked.forwarded).toBe(false);
    expect((server.calls[1].body as { overrides: unknown }).overrides).toEqual([{ id: "logo", power: 20 }]);
  });

  it("say what the server refuses with the code of the rule and the object", async () => {
    const { client } = http({ "POST /work/machines/l1/laser/objects/check": () => refusal(422, "bad_objects", `${OBJ.SPEED_BELOW_LAYER}: object 'label': speed 1 mm/min is under the 3000 mm/min of its layer 'mark'`) });
    const failure = await client.check("l1", { overrides: [] }).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ApiError);
    expect(refusalOf(failure)).toEqual({ code: OBJ.SPEED_BELOW_LAYER, object: "label" });
  });

  it("do not take an answer that is not what the route gives", async () => {
    const { client } = http({ "POST /work/machines/l1/laser/objects": () => ({ nothing: true }), "POST /work/machines/l1/laser/objects/check": () => ({ ok: false }) });
    await expect(client.list("l1", EXAMPLE_DRAWING)).rejects.toMatchObject({ code: "bad_response" });
    await expect(client.check("l1", {})).rejects.toMatchObject({ code: "bad_response" });
  });
});
