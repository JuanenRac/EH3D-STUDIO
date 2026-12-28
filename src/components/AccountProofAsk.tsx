// =============================================================================
// EH3D-STUDIO - src/components/AccountProofAsk.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The question of a switch of the policy that the server changes only after asking again for the person of the login (the encrypted backups). GPL-3.0-or-later. */
import { useState } from "react";
import { useApp } from "../context";
import { AccountProofFields, NO_PROOF, proofReady, useSecondStep } from "./AccountProof";
import type { AccountProof } from "../types";

export function AccountProofAsk({ what, warning, busy, onSend, onCancel }: { what: string; warning: string; busy?: boolean; onSend: (p: AccountProof) => void; onCancel: () => void }) {
  const { t } = useApp();
  const [proof, setProof] = useState(NO_PROOF);
  const secondStep = useSecondStep();
  return (
    <div role="alert" className="warn">
      <p>
        {warning} <code>{what}</code>
      </p>
      <AccountProofFields value={proof} onChange={setProof} secondStep={secondStep} />
      <button
        disabled={busy || !proofReady(proof, secondStep)}
        onClick={() => {
          const sent = proof;
          setProof(NO_PROOF);
          onSend(sent);
        }}
      >
        {t("act_confirm")}
      </button>{" "}
      <button onClick={onCancel}>{t("act_cancel")}</button>
    </div>
  );
}
