// =============================================================================
// EH3D-STUDIO - src/components/ProofGate.tsx
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
/* The server asks a person for the password of their login (and a code of the second step) before it makes or widens a way into an account, and before a switch of security is
 * lowered (docs/AUTH.md of EH3D-SERVER). A page asks `useProofGate` for it: the fields are shown, what is typed goes with that one request and is kept nowhere. A wrong password or
 * a used code leaves the question open. A login made with the token of a program has no password to type: its request goes as it is and the server decides. GPL-3.0-or-later. */
import { useState } from "react";
import type { ReactNode } from "react";
import { useApp } from "../context";
import { ApiError } from "../api";
import { AccountProofAsk } from "./AccountProofAsk";
import type { AccountProof, Role } from "../types";

/** The refusals that only mean "type it again": the question stays. */
const AGAIN = new Set(["account_password_required", "account_code_required", "wrong_password", "totp_invalid", "totp_used", "throttled"]);

/** Whether what was typed for the person of the login has to be typed again. */
export function typeAgain(e: unknown): boolean {
  return e instanceof ApiError && AGAIN.has(e.code);
}

/** Whether the server refused because it wants the person of the login again. */
export function asksForPerson(e: unknown): boolean {
  return e instanceof ApiError && (e.code === "account_password_required" || e.code === "account_code_required");
}

const RANK: Record<Role, number> = { viewer: 0, operator: 1, admin: 2 };

/** Whether a change of an account opens or widens a way in (a password, a user enabled, a higher role); lowering and disabling ask nothing. */
export function widensAccount(before: { role: Role; disabled: boolean }, change: { role?: Role; password?: string; disabled?: boolean }): boolean {
  return change.password !== undefined || (change.disabled === false && before.disabled) || (change.role !== undefined && RANK[change.role] > RANK[before.role]);
}

export interface ProofRequest {
  /** What is about to happen, as the page writes it. */
  what: string;
  warning: string;
  send: (proof?: AccountProof) => Promise<unknown>;
  done: () => void;
  /** Another refusal than the ones that ask again; by default it is said. */
  failed?: (e: unknown) => void;
}

export function useProofGate(): { ask: (r: ProofRequest) => void; question: ReactNode; open: boolean } {
  const { session, t, err, say } = useApp();
  const [pending, setPending] = useState<ProofRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<unknown>(null);

  const run = async (r: ProofRequest, proof?: AccountProof) => {
    setBusy(true);
    setRefused(null);
    try {
      await r.send(proof);
      setPending(null);
      r.done();
    } catch (e) {
      if (proof && typeAgain(e)) setRefused(e);
      else {
        setPending(null);
        if (r.failed) r.failed(e);
        else say(err(e), "error");
      }
    } finally {
      setBusy(false);
    }
  };

  return {
    open: pending !== null,
    ask: (r) => {
      setRefused(null);
      if (session.is_token) void run(r);
      else setPending(r);
    },
    question: pending && (
      <div data-proof-gate>
        {refused !== null && (
          <p className="error" role="alert">
            {err(refused)}
          </p>
        )}
        <AccountProofAsk
          what={pending.what}
          warning={pending.warning || t("ap_hint")}
          busy={busy}
          onSend={(proof) => void run(pending, proof)}
          onCancel={() => setPending(null)}
        />
      </div>
    ),
  };
}
