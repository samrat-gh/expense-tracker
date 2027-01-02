"use client";

import { Loader, Pause, Play, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import AddTransactionModal from "@/components/add-transaction-modal";
import { Masked } from "@/components/masked";
import {
  deleteRecurring,
  getRecurring,
  updateRecurring,
} from "@/lib/actions/recurring";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";

type Rule = NonNullable<
  Awaited<ReturnType<typeof getRecurring>>["data"]
>[number];

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NPR",
    minimumFractionDigits: 0,
  }).format(amount);

const TYPE_LABEL: Record<string, string> = {
  Credit: "Income",
  Debit: "Expense",
  Transfer: "Transfer",
};

export default function RecurringPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await getRecurring();
    if (result.success && result.data) setRules(result.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (
    action: Promise<{ success: boolean; message?: string }>,
  ) => {
    const result = await action;
    if (result.success) {
      toast.success(result.message);
      await load();
    } else {
      toast.error(result.message || "Something went wrong");
    }
  };

  const editAmount = (rule: Rule) => {
    const value = prompt(
      "New amount for future entries (already posted ones stay as they are):",
      String(rule.amount),
    );
    if (value === null) return;
    const amount = Number.parseFloat(value);
    if (!(amount > 0)) {
      toast.warning("Enter an amount above 0");
      return;
    }
    run(updateRecurring(rule.id, { amount }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
            Recurring
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Salary, rent, subscriptions. Posted automatically on their date.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 font-medium text-sm text-zinc-50 transition-colors duration-200 hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader className="animate-spin" />
        </div>
      ) : rules.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-gray-200 border-b text-left font-semibold text-gray-900 text-sm dark:border-gray-700 dark:text-white">
                  <th className="px-6 py-3">What</th>
                  <th className="px-6 py-3">Account</th>
                  <th className="px-6 py-3">Repeats</th>
                  <th className="px-6 py-3">Next</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr
                    key={rule.id}
                    className={cn(
                      "border-gray-200 border-b text-sm dark:border-gray-700",
                      !rule.active && "opacity-50",
                    )}
                  >
                    <td className="px-6 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {rule.category?.name ?? TYPE_LABEL[rule.type]}
                      </p>
                      <p className="text-gray-500 text-xs dark:text-gray-400">
                        {TYPE_LABEL[rule.type]}
                        {rule.remarks && ` · ${rule.remarks}`}
                      </p>
                    </td>
                    <td className="px-6 py-3 text-gray-600 dark:text-gray-400">
                      {rule.account.name}
                      {rule.toAccount && ` → ${rule.toAccount.name}`}
                    </td>
                    <td className="px-6 py-3 text-gray-600 capitalize dark:text-gray-400">
                      {rule.frequency}
                    </td>
                    <td className="px-6 py-3 text-gray-900 dark:text-white">
                      {rule.active ? formatDate(rule.nextDate) : "Paused"}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => editAmount(rule)}
                        className="font-semibold text-gray-900 hover:underline dark:text-white"
                        title="Change amount"
                      >
                        <Masked>{formatCurrency(rule.amount)}</Masked>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          run(
                            updateRecurring(rule.id, { active: !rule.active }),
                          )
                        }
                        className="rounded-lg p-2 transition hover:bg-gray-100 dark:hover:bg-gray-800"
                        title={rule.active ? "Pause" : "Resume"}
                      >
                        {rule.active ? (
                          <Pause className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        ) : (
                          <Play className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              "Stop this recurring entry? Already-posted transactions are kept.",
                            )
                          ) {
                            run(deleteRecurring(rule.id));
                          }
                        }}
                        className="rounded-lg p-2 transition hover:bg-red-100 dark:hover:bg-red-900/30"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <p className="text-gray-600 dark:text-gray-400">
            Nothing recurring yet. Add a transaction and pick a Repeat option.
          </p>
        </div>
      )}

      <AddTransactionModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        onSaved={load}
      />
    </div>
  );
}
