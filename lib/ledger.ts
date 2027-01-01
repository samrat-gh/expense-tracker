// Pure ledger math, in paisa. No imports so scripts/check-ledger.mjs can run it
// directly with Node.

export type TransactionType = "Credit" | "Debit" | "Transfer";

interface Row {
  type: string;
  amount: number;
}

// Own rows: Credit adds, Debit and outgoing Transfer subtract.
// transfersIn: Transfer rows whose toAccountId is this account.
export function accountBalance(own: Row[], transfersIn: Row[]): number {
  const out = own.reduce(
    (sum, t) => (t.type === "Credit" ? sum + t.amount : sum - t.amount),
    0,
  );
  return transfersIn.reduce((sum, t) => sum + t.amount, out);
}

interface SummaryRow extends Row {
  isOneOff: boolean;
  categoryId: string | null;
  category: { name: string; type: string } | null;
}

type Bucket = { name: string; amount: number; count: number };

function add(map: Map<string, Bucket>, t: SummaryRow, amount: number) {
  const key = t.categoryId ?? "none";
  const entry = map.get(key) ?? {
    name: t.category?.name ?? "Uncategorized",
    amount: 0,
    count: 0,
  };
  entry.amount += amount;
  entry.count += 1;
  map.set(key, entry);
}

const top = (map: Map<string, Bucket>, n: number) =>
  [...map.values()]
    .filter((b) => b.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, n);

// Money owed per person on a "lent" account, keyed by each row's first tag
// (the person). Same signs as accountBalance: lending in adds, repayments
// out subtract, a Debit (written off) subtracts. Zero balances are dropped.
export function owedBy(
  own: (Row & { tags: string[] })[],
  transfersIn: (Row & { tags: string[] })[],
) {
  const owed = new Map<string, number>();
  const add = (t: { tags: string[] }, amount: number) => {
    const who = t.tags[0] ?? "untagged";
    owed.set(who, (owed.get(who) ?? 0) + amount);
  };
  for (const t of transfersIn) add(t, t.amount);
  for (const t of own) add(t, t.type === "Credit" ? t.amount : -t.amount);
  return [...owed]
    .filter(([, amount]) => amount !== 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount]) => ({ name, amount }));
}

// A Credit against an expense category is a refund.
export const isRefund = (t: {
  type: string;
  category: { type: string } | null;
}) => t.type === "Credit" && t.category?.type === "expense";

// Transfers move money between own accounts, so they are neither income nor
// expense. Refunds reduce expense (and their category) instead of counting as
// income. One-off spends count as expense but are also reported separately.
// Balance adjustments (Credit/Debit with no category) only move balances.
export function summarize(rows: SummaryRow[]) {
  let income = 0;
  let expense = 0;
  let oneOffExpense = 0;
  const spending = new Map<string, Bucket>();
  const sources = new Map<string, Bucket>();

  for (const t of rows) {
    if (t.categoryId == null) continue;
    if (t.type === "Debit") {
      expense += t.amount;
      if (t.isOneOff) oneOffExpense += t.amount;
      add(spending, t, t.amount);
    } else if (isRefund(t)) {
      expense -= t.amount;
      add(spending, t, -t.amount);
    } else if (t.type === "Credit") {
      income += t.amount;
      add(sources, t, t.amount);
    }
  }

  const net = income - expense;
  return {
    income,
    expense,
    oneOffExpense,
    net,
    // Share of income kept this period, as a percent; null with no income.
    savingsRate: income > 0 ? Math.round((net / income) * 100) : null,
    topCategories: top(spending, 5),
    incomeSources: top(sources, 10),
  };
}

// Net spend for an expense category: Debits minus refunds (Credits).
// For an income category, the negation is net income.
export const netSpend = (rows: Row[]) =>
  rows.reduce(
    (sum, t) =>
      t.type === "Debit"
        ? sum + t.amount
        : t.type === "Credit"
          ? sum - t.amount
          : sum,
    0,
  );
