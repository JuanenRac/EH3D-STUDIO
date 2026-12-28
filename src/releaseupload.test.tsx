// =============================================================================
// EH3D-STUDIO - src/releaseupload.test.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
// @vitest-environment jsdom
/* A release installed from its files: which release the chosen files are and what is missing, and the card of the updates page against a server that answers from a table. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Api, ApiError } from "./api";
import { AppContext, makeErr, makeText } from "./context";
import type { AppState } from "./context";
import { UpdatesPage } from "./pages/Configure";
import { olderThan, planRelease, readRecord, requiredFiles, waitingRelease } from "./releaseupload";
import { fakeServer, json, until } from "./services/testkit";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const sheet = (repository = "JuanenRac/EH3D-STUDIO", version = "0.2.9", name = "eh3d-studio-0.2.9.tar.gz", size = 4) =>
  JSON.stringify({ format: "eh3d-release", format_version: 1, repository, version, files: [{ name, arch: "any", size, sha256: "0" }] });
const NAMES = ["eh3d-release.json", "eh3d-release.json.sig", "eh3d-studio-0.2.9.tar.gz.sha256", "eh3d-studio-0.2.9.tar.gz.sig", "eh3d-studio-0.2.9.tar.gz"];
const files = (names = NAMES) => names.map((n) => new File([n === "eh3d-release.json" ? sheet() : "data"], n));
const server = { arch: "aarch64", max_mb: 64 };

describe("the files of a release", () => {
  it("are known by the record, and only a record of the server or of Studio is one", () => {
    expect(readRecord(sheet())).toMatchObject({ component: "studio", version: "0.2.9" });
    expect(readRecord(sheet("JuanenRac/EH3D-SERVER"))?.component).toBe("server");
    for (const bad of ["", "[]", "{}", sheet("JuanenRac/EH3D-CAD"), sheet("JuanenRac/EH3D-STUDIO", "../../x")]) expect(readRecord(bad), bad).toBeNull();
  });

  it("are five, with the package of the server for its processor", () => {
    expect(requiredFiles("server", "0.3.4", "aarch64")).toEqual([
      "eh3d-release.json", "eh3d-release.json.sig", "eh3d-server-0.3.4-linux-aarch64.tar.gz.sha256", "eh3d-server-0.3.4-linux-aarch64.tar.gz.sig", "eh3d-server-0.3.4-linux-aarch64.tar.gz",
    ]);
  });

  it("say what is missing, what is not needed and what is wrong", () => {
    const record = readRecord(sheet());
    expect(planRelease(files(), record, server)).toMatchObject({ ready: true, missing: [], ignored: 0, problem: null });
    const partly = planRelease(files(["eh3d-release.json", "eh3d-studio-0.2.9.tar.gz", "notes.txt"]), record, server);
    expect(partly.ready).toBe(false);
    expect(partly.missing).toEqual(["eh3d-release.json.sig", "eh3d-studio-0.2.9.tar.gz.sha256", "eh3d-studio-0.2.9.tar.gz.sig"]);
    expect(partly.ignored).toBe(1);
    expect(planRelease(files(["eh3d-studio-0.2.9.tar.gz"]), null, server).problem).toBe("no_record");
    expect(planRelease(files(), null, server).problem).toBe("bad_record");
    expect(planRelease(files(), readRecord(sheet("JuanenRac/EH3D-SERVER")), server).problem).toBe("other_machine");
    expect(planRelease(files(), record, { arch: "aarch64", max_mb: 0 }).problem).toBe("too_big");
    expect(planRelease(files(), readRecord(sheet(undefined, undefined, undefined, 999)), server)).toMatchObject({ problem: "size_differs", ready: false });
  });

  it("that wait in the server are told with their version and what they lack", () => {
    expect(waitingRelease("studio", [], "aarch64")).toBeNull();
    expect(waitingRelease("studio", NAMES.map((name) => ({ name })), "aarch64")).toEqual({ version: "0.2.9", missing: [] });
    expect(waitingRelease("studio", [{ name: "eh3d-release.json" }], "aarch64")).toEqual({ version: null, missing: ["eh3d-release.json.sig", "eh3d-studio-VERSION.tar.gz"] });
  });

  it("of the Android app are four: the record, its signature, the APK and its hash", () => {
    const apk = "EH3D-ANDROID-CONTROL-release.apk";
    const record = readRecord(sheet("JuanenRac/EH3D-ANDROID-CONTROL", "0.2.6", apk));
    expect(record).toMatchObject({ component: "android", version: "0.2.6" });
    const names = ["eh3d-release.json", "eh3d-release.json.sig", `${apk}.sha256`, apk];
    expect(requiredFiles("android", "0.2.6", "aarch64")).toEqual(names);
    expect(planRelease(files(names), record, server)).toMatchObject({ ready: true, missing: [], problem: null });
    expect(waitingRelease("android", names.map((name) => ({ name })), "aarch64")).toEqual({ version: "", missing: [] });
    expect(waitingRelease("android", [{ name: "eh3d-release.json" }], "aarch64")).toEqual({ version: null, missing: names.slice(1) });
  });

  it("know an older version", () => {
    expect(olderThan("0.2.8", "0.2.9")).toBe(true);
    expect(olderThan("0.10.0", "0.9.9")).toBe(false);
    expect(olderThan("0.2.9", "0.2.9")).toBe(false);
    expect(olderThan("0.2.9", null)).toBe(false);
  });
});

const components = [{ id: "studio", name: "EH3D-STUDIO", installed: "0.2.8", latest: null, newer: false, url: null, published: null, notes: "" }];
const view = (upload: unknown) => ({ enabled: true, pending: false, state: "idle", message: "", log: [], percent: 0, steps: [], history: [], components, upload });
const allowed = (waiting: string[] = []) => ({ allowed: true, max_mb: 64, arch: "aarch64", files: { server: [], studio: waiting.map((name) => ({ name, size: 4 })) } });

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
/** One turn of the event loop: for what must NOT happen after a click. */
const turn = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

