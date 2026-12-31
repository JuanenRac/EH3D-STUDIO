// =============================================================================
// EH3D-STUDIO - src/stillshown.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* What a person must be able to see: a job that starts waiting, a machine held by its interlock, a key that could not be copied, a page that fails to draw and the
 * state of a badge without its colour. */
import { deflateRawSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { shouldAlert } from "./attention";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { PluginStations } from "./components/PluginStations";
import { Badge } from "./components/ui";
import { text as say } from "./i18n";
import { box, button, show, text, unmount } from "./services/pagekit";
import { INTERLOCK_TEXT } from "./services/safety";
import { projectIdOf } from "./services/fabricationpackage";

afterEach(async () => {
  await unmount();
  vi.restoreAllMocks();
});

describe("the alert of a waiting job", () => {
  it("fires when one job leaves and another arrives", () => {
    expect(shouldAlert(["a"], ["b"])).toBe(true);
    expect(shouldAlert(["b"], ["a"])).toBe(true);
    expect(shouldAlert(["a"], ["a"])).toBe(false);
  });
});

describe("a machine held by its interlock", () => {
  it("is not shown as free", async () => {
    await show(<PluginStations plugin="laser" machines={[{ id: "l1", name: "L", plugin: "laser", state: "idle", detail: { latched: true } }]} jobs={[]} onUse={() => undefined} />);
    expect(text()).toContain(say("en", INTERLOCK_TEXT.latched));
    expect(text()).not.toContain(say("en", "st_idle"));
  });
});

describe("a part of the screen that fails to draw", () => {
  it("says so and offers to load the page again, in the language of the page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    document.documentElement.lang = "es";
    const Broken = () => {
      throw new Error("boom");
    };
    await show(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(text()).toContain(say("es", "err_page"));
    expect(button(say("es", "err_reload"))).toBeTruthy();
    document.documentElement.lang = "";
  });
});

describe("a badge of state", () => {
  it("has a mark of its own besides the colour, and the words stay as they were", async () => {
    await show(<Badge tone="bad">Latched</Badge>);
    expect(box!.querySelector(".badge .mark-bad")).toBeTruthy();
    expect(text()).toBe("Latched");
  });
});

/** A ZIP with one deflated entry, as small as the reader of packages accepts. */
function zip(name: string, data: Uint8Array): Blob {
  const n = new TextEncoder().encode(name);
  let crc = ~0;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  crc = ~crc >>> 0;
  const packed = new Uint8Array(deflateRawSync(data));
  const record = (size: number, fill: (v: DataView) => void) => {
    const bytes = new Uint8Array(size);
    fill(new DataView(bytes.buffer));
    return bytes;
  };
  const local = record(30, (v) => {
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(8, 8, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, packed.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, n.length, true);
  });
  const central = record(46, (v) => {
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 20, true);
    v.setUint16(10, 8, true);
    v.setUint32(16, crc, true);
    v.setUint32(20, packed.length, true);
    v.setUint32(24, data.length, true);
    v.setUint16(28, n.length, true);
  });
  const end = record(22, (v) => {
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, 1, true);
    v.setUint16(10, 1, true);
    v.setUint32(12, central.length + n.length, true);
    v.setUint32(16, local.length + n.length + packed.length, true);
  });
  return new Blob([local, n, packed, central, n, end]);
}

describe("the record of a package that starts with a byte order mark", () => {
  it("is not read as if the mark were not there", async () => {
    const plain = new TextEncoder().encode('{"id":"p"}');
    await expect(projectIdOf(zip("project.json", plain))).resolves.toBe("p");
    await expect(projectIdOf(zip("project.json", new Uint8Array([0xef, 0xbb, 0xbf, ...plain])))).rejects.toThrow();
  });
});
