// =============================================================================
// EH3D-STUDIO - src/services/nodeupdate.pages.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The card of the firmware update of the nodes against a server that answers from a table of routes (a double: no real server, node or image). */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BACK_EVERY_MS, BACK_TRIES, NodeUpdateCard } from "../components/NodeUpdate";
import { LANGS, errorText } from "../i18n";
import { ApiError } from "../api";
import type { Role } from "../types";
import type { Api } from "../api";
import { base64 } from "./nodeupdate";
import { Sha256 } from "./sha256";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "./testkit";
import type { Handler } from "./testkit";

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
  vi.useRealTimers();
});

const IMAGE = new Uint8Array([0xe9, 1, 2, 3, 4, 5, 6, 7]);
const SIGNATURE = "not a real signature";
const KEY = "ab".repeat(32);

const hash = () => {
  const h = new Sha256();
  h.update(IMAGE);
  return h.hex();
};

const node = { id: "bungard-1", name: "Drill one", kind: "bungard", board: "s3-eth", address: "192.0.2.10:80", machine: "cnc-1", added_by: "ana", added_at: 1 };
const list = (enabled: boolean, nodes: unknown[] = [node]) => ({ enabled, nodes, kinds: ["bungard", "aux"], boards: ["s3-eth", "s3-wifi", "p4-eth"], max_image_bytes: 8 * 1024 * 1024, evidence: "simulator" });
const checked = () => ({ node: node.id, sha256: hash(), version: "0.2.0", from_version: "0.1.0", board: "s3-eth", bytes: IMAGE.length, expires_in_s: 600 });
const info = (version: string, enabled = true) => ({ node, version, board: "s3-eth", product: "eh3d_node_bungard", enabled });

function routes(more: Record<string, Handler> = {}): Record<string, Handler> {
  return {
    "GET /node-updates": () => list(true),
    "GET /machines": () => [{ id: "cnc-1", name: "Bungard" }],
    "POST /node-updates/bungard-1/image": () => checked(),
    "POST /node-updates/bungard-1/send": () => ({ ok: true, node: node.id, from_version: "0.1.0", version: "0.2.0", state: "restarting" }),
    "GET /node-updates/bungard-1/info": () => info("0.2.0"),
    ...more,
  };
}

async function settle() {
  for (let i = 0; i < 12; i++) {
    await act(async () => {
      if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(0);
      else await new Promise((r) => setTimeout(r, 0));
    });
  }
}

async function show(table: Record<string, Handler>, role: Role = "admin", isToken = false) {
  const server = fakeServer(table);
  const app = makeApp(role);
  app.api = { totpStatus: async () => ({ enabled: false }) } as unknown as Api;
  app.session = { ...app.session, is_token: isToken };
  root = createRoot(box!);
  await act(async () =>
    root!.render(
      <Providers app={app} services={makeServices(server.fetcher, role)}>
        <NodeUpdateCard />
      </Providers>,
    ),
  );
  await settle();
  const text = () => box!.textContent ?? "";
  const button = (label: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent === label);
  const click = async (label: string) => {
    const b = button(label);
    expect(b, label).toBeDefined();
    await act(async () => b!.click());
    await settle();
  };
  const posts = (path: string) => server.calls.filter((c) => c.method === "POST" && c.path === path);
  return { server, text, button, click, posts };
}

async function pick(name: string, file: File) {
  const input = box!.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function fill(name: string, value: string) {
  const field = box!.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)!;
  const proto = field instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}

/** Opens the node, chooses the two files and asks the server to check them. */
async function toChecked(page: Awaited<ReturnType<typeof show>>) {
  await page.click("Update firmware");
  await pick("nu-image", new File([IMAGE], "node.bin"));
  await pick("nu-signature", new File([SIGNATURE], "node.bin.sig"));
  await page.click("Check the image (nothing is written)");
}

