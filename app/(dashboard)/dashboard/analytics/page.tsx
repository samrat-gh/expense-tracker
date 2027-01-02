import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart2,
  TrendingUp,
} from "lucide-react";
import { Masked } from "@/components/masked";
import { getTransactionSummary } from "@/lib/actions/transaction";
import { formatMonth } from "@/lib/date";
import { cn } from "@/lib/utils";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NPR",
    minimumFractionDigits: 0,
  }).format(amount);

export default async function AnalyticsPage() {
  const result = await getTransactionSummary();
  const summary = result.success && result.data ? result.data : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
          Analytics
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          {formatMonth()} — income and expenses, transfers excluded
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div
          className={cn(
            "rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-gray-600 text-xs dark:text-gray-400">
                Total Income
              </p>
              <h2 className="mt-1 font-bold text-2xl text-emerald-600 dark:text-emerald-400">
                <Masked>{formatCurrency(summary?.totalCredit ?? 0)}</Masked>
              </h2>
            </div>
            <div className="rounded-lg bg-emerald-100 p-2 dark:bg-emerald-900/30">
              <ArrowDownLeft className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
        </div>

        <div
          className={cn(
            "rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-gray-600 text-xs dark:text-gray-400">
                Total Expenses
              </p>
              <h2 className="mt-1 font-bold text-2xl text-red-600 dark:text-red-400">
                <Masked>{formatCurrency(summary?.totalDebit ?? 0)}</Masked>
              </h2>
              {(summary?.oneOffDebit ?? 0) > 0 && (
                <p className="mt-1 text-gray-500 text-xs dark:text-gray-400">
                  incl.{" "}
                  <Masked>{formatCurrency(summary?.oneOffDebit ?? 0)}</Masked>{" "}
                  one-time
                </p>
              )}
            </div>
            <div className="rounded-lg bg-red-100 p-2 dark:bg-red-900/30">
              <ArrowUpRight className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
          </div>
        </div>

        <div
          className={cn(
            "rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]",
          )}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-gray-600 text-xs dark:text-gray-400">
                Net Balance
              </p>
              <h2
                className={cn(
                  "mt-1 font-bold text-2xl",
                  (summary?.net ?? 0) >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400",
                )}
              >
                <Masked>{formatCurrency(summary?.net ?? 0)}</Masked>
              </h2>
              {summary?.savingsRate != null && (
                <p className="mt-1 text-gray-500 text-xs dark:text-gray-400">
                  {summary.savingsRate}% savings rate
                </p>
              )}
            </div>
            <div className="rounded-lg bg-blue-100 p-2 dark:bg-blue-900/30">
              <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </div>
      </div>

      <Breakdown
        title="Spending by Category"
        rows={summary?.topCategories ?? []}
        total={summary?.totalDebit ?? 0}
        bar="from-blue-500 to-purple-500"
      />
      <Breakdown
        title="Income by Source"
        rows={summary?.incomeSources ?? []}
        total={summary?.totalCredit ?? 0}
        bar="from-emerald-500 to-teal-500"
      />

      {/* Transaction count */}
      {summary && (
        <p className="text-center text-gray-400 text-xs dark:text-gray-600">
          Based on {summary.transactionCount} transaction
          {summary.transactionCount !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}

// Percent is of the month's total, not just the rows shown.
function Breakdown({
  title,
  rows,
  total,
  bar,
}: {
  title: string;
  rows: { name: string; amount: number; count: number }[];
  total: number;
  bar: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]",
      )}
    >
      <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 text-lg dark:text-white">
        <BarChart2 className="h-4 w-4" />
        {title}
      </h2>

      {rows.length > 0 ? (
        <div className="space-y-4">
          {rows.map((cat, i) => {
            const pct = total > 0 ? (cat.amount / total) * 100 : 0;
            return (
              <div key={`${cat.name}-${i}`} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900 text-sm dark:text-white">
                    {cat.name}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-gray-500 text-xs dark:text-gray-400">
                      {cat.count} txn{cat.count !== 1 ? "s" : ""}
                    </span>
                    <span className="font-semibold text-gray-900 text-sm dark:text-white">
                      <Masked>{formatCurrency(cat.amount)}</Masked>
                    </span>
                    <span className="w-10 text-right text-gray-500 text-xs dark:text-gray-400">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className={cn("h-full rounded-full bg-gradient-to-r", bar)}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-12 text-center">
          <p className="text-gray-500 dark:text-gray-400">
            Nothing this month yet.
          </p>
        </div>
      )}
    </div>
  );
}
