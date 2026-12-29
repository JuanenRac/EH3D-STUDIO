// =============================================================================
// EH3D-STUDIO - src/services/nodeupdate.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The update of the firmware of the drill nodes through EH3D-SERVER (`/api/v1/node-updates`, its docs/NODE_UPDATE.md): register a node, check a signed image, confirm
 * that very image and send it. Studio never reaches a node by itself, never sends the confirmation by itself and keeps the key of a node nowhere. An answer that is not the
 * expected one is refused. A node reached over HTTPS has a certificate of its own, which a person confirms once by its fingerprint. A node is registered, an image sent and a
 * certificate confirmed only with the password of the login typed again. GPL-3.0-or-later. */
import { ApiError, accountMembers } from "../api";
import type { AccountProof } from "../types";
import type { ServiceHttp } from "./http";
import { Sha256 } from "./sha256";

/** The largest `.sig` file the server takes. */
export const MAX_SIGNATURE_BYTES = 2048;
/** The server gives the node 120 s to take the image; Studio waits longer so that the answer of the server is not lost. */
export const SEND_LIMIT_MS = 150_000;

export interface UpdateNode {
  id: string;
  name: string;
  kind: string;
  board: string;
  address: string;
  machine: string;
  scheme: NodeScheme;
  /** The confirmed fingerprint of the certificate of an HTTPS node, or "" while nobody confirmed one. */
  certificate: string;
  /** Another certificate the node showed since the confirmation, or "". */
  certificateChanged: string;
}

export type NodeScheme = "http" | "https";

export interface NodeCertificate {
  shown: string;
  confirmed: string;
}

export interface NodeUpdates {
  enabled: boolean;
  nodes: UpdateNode[];
  kinds: string[];
  boards: string[];
  maxImageBytes: number;
}

export interface NewUpdateNode {
  name: string;
  kind: string;
  board: string;
  address: string;
  machine: string;
  scheme: NodeScheme;
}

export interface NodeInfo {
  version: string;
  /** Whether the node takes updates from the server (its own setting, with the key). */
  enabled: boolean;
}

export interface CheckedImage {
  sha256: string;
  version: string;
  fromVersion: string;
  board: string;
  bytes: number;
  expiresInS: number;
}

const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const text = (v: unknown) => (typeof v === "string" ? v : "");
const words = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const path = (id: string, rest = "") => `/node-updates/${encodeURIComponent(id)}${rest}`;
const bad = (why: string): never => {
  throw new ApiError(200, "bad_answer", why);
};

function nodeOf(raw: unknown): UpdateNode {
  const n = obj(raw);
  const id = text(n.id);
  if (!id) return bad("a node with no id");
  return {
    id,
    name: text(n.name) || id,
    kind: text(n.kind),
    board: text(n.board),
    address: text(n.address),
    machine: text(n.machine),
    scheme: n.scheme === "https" ? "https" : "http",
    certificate: text(n.certificate_sha256),
    certificateChanged: text(n.certificate_changed),
  };
}

export async function readNodeUpdates(http: ServiceHttp): Promise<NodeUpdates> {
  const body = obj(await http.json<unknown>("GET", "/node-updates"));
  if (!Array.isArray(body.nodes)) return bad("no list of nodes");
  return {
    // anything that is not a clear yes keeps the screen hidden
    enabled: body.enabled === true,
    nodes: body.nodes.map(nodeOf),
    kinds: words(body.kinds),
    boards: words(body.boards),
    maxImageBytes: typeof body.max_image_bytes === "number" ? body.max_image_bytes : 0,
  };
}

/** Registers a node. The key is in this answer and in no other one. */
export async function registerNode(http: ServiceHttp, node: NewUpdateNode, proof?: AccountProof): Promise<{ node: UpdateNode; key: string }> {
  const body = obj(await http.json<unknown>("POST", "/node-updates", { json: { ...node, ...accountMembers(proof) } }));
  const key = text(body.key);
  if (!key) return bad("no key");
  return { node: nodeOf(body.node), key };
}

export async function revokeNode(http: ServiceHttp, id: string): Promise<void> {
  await http.json<unknown>("DELETE", path(id));
}

export async function askNode(http: ServiceHttp, id: string): Promise<NodeInfo> {
  const body = obj(await http.json<unknown>("GET", path(id, "/info"), { retries: 0 }));
  const version = text(body.version);
  if (!version) return bad("no version");
  return { version, enabled: body.enabled === true };
}

/** The certificate the node shows now (only the TLS handshake is made) and the confirmed one. */
export async function readCertificate(http: ServiceHttp, id: string): Promise<NodeCertificate> {
  const body = obj(await http.json<unknown>("GET", path(id, "/certificate"), { retries: 0 }));
  const shown = text(body.shown_sha256);
  if (!shown) return bad("no fingerprint");
  return { shown, confirmed: text(body.certificate_sha256) };
}

/** Keeps the fingerprint a person compared with the one of the panel of the node. */
export async function confirmCertificate(http: ServiceHttp, id: string, sha256: string, proof?: AccountProof): Promise<void> {
  await http.json<unknown>("POST", path(id, "/certificate"), { json: { sha256, confirm: true, ...accountMembers(proof) } });
}

export function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
}

/** Sends the image and its signature to the server to be checked; nothing is written on the node. The hash the server answers must be the one of the bytes sent. */
export async function checkImage(http: ServiceHttp, id: string, image: Uint8Array, signature: string): Promise<CheckedImage> {
  const body = obj(await http.json<unknown>("POST", path(id, "/image"), { json: { image: base64(image), signature }, transfer: true }));
  const hash = new Sha256();
  hash.update(image);
  const sha256 = text(body.sha256);
  if (sha256 !== hash.hex()) return bad("the hash of the server is not the one of the file");
  const version = text(body.version);
  if (!version) return bad("no version");
  return {
    sha256,
    version,
    fromVersion: text(body.from_version),
    board: text(body.board),
    bytes: image.length,
    expiresInS: typeof body.expires_in_s === "number" ? body.expires_in_s : 600,
  };
}

/** The confirmation of the person: the server writes this very image on the node, which restarts. */
export async function sendImage(http: ServiceHttp, id: string, sha256: string, proof?: AccountProof): Promise<void> {
  const body = obj(await http.json<unknown>("POST", path(id, "/send"), { json: { sha256, confirm: true, ...accountMembers(proof) }, limitMs: SEND_LIMIT_MS }));
  if (body.ok !== true) return bad("the server did not say the image was taken");
}
