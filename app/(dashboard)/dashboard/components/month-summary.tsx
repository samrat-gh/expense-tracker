import { getAccounts } from "@/lib/actions/account";
import { getTransactionSummary } from "@/lib/actions/transaction";
import { formatMonth } from "@/lib/date";
import { cn } from "@/lib/utils";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NPR",
    minimumFractionDigits: 0,
  }).format(amount);

const card =
  "rounded-xl border border-gray-200 bg-white p-4 dark:border-[#1F1F23] dark:bg-[#0F0F12]";
const label = "text-gray-600 text-xs dark:text-gray-400";
const value = "mt-1 font-bold text-gray-900 text-xl dark:text-white";
const detail = "mt-1 truncate text-gray-500 text-xs dark:text-gray-400";

export default async function MonthSummary() {
  const [accountsRes, summaryRes] = await Promise.all([
    getAccounts(),
    getTransactionSummary(),
  ]);
  const accounts =
    accountsRes.success && accountsRes.data ? accountsRes.data : [];
  const s = summaryRes.success ? summaryRes.data : null;

  // ponytail: net worth = sum of account balances; add market value once
  // investments are tracked separately.
  const netWorth = accounts.reduce((sum, a) => sum + a.balance, 0);

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <div className={card}>
        <p className={label}>Net worth</p>
        <p className={cn(value, "amount")}>{formatCurrency(netWorth)}</p>
        <p className={detail}>
          {accounts.length} account{accounts.length !== 1 && "s"}
        </p>
      </div>
      <div className={card}>
        <p className={label}>Income · {formatMonth()}</p>
        <p
          className={cn(value, "amount text-emerald-600 dark:text-emerald-400")}
        >
          {formatCurrency(s?.totalCredit ?? 0)}
        </p>
        <p className={cn(detail, s?.incomeSources.length && "amount")}>
          {s?.incomeSources.length
            ? s.incomeSources
                .map((c) => `${c.name} ${formatCurrency(c.amount)}`)
                .join(" · ")
            : "No income yet"}
        </p>
      </div>
      <div className={card}>
        <p className={label}>Expense · {formatMonth()}</p>
        <p className={cn(value, "amount text-red-600 dark:text-red-400")}>
          {formatCurrency(s?.totalDebit ?? 0)}
        </p>
        <p className={cn(detail, (s?.oneOffDebit ?? 0) > 0 && "amount")}>
          {(s?.oneOffDebit ?? 0) > 0
            ? `incl. ${formatCurrency(s?.oneOffDebit ?? 0)} one-time`
            : "Transfers excluded"}
        </p>
      </div>
      <div className={card}>
        <p className={label}>Savings rate</p>
        <p
          className={cn(
            value,
            (s?.savingsRate ?? 0) < 0 && "text-red-600 dark:text-red-400",
          )}
        >
          {s?.savingsRate == null ? "—" : `${s.savingsRate}%`}
        </p>
        <p className={cn(detail, "amount")}>
          {s ? `${formatCurrency(s.net)} kept this month` : ""}
        </p>
      </div>
    </div>
  );
}
