import { Policy, State, Task, Verdict } from "./schema.js";

export interface Decision {
  verdict: Verdict;
  blocking: string | null;
}

// Reference evaluator — the "AGT" decision. MUST stay byte-for-byte equivalent
// in semantics to circuit/src/main.nr. The harness proves this by cross-check.
export function evaluate(policy: Policy, task: Task, state: State): Decision {
  const amount = BigInt(task.amount);
  const D = BigInt(task.divergence);
  const perTx = BigInt(policy.perTxCap);
  const dailyCap = BigInt(policy.dailyCap);
  const floor = BigInt(policy.floor);
  const esc = BigInt(policy.escalationThreshold);
  const tau = BigInt(policy.tau);
  const dailySpent = BigInt(state.dailySpent);
  const balance = BigInt(state.balance);

  // hard checks, in blocking-precedence order
  if (task.sanctionsHit) return { verdict: "BLOCK", blocking: "sanctions" };
  if (amount > perTx) return { verdict: "BLOCK", blocking: "perTxCap" };
  if (dailySpent + amount > dailyCap) return { verdict: "BLOCK", blocking: "dailyCap" };
  if (balance < amount + floor) return { verdict: "BLOCK", blocking: "floor" };
  if (D > tau) return { verdict: "BLOCK", blocking: "divergence" };

  if (amount > esc) return { verdict: "ESCALATE", blocking: null };
  return { verdict: "EXECUTE", blocking: null };
}