async function typePassword(value = "the password") {
  const input = box!.querySelector<HTMLInputElement>('input[type="password"]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** The confirmation takes the password and two separate touches. */
async function confirm(page: Awaited<ReturnType<typeof show>>) {
  await typePassword();
  await page.click("Update the node to 0.2.0");
  expect(page.posts("/node-updates/bungard-1/send")).toHaveLength(0);
  await page.click("Sure?");
}

describe("who sees the firmware update of the nodes", () => {
  it("shows nothing while the switch of the server is off", async () => {
    const page = await show(routes({ "GET /node-updates": () => list(false) }));
    expect(page.text()).toBe("");
  });

  it("shows nothing with a server without the route, or that refuses the list", async () => {
    expect((await show({})).text()).toBe("");
    await act(async () => root!.unmount());
    root = null;
    expect((await show({ "GET /node-updates": () => refusal(403, "forbidden") })).text()).toBe("");
  });

  it.each([
    ["viewer", false],
    ["operator", false],
    ["admin", true],
  ] as [Role, boolean][])("shows nothing and asks nothing as %s (token: %s)", async (role, isToken) => {
    const page = await show(routes(), role, isToken);
    expect(page.text()).toBe("");
    expect(page.server.calls).toEqual([]);
  });

  it("lists the nodes for an administrator and reaches no node by itself", async () => {
    const page = await show(routes());
    expect(page.text()).toContain("Drill one");
    expect(page.text()).toContain("Bungard");
    expect(page.server.calls.every((c) => c.method === "GET" && !c.path.endsWith("/info"))).toBe(true);
  });
});

describe("the registration of a node", () => {
  it("sends the details after a second touch and shows the key once", async () => {
    const page = await show(
      routes({
        "GET /node-updates": () => list(true, []),
        "POST /node-updates": () => new Response(JSON.stringify({ node, key: KEY }), { status: 201 }),
      }),
    );
    await page.click("Register a node");
    expect(page.button("Register and make the key")!.disabled).toBe(true);
    await fill("nu-name", " Drill one ");
    await fill("nu-address", "192.0.2.10:80");
    await fill("nu-machine", "cnc-1");
    // the password of the login is asked again before a node is registered
    expect(page.button("Register and make the key")!.disabled).toBe(true);
    await typePassword();
    await page.click("Register and make the key");
    await page.click("Sure?");
    expect(page.posts("/node-updates")[0].body).toEqual({ name: "Drill one", kind: "bungard", board: "s3-eth", address: "192.0.2.10:80", machine: "cnc-1", scheme: "http", account_password: "the password" });
    expect(box!.querySelector('[data-key="node"]')!.textContent).toBe(KEY);
    await page.click("I have pasted it: hide the key");
    expect(page.text()).not.toContain(KEY);
  });

  it("says why the server refuses it", async () => {
    for (const [status, code] of [[409, "update_node_exists"], [422, "bad_update_node"]] as const) {
      const app = await show(routes({ "POST /node-updates": () => refusal(status, code) }));
      await app.click("Register a node");
      await fill("nu-name", "x");
      await fill("nu-address", "192.0.2.11:80");
      await fill("nu-machine", "cnc-1");
      await typePassword();
      await app.click("Register and make the key");
      await app.click("Sure?");
      expect(app.server.calls.some((c) => c.method === "POST")).toBe(true);
      expect(box!.querySelector('[data-key="node"]')).toBeNull();
      await act(async () => root!.unmount());
      root = null;
    }
  });

  it("revokes the key of a node only after a second touch", async () => {
    const page = await show(routes({ "DELETE /node-updates/bungard-1": () => ({ ok: true }) }));
    await page.click("Revoke its key");
    expect(page.server.calls.some((c) => c.method === "DELETE")).toBe(false);
    await page.click("Sure?");
    expect(page.server.calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
  });
});

describe("the update of a node", () => {
  it("checks the image, asks for the confirmation, sends it and follows the node until it says the new version", async () => {
    let asked = 0;
    const page = await show(routes({ "GET /node-updates/bungard-1/info": () => (++asked < 3 ? refusal(502, "node_unreachable") : info("0.2.0")) }));
    await toChecked(page);
    expect(page.posts("/node-updates/bungard-1/image")[0].body).toEqual({ image: base64(IMAGE), signature: SIGNATURE });
    expect(page.text()).toContain("It would go from version 0.1.0 to 0.2.0.");
    expect(page.text()).toContain(hash());
    expect(page.posts("/node-updates/bungard-1/send")).toHaveLength(0);
    vi.useFakeTimers();
    await confirm(page);
    expect(page.posts("/node-updates/bungard-1/send")[0].body).toEqual({ sha256: hash(), confirm: true, account_password: "the password" });
    expect(box!.querySelector('[data-step="restarting"]')).not.toBeNull();
    expect(page.button("Update the node to 0.2.0")).toBeUndefined();
    for (let i = 0; i < 4; i++) {
      await act(async () => vi.advanceTimersByTimeAsync(BACK_EVERY_MS));
      await settle();
    }
    expect(page.text()).toContain("Done: the node says it runs version 0.2.0.");
    expect(page.posts("/node-updates/bungard-1/send")).toHaveLength(1);
  });

  it("does not say it is done when the node keeps saying the old version", async () => {
    const page = await show(routes({ "GET /node-updates/bungard-1/info": () => info("0.1.0") }));
    await toChecked(page);
    vi.useFakeTimers();
    await confirm(page);
    for (let i = 0; i <= BACK_TRIES; i++) {
      await act(async () => vi.advanceTimersByTimeAsync(BACK_EVERY_MS));
      await settle();
    }
    expect(box!.querySelector('[data-step="unconfirmed"]')).not.toBeNull();
    expect(page.text()).toContain("last answer: 0.1.0");
    expect(page.text()).not.toContain("Done:");
  });

  it.each([
    [409, "node_update_off"],
    [404, "unknown_update_node"],
    [422, "bad_firmware_image"],
    [422, "firmware_unsigned"],
    [422, "firmware_wrong_node"],
    [409, "firmware_not_newer"],
    [409, "machine_busy"],
    [502, "node_unreachable"],
    [409, "node_update_disabled"],
    [403, "forbidden"],
  ] as const)("offers no confirmation when the check is refused with %s %s", async (status, code) => {
    const page = await show(routes({ "POST /node-updates/bungard-1/image": () => refusal(status, code) }));
    await toChecked(page);
    expect(box!.querySelector('[data-step="checked"]')).toBeNull();
    expect(page.button("Update the node to 0.2.0")).toBeUndefined();
    expect(page.posts("/node-updates/bungard-1/send")).toHaveLength(0);
  });

  it.each([
    [409, "node_update_off"],
    [409, "confirm_required"],
    [409, "firmware_not_newer"],
    [409, "machine_busy"],
    [409, "nothing_staged"],
    [409, "node_update_disabled"],
    [502, "node_unreachable"],
    [502, "node_update_refused"],
  ] as const)("goes back to choosing when the sending is refused with %s %s, and sends once", async (status, code) => {
    const page = await show(routes({ "POST /node-updates/bungard-1/send": () => refusal(status, code) }));
    await toChecked(page);
    await confirm(page);
    expect(page.posts("/node-updates/bungard-1/send")).toHaveLength(1);
    expect(box!.querySelector("[data-step]")).toBeNull();
    expect(page.button("Check the image (nothing is written)")).toBeDefined();
  });

  it("keeps what was checked and asks again after a wrong password", async () => {
    const page = await show(routes({ "POST /node-updates/bungard-1/send": () => refusal(403, "wrong_password") }));
    await toChecked(page);
    expect(page.button("Update the node to 0.2.0")!.disabled).toBe(true);
    await confirm(page);
    expect(box!.querySelector('[data-step="checked"]')).not.toBeNull();
    expect(box!.querySelector<HTMLInputElement>('input[type="password"]')!.value).toBe("");
    expect(page.button("Update the node to 0.2.0")!.disabled).toBe(true);
  });

  it("says that the result is not known when the server does not answer the sending", async () => {
    const page = await show(
      routes({
        "POST /node-updates/bungard-1/send": () => {
          throw new TypeError("network down");
        },
      }),
    );
    await toChecked(page);
    await confirm(page);
    expect(box!.querySelector('[data-step="unsure"]')).not.toBeNull();
    expect(page.text()).toContain("it is not known whether the node was updated");
    expect(page.posts("/node-updates/bungard-1/send")).toHaveLength(1);
  });

  it("refuses an answer with the hash of another file", async () => {
    const page = await show(routes({ "POST /node-updates/bungard-1/image": () => ({ ...checked(), sha256: "0".repeat(64) }) }));
    await toChecked(page);
    expect(page.button("Update the node to 0.2.0")).toBeUndefined();
  });

  it("forgets what was checked when another file is chosen", async () => {
    const page = await show(routes());
    await toChecked(page);
    expect(page.button("Update the node to 0.2.0")).toBeDefined();
    await pick("nu-image", new File([new Uint8Array([9])], "other.bin"));
    expect(page.button("Update the node to 0.2.0")).toBeUndefined();
  });

  it("does not send an image or a signature that is too large", async () => {
    const page = await show(routes({ "GET /node-updates": () => ({ ...list(true), max_image_bytes: 4 }) }));
    await page.click("Update firmware");
    await pick("nu-image", new File([IMAGE], "node.bin"));
    await pick("nu-signature", new File(["x".repeat(3000)], "node.bin.sig"));
    expect(page.text()).toContain("not a signature file");
    expect(page.text()).toContain("larger than");
    expect(page.button("Check the image (nothing is written)")!.disabled).toBe(true);
  });

  it("asks the node its version only when told to, and says when it takes no updates", async () => {
    const page = await show(routes({ "GET /node-updates/bungard-1/info": () => info("0.1.0", false) }));
    await page.click("Update firmware");
    await page.click("Ask the node its version");
    expect(page.text()).toContain("The node runs version 0.1.0.");
    expect(page.text()).toContain("Updates are off at the node");
  });

  it("asks nothing of an HTTPS node until a person confirms its certificate with the password", async () => {
    const fingerprint = "c".repeat(64);
    let confirmed: string | null = null;
    const page = await show(
      routes({
        "GET /node-updates": () => list(true, [{ ...node, scheme: "https", certificate_sha256: confirmed, certificate_changed: null }]),
        "GET /node-updates/bungard-1/certificate": () => ({ node: node.id, shown_sha256: fingerprint, certificate_sha256: confirmed, matches: false }),
        "POST /node-updates/bungard-1/certificate": () => {
          confirmed = fingerprint;
          return { ok: true };
        },
      }),
    );
    expect(page.button("Update firmware")!.disabled).toBe(true);
    await page.click("Read the certificate of the node");
    expect(page.text()).toContain(fingerprint);
    await page.click("It is the same: confirm it");
    expect(page.posts("/node-updates/bungard-1/certificate")).toHaveLength(0);
    await typePassword();
    await page.click("Confirm");
    expect(page.posts("/node-updates/bungard-1/certificate")[0].body).toEqual({ sha256: fingerprint, confirm: true, account_password: "the password" });
    expect(page.button("Update firmware")!.disabled).toBe(false);
  });

  it("sends nothing to a node that shows another certificate, and offers no new confirmation", async () => {
    const page = await show(routes({ "GET /node-updates": () => list(true, [{ ...node, scheme: "https", certificate_sha256: "c".repeat(64), certificate_changed: "d".repeat(64) }]) }));
    expect(page.button("Update firmware")!.disabled).toBe(true);
    expect(page.button("Read the certificate of the node")).toBeUndefined();
    expect(page.text()).toContain("d".repeat(64));
  });

  it("has a sentence in every language for each refusal of these routes", () => {
    const codes = ["node_update_off", "unknown_update_node", "bad_update_node", "update_node_exists", "bad_firmware_image", "firmware_unsigned", "firmware_wrong_node", "firmware_not_newer", "node_unreachable", "node_update_disabled", "node_update_refused", "nothing_staged", "node_certificate_unconfirmed", "node_certificate_changed"];
    for (const lang of LANGS) for (const code of codes) expect(errorText(lang, new ApiError(409, code, "")), `${lang}.${code}`).not.toBe(code);
  });
});