async function show(upload: () => unknown, refuse?: string) {
  const sent: string[] = [];
  const asked: string[] = [];
  const said: string[] = [];
  const fake = fakeServer({
    "GET /updates": () => json(view(upload())),
    "DELETE /updates/upload/studio": () => (asked.push("discard"), json({ ok: true })),
    "POST /updates/upload/apply": (call) => (asked.push(`apply ${JSON.stringify(call.body)}`), json({ ok: true })),
  });
  const api = new Api("tok", fake.fetcher, { normal: 500 });
  api.uploader = async (url, headers, body, progress) => {
    expect(headers.authorization).toBe("Bearer tok");
    progress(body.size);
    sent.push(url);
    return refuse ? { status: 409, text: JSON.stringify({ error: refuse, detail: "" }) } : { status: 200, text: "{}" };
  };
  const err = makeErr("en");
  const app: AppState = {
    api,
    session: { name: "ana", role: "admin", is_token: false },
    lang: "en",
    theme: "forge",
    refreshS: 0,
    alerts: false,
    t: makeText("en"),
    err,
    say: (m) => void said.push(m),
  };
  root = createRoot(box!);
  await act(async () => root!.render(<AppContext.Provider value={app}><UpdatesPage /></AppContext.Provider>));
  // the page has the answer of the server once it shows the installed version
  await until(() => expect(box!.textContent).toContain("0.2.8"));
  const button = (name: string) => [...box!.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement | undefined;
  const click = async (name: string) => {
    await until(() => expect(button(name)?.disabled).toBe(false));
    await act(async () => button(name)!.click());
    await turn();
  };
  const choose = async (list: File[]) => {
    const input = box!.querySelector('[data-drop="release"] input') as HTMLInputElement;
    Object.defineProperty(input, "files", { value: list, configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await turn();
  };
  const drop = async (list: File[]) => {
    const event = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: { files: list } });
    await act(async () => void box!.querySelector('[data-drop="release"]')!.dispatchEvent(event));
    await turn();
  };
  return { text: () => box!.textContent ?? "", button, click, choose, drop, sent, asked, said };
}

describe("the card of the updates page", () => {
  const t = makeText("en");

  it("is not there with a server of before, and says how to turn it on when the switch is off", async () => {
    const old = await show(() => undefined);
    expect(old.text()).not.toContain(t("up_upload_title"));
    await act(async () => root!.unmount());
    const off = await show(() => ({ ...allowed(), allowed: false }));
    await until(() => expect(off.text()).toContain("update_allow_upload"));
    expect(box!.querySelector('input[type="file"]')).toBeNull();
  });

  it("says which files are missing and uploads only when they are all there, chosen or dropped", async () => {
    const page = await show(() => allowed());
    await page.choose(files(["eh3d-release.json", "eh3d-studio-0.2.9.tar.gz"]));
    await until(() => expect(box!.querySelectorAll('li[data-missing="true"]')).toHaveLength(3));
    expect(page.text()).toContain(t("up_upload_found", { name: "EH3D-STUDIO", v: "0.2.9" }));
    expect(page.button(t("up_upload_send"))!.disabled).toBe(true);
    await page.drop(files(["eh3d-release.json.sig", "eh3d-studio-0.2.9.tar.gz.sha256", "eh3d-studio-0.2.9.tar.gz.sig"]));
    await until(() => expect(box!.querySelectorAll('li[data-missing="true"]')).toHaveLength(0));
    await page.click(t("up_upload_send"));
    await until(() => expect(page.said).toContain(t("up_upload_sent")));
    expect(page.asked).toEqual(["discard"]);
    expect(page.sent).toEqual(NAMES.map((n) => `/api/v1/updates/upload/studio/${n}`));
    expect(page.said).toContain(t("up_upload_sent"));
  });

  it("shows a refusal of the server and sends no more files", async () => {
    const page = await show(() => allowed(), "update_upload_off");
    await page.choose(files());
    await page.click(t("up_upload_send"));
    await until(() => expect(page.said).toContain(makeErr("en")(new ApiError(409, "update_upload_off", ""))));
    expect(page.sent).toHaveLength(1);
  });

  it("installs what waits in the server only after a confirmation", async () => {
    const page = await show(() => allowed(NAMES));
    await until(() => expect(page.text()).toContain(t("up_upload_waiting", { name: "EH3D-STUDIO", v: "0.2.9" })));
    const real = window.confirm;
    try {
      window.confirm = () => false;
      await page.click(t("up_upload_install", { v: "0.2.9" }));
      expect(page.asked).toEqual([]);
      window.confirm = () => true;
      await page.click(t("up_upload_install", { v: "0.2.9" }));
      await until(() => expect(page.asked).toEqual(['apply {"components":["studio"]}']));
    } finally {
      window.confirm = real;
    }
  });
});
