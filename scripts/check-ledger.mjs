// Run: node scripts/check-ledger.mjs
import assert from "node:assert/strict";
import { toCsv } from "../lib/csv.ts";
import { toOptionalPaisa } from "../lib/currency.ts";
import {
  fromDateInput,
  monthRange,
  nextOccurrence,
  toDateInput,
} from "../lib/date.ts";
import { accountBalance, netSpend, owedBy, summarize } from "../lib/ledger.ts";
import { parseTags } from "../lib/tags.ts";
import { cleanAIEntry, parseEntry } from "../lib/voice.ts";

// Bank: +65000 salary, -500 food, -10000 transfer to eSewa. eSewa: +10000 in.
const bank = [
  { type: "Credit", amount: 6_500_000 },
  { type: "Debit", amount: 50_000 },
  { type: "Transfer", amount: 1_000_000 },
];
const transfer = bank[2];
assert.equal(accountBalance(bank, []), 5_450_000);
assert.equal(accountBalance([], [transfer]), 1_000_000);

const row = (
  type,
  amount,
  isOneOff = false,
  name = "Food",
  catType = "expense",
) => ({
  type,
  amount,
  isOneOff,
  categoryId: type === "Transfer" ? null : name,
  category: type === "Transfer" ? null : { name, type: catType },
});
const s = summarize([
  row("Credit", 6_500_000, false, "Salary", "income"),
  row("Credit", 1_500_000, false, "Gig", "income"),
  row("Debit", 50_000),
  row("Debit", 200_000, true, "Wedding gift"),
  row("Credit", 20_000), // refund on Food
  row("Transfer", 1_000_000),
]);
assert.equal(s.income, 8_000_000); // refund not counted as income
assert.equal(s.expense, 230_000); // transfer excluded, refund subtracted
assert.equal(s.oneOffExpense, 200_000);
assert.equal(s.net, 7_770_000);
assert.equal(s.savingsRate, 97);
assert.deepEqual(
  s.topCategories.map((c) => [c.name, c.amount]),
  [
    ["Wedding gift", 200_000],
    ["Food", 30_000],
  ], // income categories not listed as spending
);
assert.deepEqual(
  s.incomeSources.map((c) => c.name),
  ["Salary", "Gig"],
);
assert.equal(summarize([]).savingsRate, null);
// Balance adjustments (no category) move balances but aren't income/expense.
const adj = summarize([
  {
    type: "Credit",
    amount: 500,
    isOneOff: false,
    categoryId: null,
    category: null,
  },
  {
    type: "Debit",
    amount: 200,
    isOneOff: false,
    categoryId: null,
    category: null,
  },
]);
assert.equal(adj.income, 0);
assert.equal(adj.expense, 0);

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
assert.equal(fromDateInput("2026-09-31"), null);
assert.equal(fromDateInput("2026-02-29"), null);
assert.notEqual(fromDateInput("2028-02-29"), null);

assert.equal(
  toCsv([
    ["a", 1, null, true],
    ['say "hi", ok', "=SUM(A1)", "-5"],
  ]),
  'a,1,,true\r\n"say ""hi"", ok",\'=SUM(A1),\'-5',
);

// Budgets: refunds reduce category spend; transfers ignored.
assert.equal(
  netSpend([
    { type: "Debit", amount: 50_000 },
    { type: "Credit", amount: 20_000 },
    { type: "Transfer", amount: 99_999 },
  ]),
  30_000,
);
assert.equal(toOptionalPaisa(180_000), 18_000_000);
assert.equal(toOptionalPaisa(null), null);
assert.equal(toOptionalPaisa(0), null);
assert.equal(toOptionalPaisa(-5), undefined);
assert.equal(toOptionalPaisa(Number.NaN), undefined);

// Recurring dates.
assert.equal(nextOccurrence("2026-01-31", "monthly", 31), "2026-02-28");
assert.equal(nextOccurrence("2026-02-28", "monthly", 31), "2026-03-31");
assert.equal(nextOccurrence("2026-12-15", "monthly", 15), "2027-01-15");
assert.equal(nextOccurrence("2026-12-29", "weekly", 29), "2027-01-05");
assert.equal(nextOccurrence("2028-02-29", "yearly", 29), "2029-02-28");

// Tags.
assert.deepEqual(parseTags(" Client A, #bike,,client a , "), [
  "client a",
  "bike",
]);

