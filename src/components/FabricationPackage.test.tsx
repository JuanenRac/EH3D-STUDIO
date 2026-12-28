// =============================================================================
// EH3D-STUDIO - src/components/FabricationPackage.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The package for a factory and the return of its lots against a double of the server. Nothing here has talked to a server, a factory or `eh3d-project`: the signature of the test
 * is a row of digits that the double takes. */
import { crc32, deflateRawSync } from "node:zlib";
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "../services/testkit";
import type { Handler } from "../services/testkit";
import type { Role } from "../types";
import type { FabOverview } from "../services/fabrication";
import { PackageClient, SUITE_PROFILES, asksForThisProject, exportBody, keyIdOf, publicKeyOf, signedFor, takenByProfile } from "../services/fabricationpackage";
import type { Prepared, SourceWord } from "../services/fabricationpackage";
import { FabricationPackage } from "./FabricationPackage";
import { FabricationReturn } from "./FabricationReturn";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const IDS = ["common", "manufacturing", "pcb", "pnp", "assembly", "firmware", "test", "product", "production", "code", "cad", "docs/pcb", "docs/code", "docs/project", "attachments", "x-mine"];
const [PCB_FAB, ASSEMBLY, EMS, DEVELOPER, RETURN] = SUITE_PROFILES;
const PUB = "1f".repeat(32);
const PUB_FILE = `eh3d-ed25519-public-v1\n${PUB}\n`;
const PROJECT = "00dc6acf-ac00-7000-8000-000000000001";
const chosenBy = (p: (typeof SUITE_PROFILES)[number]) => new Set(IDS.filter((id) => takenByProfile(p, id)));
const takes = (p: (typeof SUITE_PROFILES)[number]) => IDS.filter((id) => takenByProfile(p, id));

describe("what each profile takes", () => {
  it("takes its branches and their documentation, and never attachments, project documents or x- folders by itself", () => {
    expect(takes(PCB_FAB)).toEqual(["manufacturing"]);
    expect(takes(ASSEMBLY)).toEqual(["manufacturing", "pnp", "assembly"]);
    expect(takes(EMS)).toEqual(["manufacturing", "pcb", "pnp", "assembly", "firmware", "test", "product", "docs/pcb"]);
    expect(takes(RETURN)).toEqual(["production"]);
    for (const left of ["attachments", "docs/project", "x-mine"]) expect(takenByProfile(DEVELOPER, left)).toBe(false);
    expect(takenByProfile(DEVELOPER, "code")).toBe(true);
  });

  it("leaves the sources out unless their box is ticked, whatever the profile says", () => {
    const none = new Set<SourceWord>();
    for (const p of SUITE_PROFILES) {
      const body = exportBody(p, IDS, chosenBy(p), none, "");
      expect(body.mark).toEqual([]);
      expect(body.exclude).toEqual(expect.arrayContaining(["code", "cad"]));
      expect(body.include).not.toContain("code");
    }
    const marked = exportBody(EMS, IDS, chosenBy(EMS), new Set<SourceWord>(["code", "origin"]), " B2 ");
    expect(marked).toEqual({ profile: "ems", include: [], exclude: ["cad"], mark: ["code", "origin"], revision: "B2" });
  });

  it("sends what the person changed as additions and removals", () => {
    const chosen = chosenBy(PCB_FAB);
    chosen.delete("manufacturing");
    chosen.add("attachments");
    expect(exportBody(PCB_FAB, IDS, chosen, new Set(), "")).toMatchObject({ profile: "pcb-fab", include: ["attachments"], exclude: ["manufacturing", "code", "cad"] });
  });
});

