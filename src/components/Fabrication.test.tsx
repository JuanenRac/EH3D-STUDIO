// =============================================================================
// EH3D-STUDIO - src/components/Fabrication.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* The card of fabrication and the switch of a station against a double of the server. Nothing here has talked to a factory, a chip or a real station. */
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Providers, fakeServer, makeApp, makeServices, refusal } from "../services/testkit";
import type { Handler } from "../services/testkit";
import type { Role } from "../types";
import type { Api } from "../api";
import { Fabrication } from "./Fabrication";
import { StationsCard } from "./StationsCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
  for (let i = 0; i < 4; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
};

async function show(node: ReactNode, role: Role, routes: Record<string, Handler>) {
  const server = fakeServer(routes);
  root = createRoot(box);
  await act(async () => {
    root!.render(
      <Providers app={{ ...makeApp(role), api: { totpStatus: async () => ({ enabled: false }) } as unknown as Api }} services={makeServices(server.fetcher, role)}>
        {node}
      </Providers>,
    );
  });
  await settle();
  return server;
}

const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === label)!;
const click = async (b: HTMLElement) => {
  await act(async () => b.click());
  await settle();
};

const BASE = "/apps/pcb/projects/p-1";
const TAG = "a".repeat(64);
const fuse = { kind: "fuse", name: "JTAG_OFF", value: "1" };
const VIEW = {
  branch: "firmware",
  tag: TAG,
  exists: true,
  encrypted: false,
  files: [],
  warnings: ["copyleft licence: lib 1.0 (GPL-3.0); it may require the sources to be offered"],
  record: { schema: 1, targets: [{ id: "mcu", component: { chip: "ESP32-S3" }, interface: "uart", images: [], steps: [fuse], from_the_future: 7 }] },
};

const routes = (more: Record<string, Handler> = {}): Record<string, Handler> => ({
  [`GET ${BASE}/files`]: () => ({ files: [{ name: "product.eh3d", version: 1, sha256: TAG, size: 10 }, { name: "board.brd", version: 1, sha256: TAG, size: 10 }] }),
  [`GET ${BASE}/fabrication`]: () => ({ file: "product.eh3d", tag: TAG, project_id: "x", name: "p", signed: true, findings: [], branches: [] }),
  [`GET ${BASE}/fabrication/branches/code`]: () => ({ ...VIEW, branch: "code", exists: false, record: null, warnings: [] }),
  [`GET ${BASE}/fabrication/branches/firmware`]: () => VIEW,
  ...more,
});