// Voice / quick entry parsing.
const accts = [
  { id: "cash", name: "Cash", type: "cash" },
  { id: "bank", name: "NIC Asia", type: "bank" },
  { id: "esewa", name: "eSewa", type: "wallet" },
  { id: "khalti", name: "Khalti", type: "wallet" },
];
const cats = [
  { id: "food", name: "Dining", type: "expense" },
  { id: "travel", name: "Transportation", type: "expense" },
  { id: "salary", name: "Salary", type: "income" },
  { id: "gig", name: "Gig", type: "income" },
];
const p = (s) => parseEntry(s, accts, cats);
let e = p("500 momo esewa");
assert.deepEqual(
  [e.amount, e.type, e.accountId, e.categoryId],
  [500, "Debit", "esewa", "food"],
);
e = p("Rs 1,250 pathao by cash yesterday");
assert.deepEqual(
  [e.amount, e.accountId, e.categoryId, e.daysAgo],
  [1250, "cash", "travel", 1],
);
e = p("received 65k salary in NIC Asia");
assert.deepEqual(
  [e.amount, e.type, e.accountId, e.categoryId],
  [65000, "Credit", "bank", "salary"],
);
e = p("transfer 2000 from bank to khalti");
assert.deepEqual(
  [e.type, e.accountId, e.toAccountId, e.categoryId],
  ["Transfer", "bank", "khalti", undefined],
);
e = p("load 1000 to esewa from cash");
assert.deepEqual(
  [e.type, e.accountId, e.toAccountId],
  ["Transfer", "cash", "esewa"],
);
e = p("₹१५०० gig");
assert.deepEqual([e.amount, e.type, e.categoryId], [1500, "Credit", "gig"]);
assert.equal(p("chiya 50 day before yesterday").daysAgo, 2);
assert.equal(p("1.5 lakh bonus").amount, 150000);
assert.equal(p("momo").amount, undefined);

// Lending: Transfer into the "lent" account, tagged with the person.
const withLent = [...accts, { id: "lent", name: "Lent out", type: "lent" }];
const pl = (s) => parseEntry(s, withLent, cats);
e = pl("lent 2000 to ram from esewa");
assert.deepEqual(
  [e.amount, e.type, e.accountId, e.toAccountId, e.tags],
  [2000, "Transfer", "esewa", "lent", ["ram"]],
);
e = pl("ram paid back 500");
assert.deepEqual(
  [e.amount, e.type, e.accountId, e.toAccountId, e.tags],
  [500, "Transfer", "lent", "cash", ["ram"]],
);
e = pl("got back 300 from shyam in khalti");
assert.deepEqual(
  [e.accountId, e.toAccountId, e.tags],
  ["lent", "khalti", ["shyam"]],
);
// No lent account: still a plain Lend expense.
assert.equal(p("lent 200 to ram").type, "Debit");

// Owed per person: in adds, repayments out and write-offs subtract.
assert.deepEqual(
  owedBy(
    [
      { type: "Transfer", amount: 1500, tags: ["ram"] },
      { type: "Debit", amount: 500, tags: ["hari"] },
    ],
    [
      { type: "Transfer", amount: 2000, tags: ["ram"] },
      { type: "Transfer", amount: 1200, tags: ["shyam"] },
      { type: "Transfer", amount: 500, tags: ["hari"] },
    ],
  ),
  [
    { name: "shyam", amount: 1200 },
    { name: "ram", amount: 500 },
  ],
);

// AI parse output: unknown ids and bad numbers dropped, junk rejected.
const ai = (raw) => cleanAIEntry(raw, " 500 momo ", accts, cats);
e = ai({
  type: "Debit",
  amount: 500,
  accountId: "esewa",
  categoryId: "food",
  daysAgo: 1,
});
assert.deepEqual(
  [e.amount, e.type, e.accountId, e.categoryId, e.daysAgo, e.remarks],
  [500, "Debit", "esewa", "food", 1, "500 momo"],
);
e = ai({
  type: "Debit",
  amount: -5,
  accountId: "hacked",
  categoryId: "x",
  daysAgo: 9999,
});
assert.deepEqual(
  [e.amount, e.accountId, e.categoryId, e.daysAgo],
  [undefined, undefined, undefined, 0],
);
e = ai({
  type: "Transfer",
  amount: 100,
  accountId: "bank",
  toAccountId: "bank",
  categoryId: "food",
  daysAgo: 0,
});
assert.deepEqual([e.toAccountId, e.categoryId], [undefined, undefined]);
assert.equal(ai({ type: "Refund", amount: 5 }), null);
assert.equal(ai("nope"), null);

console.log("ledger checks passed");