describe("what Studio refuses by itself", () => {
  it("takes a public key file and refuses a secret one", () => {
    expect(publicKeyOf(PUB_FILE)).toBe(PUB);
    expect(publicKeyOf(`eh3d-ed25519-secret-v1\n${PUB}\n`)).toBe("secret");
    expect(publicKeyOf("eh3d-ed25519-locked-v1\nm=1\n")).toBe("secret");
    for (const other of [PUB, "eh3d-ed25519-public-v1\n12", "", `x\n${PUB}`]) expect(publicKeyOf(other)).toBeNull();
    expect(keyIdOf(PUB)).toMatch(/^ed25519:[0-9a-f]{32}$/);
  });

  it("offers to sign only the record of this project for this key", () => {
    const good: Prepared = prepared(PROJECT);
    expect(asksForThisProject(good, PROJECT, PUB)).toBe(true);
    expect(asksForThisProject(good, "another", PUB)).toBe(false);
    expect(asksForThisProject(good, PROJECT, "2e".repeat(32))).toBe(false);
    expect(asksForThisProject({ ...good, to_sign: btoa("anything else") }, PROJECT, PUB)).toBe(false);
  });

  it("takes only the signature of this export", () => {
    const signature = "a".repeat(128);
    expect(signedFor(JSON.stringify({ export_id: "x-1", signature }), "x-1")).toEqual({ export_id: "x-1", signature });
    expect(signedFor(JSON.stringify({ export_id: "x-2", signature }), "x-1")).toBeNull();
    expect(signedFor(JSON.stringify({ export_id: "x-1", signature: "ab" }), "x-1")).toBeNull();
    expect(signedFor("not json", "x-1")).toBeNull();
  });
});

function prepared(project: string): Prepared {
  return {
    export_id: "x-1",
    algorithm: "ed25519",
    key_id: keyIdOf(PUB),
    to_sign: btoa(`eh3d-project-signature-v1\n{"id":"${project}"}`),
    expires_s: 600,
    files: [{ name: "pcb/board.json", size: 10 }],
    left_out: ["code"],
    warnings: [],
  };
}

let root: Root | null = null;
let box: HTMLElement;

beforeEach(() => {
  box = document.createElement("div");
  document.body.appendChild(box);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  box.remove();
});

