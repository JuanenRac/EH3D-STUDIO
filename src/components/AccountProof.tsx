// =============================================================================
// EH3D-STUDIO - src/components/AccountProof.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The password of the login asked again (and, for a person with the second step on, a code), before the server switches backups on, makes one or restores one. What is typed lives
 * only in the fields until the request is sent: it is kept nowhere, and a code works once. GPL-3.0-or-later. */
import { useApp, usePolled } from "../context";
import { Field } from "./ui";
import type { AccountProof } from "../types";

export const NO_PROOF: AccountProof = { password: "", code: "" };

/** Whether the second step is on for the person of this login; `null` while it is not known (the field of the code is then offered and may stay empty). */
export function useSecondStep(): boolean | null {
  const { api } = useApp();
  const { data } = usePolled(() => api.totpStatus(), 0);
  return typeof data?.enabled === "boolean" ? data.enabled : null;
}

/** Whether enough is typed to be sent. */
export function proofReady(p: AccountProof, secondStep: boolean | null): boolean {
  return p.password !== "" && (secondStep !== true || p.code.trim() !== "");
}

export function AccountProofFields({ value, onChange, secondStep }: { value: AccountProof; onChange: (p: AccountProof) => void; secondStep: boolean | null }) {
  const { t } = useApp();
  return (
    <>
      <Field label={t("ap_password")} hint={t("ap_hint")}>
        <input type="password" autoComplete="current-password" data-proof="password" value={value.password} onChange={(e) => onChange({ ...value, password: e.target.value })} />
      </Field>
      {secondStep !== false && (
        <Field label={t("tf_code")} hint={t("ap_code_hint")}>
          <input autoComplete="one-time-code" data-proof="code" value={value.code} onChange={(e) => onChange({ ...value, code: e.target.value })} />
        </Field>
      )}
    </>
  );
}
