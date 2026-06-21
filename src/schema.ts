export type Verdict = "BLOCK" | "EXECUTE" | "ESCALATE";

export const VERDICT_CODE: Record<Verdict, number> = {
  BLOCK: 0,
  EXECUTE: 1,
  ESCALATE: 2,
};
export const CODE_VERDICT: Verdict[] = ["BLOCK", "EXECUTE", "ESCALATE"];

export interface Policy {
  version: 1;
  perTxCap: string;
  dailyCap: string;
  floor: string;
  escalationThreshold: string;
  tau: string; // fixed-point, D scaled by 100
}

export interface State {
  dailySpent: string;
  balance: string;
}

export interface Task {
  amount: string;
  divergence: string; // fixed-point, scaled by 100
  sanctionsHit: boolean;
}

export interface Expected {
  verdict: Verdict;
  blocking?: string | null;
}

export interface Case {
  name: string;
  task: Task;
  state: State;
  expected: Expected;
}

export interface VectorFile {
  name: string;
  description?: string;
  policy: Policy;
  cases: Case[];
}