const settle = async () => {
  for (let i = 0; i < 8; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
};

const BASE = "/apps/pcb/projects/p-1/fabrication";
const overview = (more: Partial<FabOverview> = {}): FabOverview => ({
  file: "product.eh3d",
  tag: "a".repeat(64),
  project_id: PROJECT,
  name: "p",
  signed: false,
  findings: [],
  branches: ["common", "pcb", "manufacturing", "code"].map((id) => ({ id, files: 1, bytes: 1, encrypted: false, sealed: false })),
  ...more,
});

async function show(make: (client: PackageClient) => ReactNode, routes: Record<string, Handler>, role: Role = "admin") {
  const server = fakeServer(routes);
  const services = makeServices(server.fetcher, role);
  const said: string[] = [];
  root = createRoot(box);
  await act(async () => {
    root!.render(
      <Providers app={{ ...makeApp(role), say: (m: string) => void said.push(m) }} services={services}>
        {make(new PackageClient(services.http, "pcb", "p-1"))}
      </Providers>,
    );
  });
  await settle();
  return { ...server, said };
}

const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === label)!;
const click = async (b: HTMLElement) => {
  await act(async () => b.click());
  await settle();
};
const give = async (label: string, file: File) => {
  const input = box.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  await act(async () => {
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle();
};
const textFile = (text: string, name: string) => new File([text], name);

describe("the package for a factory", () => {
  const routes = (more: Record<string, Handler> = {}): Record<string, Handler> => ({
    [`POST ${BASE}/export/plan`]: () => ({ files: [{ name: "pcb/board.json", size: 10 }], left_out: ["code"], warnings: ["copyleft licence: lib 1 (GPL-3.0)"] }),
    [`POST ${BASE}/export/prepare`]: () => prepared(PROJECT),
    ...more,
  });
  const toPrepare = async () => {
    await click(button("See what leaves"));
    await click(box.querySelector<HTMLInputElement>('input[data-fabrication="read"]')!);
    await give("Your public key (.pub file)", textFile(PUB_FILE, "owner.key.pub"));
    await click(button("Prepare for signing"));
  };

  it("downloads nothing without a signature of this export", async () => {
    const server = await show((c) => <FabricationPackage client={c} file="product.eh3d" overview={overview()} canWrite admin />, routes({ [`POST ${BASE}/export/sign`]: () => new Response("PK") }));
    await click(button("See what leaves"));
    expect(box.textContent).toContain("pcb/board.json");
    expect(box.textContent).toContain("Copyleft notice");
    // nothing is prepared before the list is read
    expect(button("Prepare for signing")).toBeUndefined();
    await click(box.querySelector<HTMLInputElement>('input[data-fabrication="read"]')!);
    await give("Your public key (.pub file)", textFile(PUB_FILE, "owner.key.pub"));
    await click(button("Prepare for signing"));
    expect(box.textContent).toContain("eh3d-project sign-request prepare.json --key owner.key --source product.eh3d --out sign.json");
    expect(button("Download the signed package").disabled).toBe(true);
    await give("Signature (sign.json)", textFile(JSON.stringify({ export_id: "x-other", signature: "a".repeat(128) }), "sign.json"));
    expect(button("Download the signed package").disabled).toBe(true);
    expect(server.said).toContain("That file is not the signature of this request.");
    expect(server.calls.some((c) => c.path.endsWith("/export/sign"))).toBe(false);
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => undefined;
    try {
      await give("Signature (sign.json)", textFile(JSON.stringify({ export_id: "x-1", signature: "a".repeat(128) }), "sign.json"));
      await click(button("Download the signed package"));
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
    }
    expect(server.calls.find((c) => c.path.endsWith("/export/sign"))!.body).toEqual({ export_id: "x-1", signature: "a".repeat(128) });
    expect(server.calls.find((c) => c.path.endsWith("/export/prepare"))!.body).toMatchObject({ profile: "ems", mark: [], exclude: ["code"], public_key: PUB });
  });

  it("never sends a secret key, nor offers to sign another project", async () => {
    const server = await show((c) => <FabricationPackage client={c} file="product.eh3d" overview={overview()} canWrite admin />, routes({ [`POST ${BASE}/export/prepare`]: () => prepared("another-project") }));
    await click(button("See what leaves"));
    await click(box.querySelector<HTMLInputElement>('input[data-fabrication="read"]')!);
    await give("Your public key (.pub file)", textFile(`eh3d-ed25519-secret-v1\n${PUB}\n`, "owner.key"));
    expect(button("Prepare for signing").disabled).toBe(true);
    await give("Your public key (.pub file)", textFile(PUB_FILE, "owner.key.pub"));
    await click(button("Prepare for signing"));
    expect(button("Download the signed package")).toBeUndefined();
    expect(server.said.some((m) => m.startsWith("What the server asks to sign is not"))).toBe(true);
  });

  it("offers the sources only to an administrator", async () => {
    await show((c) => <FabricationPackage client={c} file="product.eh3d" overview={overview()} canWrite admin={false} />, routes(), "operator");
    expect(box.querySelector("[data-source]")).toBeNull();
    expect([...box.querySelectorAll("option")].map((o) => o.value)).not.toContain("developer");
    expect(toPrepare).toBeTypeOf("function");
  });
});

/** A `.eh3d` file that holds only its `project.json`, enough for the identifier to be read. */
function returned(id: string): File {
  const name = Buffer.from("project.json");
  const data = Buffer.from(JSON.stringify({ id }));
  const packed = deflateRawSync(data);
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0);
  head.writeUInt16LE(8, 8);
  head.writeUInt32LE(crc32(data), 14);
  head.writeUInt32LE(packed.length, 18);
  head.writeUInt32LE(data.length, 22);
  head.writeUInt16LE(name.length, 26);
  const dir = Buffer.alloc(46);
  dir.writeUInt32LE(0x02014b50, 0);
  dir.writeUInt16LE(8, 10);
  dir.writeUInt32LE(crc32(data), 16);
  dir.writeUInt32LE(packed.length, 20);
  dir.writeUInt32LE(data.length, 24);
  dir.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(dir.length + name.length, 12);
  end.writeUInt32LE(head.length + name.length + packed.length, 16);
  return new File([new Uint8Array(Buffer.concat([head, name, packed, dir, name, end]))], "back.eh3d");
}

describe("the return of a factory", () => {
  const lot = { lot: "lot-1", units: 2, failed: 1, notes: [], signature: "valid", present: false, conflict: false };
  const routes = (verified: boolean, more: Partial<typeof lot> = {}): Record<string, Handler> => ({
    [`POST ${BASE}/results/inspect`]: () => ({ tag: "b".repeat(64), lots: [{ ...lot, ...more }], verified, note_warning: null }),
    [`POST ${BASE}/results`]: () => ({ tag: "c".repeat(64), lots: [lot], verified, note_warning: null }),
  });
  const card = (branches = overview().branches) => (c: PackageClient) => <FabricationReturn client={c} file="product.eh3d" overview={overview({ branches })} canWrite onImported={() => undefined} />;
  const give2 = async (id: string) => {
    await give("File of the factory (.eh3d)", returned(id));
    await give("Public key of the factory (.pub)", textFile(PUB_FILE, "factory.pub"));
  };

  it("sends the key with the check and the import, and never asks to take unsigned results", async () => {
    const server = await show(card(), routes(true, { conflict: true }));
    await give2(PROJECT);
    await click(button("Check the return"));
    expect(button("Import the lots").disabled).toBe(true);
    await click(box.querySelector<HTMLInputElement>('input[data-fabrication="replace"]')!);
    await click(button("Import the lots"));
    const posts = server.calls.filter((c) => c.method === "POST");
    expect(posts.map((c) => [c.query.get("pubkey"), c.query.get("accept_unsigned")])).toEqual([[PUB, null], [PUB, null]]);
    expect(posts[1].query.get("replace")).toBe("true");
    expect(posts[1].headers["if-match"]).toBe(`"${"b".repeat(64)}"`);
  });

  it("does not send the lots of another project", async () => {
    const server = await show(card(), routes(true));
    await give2("another-project");
    expect(button("Check the return").disabled).toBe(true);
    expect(server.calls).toHaveLength(0);
    expect(server.said.some((m) => m.startsWith("These results are of another project"))).toBe(true);
  });

  it("cannot import results that no signature verifies", async () => {
    await show(card(), routes(false));
    await give2(PROJECT);
    await click(button("Check the return"));
    expect(box.textContent).toContain("No signature verifies with that key");
    expect(button("Import the lots")).toBeUndefined();
  });

  it("says the refusal of the server", async () => {
    const server = await show(card(), { [`POST ${BASE}/results/inspect`]: () => refusal(422, "fabrication_results_unverified") });
    await give2(PROJECT);
    await click(button("Check the return"));
    expect(server.said.some((m) => m.startsWith("No signature of the return verifies"))).toBe(true);
  });

  it("shows each unit with its serial, what was written into it, its tests and its non-conformities", async () => {
    const units = [{ serial: "SN1", result: "fail", programmed: [{ target: "mcu", image: "app", sha256: "d".repeat(64), verified: true }], test: { plan: "t", version: 1, steps: [{ id: "rail", pass: false, value: 2.9 }] } }];
    await show(card([...overview().branches, { id: "production", files: 4, bytes: 4, encrypted: false, sealed: false }]), {
      [`GET ${BASE}/branches/production`]: () => ({ lots: { "lot-1": { record: { lot: "lot-1", quantity: 2 }, units, issues: [{ code: "solder", serial: "SN1", action: "repair" }, { code: "box", note: "dented" }] } } }),
    });
    const row = box.querySelector('tr[data-serial="SN1"]')!.textContent!;
    for (const part of ["SN1", "fail", "mcu/app", "d".repeat(16), "rail", "2.9", "solder", "repair"]) expect(row).toContain(part);
    expect(box.textContent).toContain("dented");
  });
});
