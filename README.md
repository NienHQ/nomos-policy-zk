# Nomos Policy-ZK Lab

Author sample policies → evaluate them (the "AGT" decision) → prove the evaluation in zk.
No UI, no chain. See [SPEC.md](SPEC.md) for the model. This is M1: arithmetic primitives only.

## Setup

```bash
# 1. Noir toolchain (one-time, network install)
curl -L https://raw.githubusercontent.com/noir-lang/noirup/main/install | bash && noirup
curl -L https://raw.githubusercontent.com/AztecProtocol/aztec-packages/master/barretenberg/bbup/install | bash && bbup

# 2. JS deps — PIN the prover libs to your nargo version
nargo --version                         # note the version, e.g. 1.0.0-beta.X
pnpm install
pnpm add @noir-lang/noir_js@<ver> @aztec/bb.js@<matching-ver>

# 3. Build the circuit (produces circuit/target/nomos_policy.json)
pnpm circuit:build
```

## Run

```bash
pnpm circuit:test     # in-circuit unit tests (nargo)
pnpm test             # cross-check: TS reference verdict == circuit verdict, every vector/case
pnpm prove            # same, but also generate + verify a real proof; prints size + time
```

A green `pnpm test` means the reference and the circuit agree on every case (no drift).
`pnpm prove` is where you get the *feel*: proof size and prove/verify time per decision.

## Adding policies

Drop a `vectors/<name>.json` (format in SPEC.md). The runner picks it up automatically.
You only write vectors — never touch `evaluate.ts` or `main.nr` in M1.
Agent task template: [agents/POLICY_AUTHOR_TASK.md](agents/POLICY_AUTHOR_TASK.md).
