// =============================================================================
// EH3D-STUDIO - src/components/NodeVersions.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The firmware version of each node the server reaches, next to the version it expects. Read only: a node is updated at its own panel, so there is no button for it.
 * A server without the route shows no card. GPL-3.0-or-later. */
import { useApp, usePolled } from "../context";
import { useServices } from "../services/context";
import { ApiError } from "../api";
import { readNodeVersions } from "../services/nodeversions";
import type { NodeVersion } from "../services/nodeversions";
import { Badge, Card, Empty } from "./ui";

const TONE = { unchecked: "dim", unknown: "wait", behind: "bad", current: "ok", ahead: "run" } as const;

export function NodeVersionsCard() {
  const sv = useServices();
  return sv.allowed("machines.view") ? <List /> : null;
}

function List() {
  const { t, err, refreshS } = useApp();
  const sv = useServices();
  const read = usePolled(() => readNodeVersions(sv.http), refreshS);
  const failed = read.error instanceof ApiError ? read.error : null;
  if (failed?.status === 404) return null;
  if (read.error) {
    return (
      <Card title={t("nv_title")}>
        <Empty>{err(read.error)}</Empty>
      </Card>
    );
  }
  if (!read.data) return null;
  const notices = read.data.filter((n) => n.notice).length;
  return (
    <Card title={t("nv_title")} actions={<button onClick={read.reload}>{t("act_refresh")}</button>}>
      {notices > 0 && <p role="alert">{t("nv_notice", { n: notices })}</p>}
      {read.data.length === 0 ? <Empty>{t("nv_empty")}</Empty> : <ul>{read.data.map((n) => <Line key={`${n.kind}-${n.id}`} node={n} />)}</ul>}
      <p>{t("nv_update")}</p>
    </Card>
  );
}

function Line({ node }: { node: NodeVersion }) {
  const { t } = useApp();
  const none = t("nv_none");
  return (
    <li>
      <strong>{node.name}</strong> ({t(`nv_kind_${node.kind}`)}): {t("nv_line", { version: node.version ?? none, expected: node.expected ?? none })}{" "}
      <Badge tone={TONE[node.state]}>{t(`nv_st_${node.state}`)}</Badge>
      {node.notice && <span> {t("nv_look")}</span>}
    </li>
  );
}
