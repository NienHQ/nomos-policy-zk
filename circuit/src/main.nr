// Nomos policy circuit — M1 (arithmetic primitives only, no hashing).
// Public inputs reveal the task + the verdict; the policy + state stay private.
// Verdict codes: 0 = BLOCK, 1 = EXECUTE, 2 = ESCALATE.
//
// Keep all values < 2^63 to avoid u64 overflow in the additions below.

fn verdict(
    amount: u64,
    divergence: u64,
    sanctions_hit: u64, // 0 or 1
    per_tx_cap: u64,
    daily_cap: u64,
    floor: u64,
    escalation_threshold: u64,
    tau: u64,
    daily_spent: u64,
    balance: u64,
) -> u64 {
    let cap_ok = amount <= per_tx_cap;
    let daily_ok = daily_spent + amount <= daily_cap;
    let floor_ok = balance >= amount + floor; // rearranged: no subtraction underflow
    let intent_ok = divergence <= tau;
    let sanctions_ok = sanctions_hit == 0;

    let hard_ok = cap_ok & daily_ok & floor_ok & intent_ok & sanctions_ok;
    let escalate = amount > escalation_threshold;

    if !hard_ok { 0 } else if escalate { 2 } else { 1 }
}

fn main(
    // public
    amount: pub u64,
    divergence: pub u64,
    sanctions_hit: pub u64,
    // private policy + state
    per_tx_cap: u64,
    daily_cap: u64,
    floor: u64,
    escalation_threshold: u64,
    tau: u64,
    daily_spent: u64,
    balance: u64,
) -> pub u64 {
    verdict(
        amount, divergence, sanctions_hit,
        per_tx_cap, daily_cap, floor, escalation_threshold, tau,
        daily_spent, balance,
    )
}

#[test]
fn t_execute() {
    // $10k pay, under all caps, low divergence -> EXECUTE
    assert(verdict(10000, 12, 0, 25000, 250000, 1000000, 50000, 30, 40000, 5000000) == 1);
}
#[test]
fn t_block_per_tx() {
    assert(verdict(30000, 5, 0, 25000, 250000, 1000000, 50000, 30, 0, 5000000) == 0);
}
#[test]
fn t_block_floor() {
    // balance 1,005,000, floor 1,000,000, pay 10,000 -> would breach floor -> BLOCK
    assert(verdict(10000, 5, 0, 25000, 250000, 1000000, 50000, 30, 0, 1005000) == 0);
}
#[test]
fn t_escalate() {
    // $60k > escalation 50k but under per-tx cap 100k -> ESCALATE
    assert(verdict(60000, 5, 0, 100000, 500000, 1000000, 50000, 30, 0, 5000000) == 2);
}
