import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Masked } from "@/components/masked";
import { ProgressBar } from "@/components/progress-bar";
import { getCategories } from "@/lib/actions/category";
import { formatMonth } from "@/lib/date";
import { cn } from "@/lib/utils";

interface List03Props {
  className?: string;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NPR",
    minimumFractionDigits: 0,
  }).format(amount);

// This month's spending per expense category, against budgets where set.
export default async function List03({ className }: List03Props) {
  const result = await getCategories();
  const categories = (result.success && result.data ? result.data : [])
    .filter((c) => c.type === "expense" && (c.monthSpent > 0 || c.budget))
    .sort((a, b) => b.monthSpent - a.monthSpent);

  const spent = categories.reduce((sum, c) => sum + c.monthSpent, 0);
  const budgeted = categories.reduce((sum, c) => sum + (c.budget ?? 0), 0);

  return (
    <div className={cn("w-full space-y-4", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {formatMonth()}:{" "}
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            <Masked>{formatCurrency(spent)}</Masked>
          </span>
          {budgeted > 0 && (
            <>
              {" "}
              of <Masked>{formatCurrency(budgeted)}</Masked> budgeted
            </>
          )}
        </p>
        {budgeted > 0 && (
          <ProgressBar
            className="w-full sm:w-48"
            value={spent}
            max={budgeted}
            over={spent > budgeted}
          />
        )}
      </div>

      {categories.length > 0 ? (
        <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {categories.map((c) => {
            const over = c.budget != null && c.monthSpent > c.budget;
            return (
              <div key={c.id} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {c.name}
                  </span>
                  <span
                    className={cn(
                      "text-zinc-600 dark:text-zinc-400",
                      over && "font-semibold text-red-600 dark:text-red-400",
                    )}
                  >
                    <Masked>{formatCurrency(c.monthSpent)}</Masked>
                    {c.budget != null && (
                      <>
                        {" "}
                        / <Masked>{formatCurrency(c.budget)}</Masked>
                      </>
                    )}
                  </span>
                </div>
                <ProgressBar
                  value={c.monthSpent}
                  max={c.budget ?? spent}
                  over={over}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-4 text-center text-sm text-zinc-600 dark:text-zinc-400">
          No spending this month yet.
        </p>
      )}

      <Link
        href="/dashboard/categories"
        className="flex items-center justify-center gap-2 rounded-lg px-3 py-2 font-medium text-xs text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100"
      >
        Set budgets
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