describe("the card of fabrication", () => {
  it("saves an irreversible step only after a person confirms it, and keeps what it does not know", async () => {
    const server = await show(<Fabrication app="pcb" project="p-1" />, "operator", routes({ [`PUT ${BASE}/fabrication/branches/firmware`]: () => ({ ...VIEW, signature_removed: true }) }));
    expect(box.textContent).toContain("The file is signed");
    await click(button("Firmware"));
    expect(box.textContent).toContain("mcu: fuse JTAG_OFF 1");
    expect(box.textContent).toContain("Copyleft notice");
    expect(button("Save the branch").disabled).toBe(true);
    const confirm = [...box.querySelectorAll("label")].find((l) => l.textContent?.includes("I have checked"))!.querySelector("input")!;
    await click(confirm);
    expect(button("Save the branch").disabled).toBe(false);
    await click(button("Save the branch"));
    const sent = server.calls.find((c) => c.method === "PUT")!;
    expect(sent.headers["if-match"]).toBe(`"${TAG}"`);
    expect(sent.body).toEqual({ record: VIEW.record, files: {}, remove: [] });
    expect(box.textContent).toContain("The signature of the file was removed");
    // nothing that builds, programs or signs was asked of the server
    expect(server.calls.filter((c) => c.method !== "GET")).toHaveLength(1);
  });

  it("keeps what was typed when somebody else changed the file", async () => {
    await show(<Fabrication app="pcb" project="p-1" />, "operator", routes({ [`PUT ${BASE}/fabrication/branches/code`]: () => refusal(412, "precondition_failed") }));
    expect(box.textContent).toContain("The file has no such branch yet");
    await click(button("Add a software project"));
    expect(button("Save the branch").disabled).toBe(true);
    const set = async (label: string, value: string) => {
      const input = box.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      await act(async () => {
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    await set("Identifier", "fw");
    await set("Name", "Firmware");
    await click(button("Save the branch"));
    expect(box.textContent).toContain("The file changed since it was read");
    expect(box.querySelector<HTMLInputElement>('input[aria-label="Identifier"]')!.value).toBe("fw");
  });

  it("edits the branches of assembly, test and product and sends their records", async () => {
    const none = (branch: string) => () => ({ ...VIEW, branch, exists: false, record: null, warnings: [] });
    const put = () => ({ ...VIEW, branch: "assembly", warnings: [], record: null });
    const server = await show(
      <Fabrication app="pcb" project="p-1" />,
      "operator",
      routes({
        [`GET ${BASE}/fabrication/branches/assembly`]: none("assembly"),
        [`GET ${BASE}/fabrication/branches/test`]: none("test"),
        [`GET ${BASE}/fabrication/branches/product`]: none("product"),
        [`PUT ${BASE}/fabrication/branches/assembly`]: put,
        [`PUT ${BASE}/fabrication/branches/test`]: put,
        [`PUT ${BASE}/fabrication/branches/product`]: put,
      }),
    );
    const set = async (label: string, value: string) => {
      const input = box.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      await act(async () => {
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    const sent = () => server.calls.filter((c) => c.method === "PUT").at(-1)!.body;

    await click(button("Assembly"));
    expect(box.textContent).not.toContain("Licence inventory");
    await click(button("Add a part"));
    await set("Identifier", "lid");
    await set("Name", "Lid");
    await set("Quantity", "4");
    await click(button("Save the branch"));
    expect(sent()).toEqual({ record: { schema: 1, parts: [{ id: "lid", name: "Lid", quantity: 4 }], steps: [] }, files: {}, remove: [] });

    await click(button("Test plan"));
    await set("Identifier of the plan", "final");
    await click(button("Add a step"));
    await set("Identifier", "rail");
    await set("Title (en)", "Rail");
    await set("Minimum", "3,2");
    await set("Maximum", "3.3V");
    expect(button("Save the branch").disabled).toBe(true);
    await set("Maximum", "3.4");
    await click(button("Save the branch"));
    expect(sent()).toEqual({ record: { schema: 1, plan: { id: "final", version: 1 }, steps: [{ id: "rail", title: { en: "Rail" }, kind: "measure", min: 3.2, max: 3.4 }] }, files: {}, remove: [] });

    await click(button("Product"));
    await click(button("Add a variant"));
    await set("Identifier", "eu");
    await set("Name (es)", "Europa");
    expect(button("Save the branch").disabled).toBe(true);
    await set("Name (en)", "Europe");
    await set("Web address of the support", "https://example.invalid");
    await click(button("Save the branch"));
    expect(sent()).toEqual({ record: { schema: 1, variants: [{ id: "eu", name: { es: "Europa", en: "Europe" } }], support: { url: "https://example.invalid" } }, files: {}, remove: [] });
  });

  it("is read only for a viewer and says when the switch of the server is off", async () => {
    await show(<Fabrication app="pcb" project="p-1" />, "viewer", routes());
    expect(box.textContent).toContain("Your role can read this but not change it.");
    expect(button("Save the branch")).toBeUndefined();
    expect(button("Make an empty file")).toBeUndefined();
    await act(async () => root!.unmount());
    root = null;
    await show(<Fabrication app="pcb" project="p-1" />, "viewer", routes({ [`GET ${BASE}/fabrication`]: () => refusal(409, "fabrication_off") }));
    expect(box.textContent).toContain("Fabrication is off on this server");
  });
});

describe("the login of a station without the code", () => {
  const station = { id: "st-1", name: "Panel", app: "hmi", created: 1, login_without_code: false };

  it("is off, switched on only after asking twice, and switched off at once", async () => {
    let on = false;
    const server = await show(<StationsCard admin />, "admin", {
      "GET /auth/stations": () => ({ stations: [{ ...station, login_without_code: on }] }),
      "PUT /auth/stations/st-1": (c) => {
        on = (c.body as { login_without_code: boolean }).login_without_code;
        return on ? {} : { closed: 2 };
      },
    });
    expect(box.textContent).toContain("Off by default");
    await click(button("Stop asking for the code"));
    expect(server.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
    await click(button("Sure?"));
    // the server asks for the person again before a station may skip the code
    expect(server.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
    const password = box.querySelector<HTMLInputElement>('input[data-proof="password"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(password, "login-password-1");
      password.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(button("Confirm"));
    await click(button("Ask for the code again"));
    expect(server.calls.filter((c) => c.method === "PUT").map((c) => c.body)).toEqual([{ login_without_code: true, account_password: "login-password-1" }, { login_without_code: false }]);
  });
});
