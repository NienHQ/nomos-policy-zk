import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Noir } from "@noir-lang/noir_js";
import { Barretenberg, UltraHonkBackend } from "@aztec/bb.js";
import { evaluate } from "./evaluate.js";
import { VERDICT_CODE, CODE_VERDICT, VectorFile } from "./schema.js";

// NOTE: API targets Noir 1.0-beta + bb.js UltraHonk. If your installed nargo
// differs, pin @noir-lang/noir_js and @aztec/bb.js to the SAME version and
// adjust the two calls below (noir.execute / backend.generate/verifyProof).

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const PROVE = process.argv.includes("--prove");

const circuit = JSON.parse(
  readFileSync(join(root, "circuit/target/nomos_policy.json"), "utf8"),
);
const noir = new Noir(circuit);
const api = PROVE ? await Barretenberg.new() : undefined;
const backend = new UltraHonkBackend(circuit.bytecode, api);

function inputsFor(v: VectorFile, c: VectorFile["cases"][number]) {
  return {
    amount: c.task.amount,
    divergence: c.task.divergence,
    sanctions_hit: c.task.sanctionsHit ? "1" : "0",
    per_tx_cap: v.policy.perTxCap,
    daily_cap: v.policy.dailyCap,
    floor: v.policy.floor,
    escalation_threshold: v.policy.escalationThreshold,
    tau: v.policy.tau,
    daily_spent: c.state.dailySpent,
    balance: c.state.balance,
  };
}

let pass = 0;
let fail = 0;
const rows: string[] = [];

const vectorDir = join(root, "vectors");
for (const file of readdirSync(vectorDir).filter((f) => f.endsWith(".json"))) {
  const v: VectorFile = JSON.parse(readFileSync(join(vectorDir, file), "utf8"));
  for (const c of v.cases) {
    const dec = evaluate(v.policy, c.task, c.state);
    const tsCode = VERDICT_CODE[dec.verdict];

    // 1. reference vs hand-written expectation
    if (dec.verdict !== c.expected.verdict) {
      fail++;
      rows.push(`✗ ${v.name}/${c.name}  EXPECTED ${c.expected.verdict} but reference says ${dec.verdict}`);
      continue;
    }

    // 2. circuit vs reference (the drift check)
    const { returnValue } = await noir.execute(inputsFor(v, c));
    const circuitCode = Number(BigInt(returnValue as string));
    if (circuitCode !== tsCode) {
      fail++;
      rows.push(`✗ ${v.name}/${c.name}  DRIFT: ts=${dec.verdict} circuit=${CODE_VERDICT[circuitCode]}`);
      continue;
    }

    let extra = "";
    if (PROVE) {
      const t0 = performance.now();
      const { witness } = await noir.execute(inputsFor(v, c));
      const proof = await backend.generateProof(witness);
      const ok = await backend.verifyProof(proof);
      const ms = Math.round(performance.now() - t0);
      if (!ok) {
        fail++;
        rows.push(`✗ ${v.name}/${c.name}  PROOF FAILED TO VERIFY`);
        continue;
      }
      extra = `  proof ${proof.proof.length}B  ${ms}ms`;
    }

    pass++;
    rows.push(`✓ ${v.name}/${c.name}  ${dec.verdict}${extra}`);
  }
}

console.log(rows.join("\n"));
console.log(`\n${pass} passed, ${fail} failed${PROVE ? " (with proofs)" : ""}`);
process.exit(fail === 0 ? 0 : 1);
