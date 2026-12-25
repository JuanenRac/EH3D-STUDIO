// =============================================================================
// EH3D-STUDIO - src/services/eh3dintegrity.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { crc32 as nodeCrc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { openProject } from "./eh3d";
import { Sha256, crc32 } from "./sha256";

/** Test files of the `.eh3d` specification (EH3D-SPEC, `vectors/`), copied byte for byte. */
const vector = (name: string) => new Blob([new Uint8Array(readFileSync(new URL(`../fixtures/eh3d/${name}.eh3d`, import.meta.url)))]);

describe("the integrity of an .eh3d file", () => {
  // what each file gives is what `vectors/vectors.json` of the specification says, without any key
  it.each([
    "minimal",
    "attachments",
    "unknown-branch-and-extension",
    "newer-minor",
    "two-branches",
    "meta-and-documents",
    "origin-report",
    "encrypted-branch",
    "unknown-members",
    "newer-document-kind-and-language",
    "translation-without-lang",
    "attachments-without-schema",
    "sealed",
    "comment-with-a-second-directory",
  ])("opens %s without a warning", async (name) => {
    await expect(openProject(vector(`valid-${name}`))).resolves.toMatchObject({ findings: [], signed: [] });
  });

  it.each([
    ["valid-stale-reference", 19, "cad"],
    ["invalid-branch-record-missing", 15, "cnc"],
    ["invalid-branch-hash", 16, "cnc"],
    ["invalid-branch-folder", 15, "cnc"],
    ["invalid-not-in-index", 15, "cnc"],
    ["invalid-dangling-reference", 18, "cad"],
    ["invalid-branch-schema", 24, "cnc"],
    ["invalid-bad-meta", 15, "common"],
    ["invalid-bad-document-index", 15, "docs/project"],
    ["invalid-plain-text-title", 15, "docs/project"],
    ["invalid-attachments-without-index", 15, "attachments"],
    ["invalid-bad-origin-report", 15, "pcb"],
    ["invalid-translation-same-language", 15, "docs/project"],
    ["invalid-translation-of-itself", 15, "docs/project"],
    ["invalid-attachments-newer-schema", 15, "attachments"],
    ["invalid-danger-not-a-text", 15, "attachments"],
    ["invalid-branch-schema-not-integer", 15, "cnc"],
    ["invalid-reference-negative-version", 15, "cnc"],
    ["invalid-meta-tags-not-a-list", 15, "common"],
    ["invalid-meta-revision-not-text", 15, "common"],
    ["invalid-meta-schema-not-integer", 15, "common"],
    ["invalid-meta-bad-license", 15, "common"],
    ["invalid-meta-bad-url", 15, "common"],
    ["invalid-document-kind-empty", 15, "docs/project"],
    ["invalid-component-not-an-object", 15, "attachments"],
    ["invalid-component-two-names", 15, "attachments"],
    ["invalid-attachment-inside-bad-url", 15, "attachments"],
    ["invalid-attachment-url-with-user", 15, "attachments"],
    ["invalid-report-reason-not-text", 15, "pcb"],
  ] as const)("opens %s with its warning", async (name, code, branch) => {
    await expect(openProject(vector(name))).resolves.toMatchObject({ findings: [{ code, branch }] });
  });

  it("tells the signatures it cannot check without judging them", async () => {
    const p = await openProject(vector("valid-signed"));
    expect(p.findings).toEqual([]);
    expect(p.signed).toContain(null);
    expect(p.signed.length).toBeGreaterThan(1);
  });

  it.each(["valid-signed-newer-members", "valid-unknown-signature-algorithm"])("opens %s and tells its signature", async (name) => {
    const p = await openProject(vector(name));
    expect(p.findings).toEqual([]);
    expect(p.signed.length).toBeGreaterThan(0);
  });

  it.each([
    ["no-integrity", "integrity", 10],
    ["local-name-mismatch", "damaged", 7],
    ["integrity-too-large", "too_large", 11],
    ["branch-record-too-large", "too_large", 11],
    ["optional-record-too-large", "too_large", 11],
    ["audit-log-too-large", "too_large", 11],
    ["empty-id", "damaged", 15],
    ["long-id", "damaged", 15],
    ["empty-name", "damaged", 15],
    ["wrong-digest", "integrity", 10],
    ["unlisted-entry", "integrity", 10],
    ["crc-mismatch", "damaged", 7],
    ["size-mismatch", "damaged", 7],
    ["truncated", "damaged", 7],
    ["data-after-end", "damaged", 7],
    ["duplicate-name", "damaged", 2],
    ["too-large", "too_large", 11],
    ["too-many-entries", "too_large", 11],
    ["newer-major", "unsupported", 13],
    ["newer-schema", "unsupported", 13],
    ["newer-container", "unsupported", 13],
    ["project-not-json", "damaged", 15],
    ["bad-format-version", "damaged", 15],
    ["no-project-json", "not_zip", 9],
    ["outside-roots", "entry", 9],
    ["backslash", "entry", 1],
    ["parent-path", "entry", 1],
    ["reserved-name", "entry", 1],
    ["trailing-dot", "entry", 1],
    ["name-without-utf8-flag", "entry", 1],
    ["flags", "entry", 8],
    ["stored-method", "entry", 6],
    ["zip-encryption", "entry", 6],
    ["symbolic-link", "entry", 3],
    ["directory-entry", "entry", 4],
    ["zip64-extra", "entry", 5],
    ["integrity-size-not-integer", "integrity", 10],
    ["schema-not-integer", "damaged", 15],
    ["created-not-text", "damaged", 15],
  ] as const)("refuses %s", async (name, problem, code) => {
    await expect(openProject(vector(`invalid-${name}`))).rejects.toMatchObject({ problem, code });
  });

  it("hashes like the platform, in any cut of pieces", () => {
    const data = new Uint8Array(1000).map((_, i) => (i * 31 + 7) & 0xff);
    for (const length of [0, 1, 55, 56, 63, 64, 65, 127, 128, 1000]) {
      for (const cut of [1, 13, 64, 1000]) {
        const hash = new Sha256();
        let crc = 0;
        for (let at = 0; at < length; at += cut) {
          const piece = data.subarray(at, Math.min(at + cut, length));
          hash.update(piece);
          crc = crc32(piece, crc);
        }
        expect(hash.hex()).toBe(createHash("sha256").update(data.subarray(0, length)).digest("hex"));
        expect(crc).toBe(nodeCrc32(data.subarray(0, length)));
      }
    }
  });
});
