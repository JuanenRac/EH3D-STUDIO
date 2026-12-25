// =============================================================================
// EH3D-STUDIO - src/services/nodeversions.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The versions of the firmware of the nodes (`GET /api/v1/nodes/versions` of EH3D-SERVER), read only: there is no route that updates a node. What the server does not know
 * stays `null`, and an answer that is not this list is refused. GPL-3.0-or-later. */
import { ApiError } from "../api";
import type { ServiceHttp } from "./http";

export const NODE_KINDS = ["feeder", "head", "drill_head"] as const;
export const NODE_STATES = ["unchecked", "unknown", "behind", "current", "ahead"] as const;

export interface NodeVersion {
  kind: (typeof NODE_KINDS)[number];
  id: string;
  name: string;
  machine: string;
  version: string | null;
  expected: string | null;
  state: (typeof NODE_STATES)[number];
  notice: boolean;
}

export async function readNodeVersions(http: ServiceHttp): Promise<NodeVersion[]> {
  const body = await http.json<{ nodes?: unknown }>("GET", "/nodes/versions");
  if (!Array.isArray(body?.nodes)) throw new ApiError(200, "bad_answer", "no list of nodes");
  return body.nodes.map((raw) => {
    const n = (raw ?? {}) as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" ? v : "");
    const kind = NODE_KINDS.find((k) => k === n.kind);
    if (!kind) throw new ApiError(200, "bad_answer", "a node of an unknown kind");
    return {
      kind,
      id: text(n.id),
      name: text(n.name) || text(n.id),
      machine: text(n.machine),
      version: text(n.version) || null,
      expected: text(n.expected) || null,
      // a state this version does not know is shown as one that cannot be read, never as current
      state: NODE_STATES.find((s) => s === n.state) ?? "unknown",
      notice: n.notice === true,
    };
  });
}
