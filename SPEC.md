# Nomos Policy-ZK Lab — Spec v0.1

A test-only harness to **author sample policies, evaluate them, and prove the evaluation in zk** —
no UI, no on-chain, no MPC. The goal is to *get a feel* for what policies are expressible, that the
proof agrees with the decision, and what proving costs.

## The three artifacts (and the invariant that ties them)

Every policy has one **canonical form** (a JSON object). From it we derive:

| Artifact | Role | In this lab |
| --- | --- | --- |
| Reference decision | the "AGT" verdict — pure TS function `(policy, task, state) → verdict` | `src/evaluate.ts` |
| ZK circuit | re-runs the *same* logic, emits a proof, hides the policy | `circuit/src/main.nr` |
| On-chain params | `setPolicy` + Solidity verifier | **out of scope for v0.1** |

**The invariant under test:** for every `(policy, task, state)` vector, the TS reference verdict
and the circuit's verdict must be **identical**. A mismatch is a drift bug — the exact failure mode
the canonical-source design exists to prevent. The harness fails loudly on any mismatch.

## Milestones

- **M1 (this spec) — arithmetic primitives, no hashing.** Caps, velocity, floor, escalation,
  divergence threshold, sanctions flag. No Merkle, so TS and Noir agree trivially (no hash-parity
  problem). This is the fast feedback loop.
- **M2 — allowlist via Merkle membership.** Adds `recipient ∈ tree(root)`. Requires a **hash-parity
  test** first: a JS Poseidon2 that matches Noir's `std` hash on a known input, proven equal before
  any allowlist vector is trusted. Do not start M2 until that test is green.
- **M3 — on-chain.** `nargo`/`bb` generate a Solidity verifier; Foundry test verifies a proof on a
  local EVM. Then BSC testnet.

## Verdict semantics (normative — TS and circuit MUST match exactly)

Integer (whole-unit) amounts. Divergence `D` and `tau` are fixed-point scaled by 100 (so `0.30 → 30`).
All values must stay below `2^63` to avoid `u64` overflow in the circuit.

```
hardFail =  sanctionsHit
         OR amount > perTxCap
         OR dailySpent + amount > dailyCap
         OR balance < amount + floor          // rearranged to avoid underflow
         OR D > tau

verdict = BLOCK      if hardFail
        = ESCALATE   else if amount > escalationThreshold
        = EXECUTE    otherwise
```

Codes: `BLOCK=0, EXECUTE=1, ESCALATE=2`. The circuit returns only the code (it reveals the decision,
not the policy). The TS reference additionally returns `blocking` (which check tripped) for the trace;
`blocking` is not proven in M1, only the verdict.

Blocking precedence (TS, for the trace): `sanctions → perTxCap → dailyCap → floor → divergence`.
Because the circuit blocks if *any* hard check fails, the verdict agrees regardless of TS order.

## Canonical schemas

```ts
Policy = { version:1, perTxCap, dailyCap, floor, escalationThreshold, tau }   // all integer strings
State  = { dailySpent, balance }                                             // integer strings
Task   = { amount, divergence, sanctionsHit:boolean }                        // integer strings + bool
Expected = { verdict: "BLOCK"|"EXECUTE"|"ESCALATE", blocking?: string|null }
```

> Note on state: `dailySpent`/`balance` are private witness here. In production they bind to an
> on-chain state commitment (IVC); the lab omits that — flagged, not hidden.

## Vector file format (what agents produce)

One JSON file per scenario in `vectors/`:

```json
{
  "name": "supplier-payments",
  "description": "Allowlisted suppliers, $25k/tx, $250k/day, $1M floor, escalate >$50k, tau 0.30",
  "policy": { "version":1, "perTxCap":"25000", "dailyCap":"250000",
              "floor":"1000000", "escalationThreshold":"50000", "tau":"30" },
  "cases": [
    { "name":"normal pay", "task":{"amount":"10000","divergence":"12","sanctionsHit":false},
      "state":{"dailySpent":"40000","balance":"5000000"}, "expected":{"verdict":"EXECUTE"} },
    { "name":"over per-tx cap", "task":{"amount":"30000","divergence":"5","sanctionsHit":false},
      "state":{"dailySpent":"0","balance":"5000000"}, "expected":{"verdict":"BLOCK","blocking":"perTxCap"} }
  ]
}
```

## What "running it" does

`pnpm test` (see README) iterates every case in every vector file and, per case:
1. runs `evaluate()` → asserts it equals `expected.verdict` (catches a wrong hand-written expectation);
2. runs the circuit via `noir_js` → asserts circuit verdict equals the TS verdict (catches drift);
3. with `--prove`, generates + verifies a real proof and records proof size + prove/verify time.

Output is a table: vector / case / verdict / TS=circuit? / (proof ms, bytes). That table *is* the feel.

## Agent fan-out

Agents author vector files only — they never touch `evaluate.ts` or `main.nr` in M1. Each agent picks
a realistic enterprise treasury scenario, writes a `vectors/*.json` with 5–15 cases spanning
EXECUTE / BLOCK (each blocking reason) / ESCALATE and boundary values (exactly at a cap, one over).
See `agents/POLICY_AUTHOR_TASK.md`.
