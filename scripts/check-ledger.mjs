// Run: node scripts/check-ledger.mjs
import assert from "node:assert/strict";
import { fromDateInput, monthRange, toDateInput } from "../lib/date.ts";
import { accountBalance, summarize } from "../lib/ledger.ts";

// Bank: +65000 salary, -500 food, -10000 transfer to eSewa. eSewa: +10000 in.
const bank = [
  { type: "Credit", amount: 6_500_000 },
  { type: "Debit", amount: 50_000 },
  { type: "Transfer", amount: 1_000_000 },
];
const transfer = bank[2];
assert.equal(accountBalance(bank, []), 5_450_000);
assert.equal(accountBalance([], [transfer]), 1_000_000);

const row = (type, amount, isOneOff = false, name = "Food") => ({
  type,
  amount,
  isOneOff,
  categoryId: type === "Transfer" ? null : name,
  category: type === "Transfer" ? null : { name },
});
const s = summarize([
  row("Credit", 6_500_000, false, "Salary"),
  row("Debit", 50_000),
  row("Debit", 200_000, true, "Wedding gift"),
  row("Transfer", 1_000_000),
]);
assert.equal(s.income, 6_500_000);
assert.equal(s.expense, 250_000); // transfer excluded
assert.equal(s.oneOffExpense, 200_000);
assert.equal(s.net, 6_250_000);
assert.deepEqual(
  s.topCategories.map((c) => c.name),
  ["Wedding gift", "Food"], // income category not listed as spending
);

// 23:00 UTC Dec 31 is already Jan 1 05:45 in Nepal.
const nyEve = new Date("2026-12-31T23:00:00Z");
assert.equal(toDateInput(nyEve), "2027-01-01");
assert.equal(monthRange(nyEve).start.toISOString(), "2026-12-31T18:15:00.000Z");
assert.equal(
  monthRange(new Date("2026-12-10")).end.toISOString(),
  "2026-12-31T18:15:00.000Z",
);
assert.equal(toDateInput(fromDateInput("2026-03-05")), "2026-03-05");
assert.equal(fromDateInput("05/03/2026"), null);

console.log("ledger checks passed");
