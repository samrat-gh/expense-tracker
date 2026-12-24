"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Edit2,
  Loader,
  Plus,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import AddTransactionModal, {
  type EditableTransaction,
} from "@/components/add-transaction-modal";
import { deleteTransaction, getTransactions } from "@/lib/actions/transaction";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";

interface Transaction extends EditableTransaction {
  account?: { name: string } | null;
  toAccount?: { name: string } | null;
  category?: { name: string } | null;
}

const TYPE_STYLE = {
  Credit: {
    label: "Income",
    sign: "+",
    Icon: ArrowDownLeft,
    badge:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    amount: "text-emerald-600 dark:text-emerald-400",
  },
  Debit: {
    label: "Expense",
    sign: "-",
    Icon: ArrowUpRight,
    badge: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    amount: "text-red-600 dark:text-red-400",
  },
  Transfer: {
    label: "Transfer",
    sign: "",
    Icon: ArrowLeftRight,
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    amount: "text-gray-900 dark:text-white",
  },
} as const;

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "NPR",
    minimumFractionDigits: 0,
  }).format(amount);

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | undefined>();

  const loadData = useCallback(async () => {
    setLoading(true);
    const result = await getTransactions(50);
    if (result.success && result.data?.transactions) {
      setTransactions(result.data.transactions);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (transaction?: Transaction) => {
    setEditing(transaction);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transaction?")) {
      return;
    }

    try {
      const result = await deleteTransaction(id);
      if (result.success) {
        toast.success("Transaction deleted successfully");
        await loadData();
      } else {
        toast.error(result.message || "Failed to delete transaction");
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
            Transactions
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            View and manage all your financial transactions
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className={cn(
            "flex items-center gap-2",
            "rounded-lg px-4 py-2",
            "bg-zinc-900 dark:bg-zinc-50",
            "text-zinc-50 dark:text-zinc-900",
            "font-medium text-sm",
            "hover:bg-zinc-800 dark:hover:bg-zinc-200",
            "transition-colors duration-200",
          )}
        >
          <Plus className="h-4 w-4" />
          Add Transaction
        </button>
      </div>

      {/* Transactions Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader className="animate-spin" />
        </div>
      ) : transactions.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-gray-200 border-b dark:border-gray-700">
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Account
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Type
                  </th>
                  <th className="px-6 py-3 text-right font-semibold text-gray-900 text-sm dark:text-white">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-right font-semibold text-gray-900 text-sm dark:text-white">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => {
                  const style =
                    TYPE_STYLE[transaction.type as keyof typeof TYPE_STYLE] ??
                    TYPE_STYLE.Debit;
                  const isTransfer = transaction.type === "Transfer";
                  return (
                    <tr
                      key={transaction.id}
                      className="border-gray-200 border-b transition hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800/50"
                    >
                      <td className="px-6 py-3">
                        <span className="text-gray-900 text-sm dark:text-white">
                          {formatDate(transaction.date)}
                        </span>
                      </td>
                      <td className="px-6 py-3">
                        <span className="font-medium text-gray-900 text-sm dark:text-white">
                          {isTransfer
                            ? "—"
                            : transaction.category?.name || "Uncategorized"}
                        </span>
                        {transaction.isOneOff && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-amber-700 text-xs dark:bg-amber-900/30 dark:text-amber-300">
                            one-time
                          </span>
                        )}
                        {transaction.remarks && (
                          <p className="text-gray-500 text-xs dark:text-gray-400">
                            {transaction.remarks}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-3">
                        <span className="text-gray-600 text-sm dark:text-gray-400">
                          {transaction.account?.name}
                          {isTransfer && ` → ${transaction.toAccount?.name}`}
                        </span>
                      </td>
                      <td className="px-6 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium text-sm",
                            style.badge,
                          )}
                        >
                          <style.Icon className="h-3 w-3" />
                          {style.label}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right">
                        <span
                          className={cn("font-semibold text-sm", style.amount)}
                        >
                          {style.sign}
                          {formatCurrency(transaction.amount)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openModal(transaction)}
                          className="rounded-lg p-2 transition hover:bg-gray-100 dark:hover:bg-gray-800"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(transaction.id)}
                          className="rounded-lg p-2 transition hover:bg-red-100 dark:hover:bg-red-900/30"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <p className="text-gray-600 dark:text-gray-400">
            No transactions yet. Create one to get started.
          </p>
        </div>
      )}

      <AddTransactionModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        transaction={editing}
        onSaved={loadData}
      />
    </div>
  );
}
