/* EH3D-STUDIO - tests of the key of the station this computer is, and of the sign-in that sends it.
 * Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
 * GPL-3.0-or-later - see LICENSE
 */
import { describe, expect, it } from "vitest";
import { Api } from "./api";
import { STATION_KEY, clearStationKey, looksLikeStationKey, readStationKey, saveStationKey } from "./stationkey";
import type { TokenStore } from "./tokenstore";

function memory(): TokenStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const KEY = "eh3dst_0123456789abcdefABCDEF";

describe("the key of the station", () => {
  it("keeps only what looks like a key of a station and forgets it", () => {
    const s = memory();
    expect(looksLikeStationKey(KEY)).toBe(true);
    expect(looksLikeStationKey("eh3dst_short")).toBe(false);
    expect(looksLikeStationKey("eh3d_0123456789abcdef")).toBe(false);
    expect(looksLikeStationKey(`${KEY} spaces`)).toBe(false);
    expect(saveStationKey("not a key", s)).toBe(false);
    expect(readStationKey(s)).toBeNull();
    expect(saveStationKey(` ${KEY} `, s)).toBe(true);
    expect(s.data.get(STATION_KEY)).toBe(KEY);
    expect(readStationKey(s)).toBe(KEY);
    clearStationKey(s);
    expect(readStationKey(s)).toBeNull();
    // a browser that keeps nothing is not an error
    expect(saveStationKey(KEY, null)).toBe(false);
    expect(readStationKey(null)).toBeNull();
  });

  it("goes with the sign-in when this computer is a station, and not otherwise", async () => {
    const bodies: unknown[] = [];
    const fetcher = async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response(JSON.stringify({ token: "t", name: "ana", role: "operator", expires_s: 60 }), { status: 200 });
    };
    const api = new Api(null, fetcher);
    const s = memory();
    api.stationKey = () => readStationKey(s);
    await api.login("ana", "pass phrase");
    expect(bodies[0]).toEqual({ name: "ana", password: "pass phrase", app: "studio" });
    saveStationKey(KEY, s);
    await api.login("ana", "pass phrase");
    expect(bodies[1]).toEqual({ name: "ana", password: "pass phrase", app: "studio", station_key: KEY });
    // without a browser store (the tests run without one) nothing is sent
    expect(new Api(null, fetcher).stationKey()).toBeNull();
  });
});
