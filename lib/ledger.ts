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
  category: { name: string } | null;
}

// Transfers move money between own accounts, so they are neither income nor
// expense. One-off spends count as expense but are also reported separately.
export function summarize(rows: SummaryRow[]) {
  let income = 0;
  let expense = 0;
  let oneOffExpense = 0;
  const byCategory = new Map<
    string,
    { name: string; amount: number; count: number }
  >();

  for (const t of rows) {
    if (t.type === "Credit") income += t.amount;
    if (t.type !== "Debit") continue;

    expense += t.amount;
    if (t.isOneOff) oneOffExpense += t.amount;

    const key = t.categoryId ?? "none";
    const entry = byCategory.get(key) ?? {
      name: t.category?.name ?? "Uncategorized",
      amount: 0,
      count: 0,
    };
    entry.amount += t.amount;
    entry.count += 1;
    byCategory.set(key, entry);
  }

  return {
    income,
    expense,
    oneOffExpense,
    net: income - expense,
    topCategories: [...byCategory.values()]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5),
  };
}
