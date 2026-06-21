# Agent task: author a sample policy vector

You are generating ONE test vector file for the Nomos Policy-ZK lab. Read `../SPEC.md` first for the
exact verdict semantics and schema. Do not modify any code — you only write one JSON file.

## Steps

1. Pick a realistic enterprise treasury scenario (e.g. payroll runs, ad-spend agent, supplier
   payments, cross-border vendor, DAO grant payouts, trading-desk rebalancer). State it in
   `description`.
2. Choose policy params (`perTxCap`, `dailyCap`, `floor`, `escalationThreshold`, `tau`) that fit the
   scenario. Integer whole units; `tau` is `D*100`. Keep every number < 2^63.
3. Write 8–15 cases that span ALL of:
   - `EXECUTE` (typical, and one exactly at a cap boundary),
   - `BLOCK` for EACH reason: `perTxCap`, `dailyCap`, `floor`, `divergence`, `sanctions`,
   - `ESCALATE` (amount over escalation threshold but otherwise valid),
   - boundary pairs: exactly at a limit (passes) and one unit over (fails).
4. Compute `expected.verdict` yourself using the SPEC semantics. Include `blocking` on BLOCK cases.
5. Write to `vectors/<kebab-name>.json`. Validate by running `pnpm test` — every case must pass
   (reference == expectation == circuit). If a case fails, your `expected` was wrong; fix it.

## Output

A single valid `vectors/<name>.json`. Report: scenario name, # cases, and the verdict distribution.
