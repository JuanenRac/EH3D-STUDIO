// =============================================================================
// EH3D-STUDIO - src/pairing.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// The pairing code of the phones and the warning of a page that is not encrypted.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PairingCode, qrPath } from "./components/PairingCode";
import { sendsInClear } from "./pages/Login";

const CODE = "eh3d-pin:5iCL9HJgfsCFE4moFZe92mL1PGGNkLJJuL8o90zBqVo=";

describe("the pairing code", () => {
  it("is a square code with a margin of four modules, the same for the same text", () => {
    const { path, size } = qrPath(CODE);
    // a QR code has 17 + 4n modules, plus the margin of both sides
    expect((size - 8 - 17) % 4).toBe(0);
    // the top left finder starts right after the margin, and nothing is drawn in it
    expect(path.startsWith("M4 4h1v1h-1z")).toBe(true);
    expect(qrPath(CODE).path).toBe(path);
    expect(qrPath(CODE + "x").path).not.toBe(path);
  });

  it("is drawn black on white with a name for a screen reader", () => {
    const html = renderToStaticMarkup(<PairingCode text={CODE} label="Pairing code" />);
    expect(html).toContain('aria-label="Pairing code"');
    expect(html).toContain('fill="#fff"');
    expect(html).toContain('fill="#000"');
  });
});

describe("a page that is not encrypted", () => {
  it("warns over http from another computer only", () => {
    expect(sendsInClear("http:", "192.0.2.10")).toBe(true);
    expect(sendsInClear("http:", "cm5.local")).toBe(true);
    expect(sendsInClear("https:", "cm5.local")).toBe(false);
    for (const here of ["localhost", "127.0.0.1", "[::1]"]) expect(sendsInClear("http:", here)).toBe(false);
  });
});
