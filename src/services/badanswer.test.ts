// =============================================================================
// EH3D-STUDIO - src/services/badanswer.test.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
import { describe, expect, it } from "vitest";
import { Api } from "../api";
import { ServiceHttp } from "./http";

const page = async () => new Response("<html>sign in to the network</html>", { status: 200 });

describe("an answer of success that is not of the server", () => {
  it("is an error, not a success, in both clients", async () => {
    const http = new ServiceHttp(() => "t", page, { retries: 0 });
    await expect(http.json("POST", "/work/machines/l1/emergency-stop")).rejects.toMatchObject({ code: "bad_response" });
    await expect(http.jsonWithTag("GET", "/x")).rejects.toMatchObject({ code: "bad_response" });
    const api = new Api("t", page);
    await expect(api.stopAll()).rejects.toBeTruthy();
    await expect(api.cancelJob("j1")).rejects.toMatchObject({ code: "bad_response" });
  });

  it("leaves an empty body as it was", async () => {
    const empty = async () => new Response(null, { status: 204 });
    await expect(new ServiceHttp(() => "t", empty, { retries: 0 }).json("DELETE", "/x")).resolves.toBeNull();
    await expect(new Api("t", empty).cancelJob("j1")).resolves.toBeNull();
  });
});
