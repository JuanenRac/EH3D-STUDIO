// =============================================================================
// EH3D-STUDIO - src/components/PairingCode.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The QR code a phone scans to pin the key of the server (`eh3d-pin:...`). It is drawn here, as SVG paths, so nothing leaves the page and no image is asked of anybody. It is
 * always black on white with the four modules of margin a camera needs, also with a dark page. The text holds no secret: it is the hash of the public key. */
import qrcode from "qrcode-generator";

/** The dark modules as one path, one square each, with `margin` modules around. */
export function qrPath(text: string, margin = 4): { path: string; size: number } {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const count = code.getModuleCount();
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (code.isDark(row, column)) path += `M${column + margin} ${row + margin}h1v1h-1z`;
    }
  }
  return { path, size: count + 2 * margin };
}

export function PairingCode({ text, label }: { text: string; label: string }) {
  const { path, size } = qrPath(text);
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} width={220} height={220} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
