"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Edit2,
  Loader,
  Plus,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import AddTransactionModal, {
  type EditableTransaction,
} from "@/components/add-transaction-modal";
import { Masked } from "@/components/masked";
import { getAccounts } from "@/lib/actions/account";
import { getCategories } from "@/lib/actions/category";
import {
  deleteTransaction,
  getTransactions,
  type TransactionFilters,
} from "@/lib/actions/transaction";
import { formatDate } from "@/lib/date";
import { isRefund } from "@/lib/ledger";
import { cn } from "@/lib/utils";

interface Transaction extends EditableTransaction {
  account?: { name: string } | null;
  toAccount?: { name: string } | null;
  category?: { name: string; type: string } | null;
}

interface Option {
  id: string;
  name: string;
}

const PAGE_SIZE = 50;

const filterClass =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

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
  Refund: {
    label: "Refund",
    sign: "+",
    Icon: ArrowDownLeft,
    badge:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    amount: "text-emerald-600 dark:text-emerald-400",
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
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState({ in: 0, out: 0 });
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | undefined>();
  const [filters, setFilters] = useState<TransactionFilters>({});
  const [accounts, setAccounts] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const requestId = useRef(0);

  // offset > 0 appends the next page; otherwise replaces the list.
  const loadData = useCallback(
    async (offset = 0) => {
      const id = ++requestId.current;
      setLoading(true);
      const result = await getTransactions(PAGE_SIZE, offset, filters);
      if (id !== requestId.current) return; // a newer filter won
      if (result.success && result.data) {
        const page = result.data.transactions;
        setTransactions((prev) => (offset ? [...prev, ...page] : page));
        setTotal(result.data.total);
        setTotals(result.data.totals);
      }
      setLoading(false);
    },
    [filters],
  );

  // Debounced so typing in search doesn't fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => loadData(), 300);
    return () => clearTimeout(timer);
  }, [loadData]);

  // ?account=<id> from the accounts page "View history" link.
  useEffect(() => {
    const account = new URLSearchParams(window.location.search).get("account");
    if (account) setFilters((prev) => ({ ...prev, accountId: account }));
  }, []);

  useEffect(() => {
    Promise.all([getAccounts(), getCategories()]).then(([acc, cat]) => {
      if (acc.success && acc.data) setAccounts(acc.data);
      if (cat.success && cat.data) setCategories(cat.data);
    });
  }, []);

  const setFilter = (patch: TransactionFilters) =>
    setFilters((prev) => ({ ...prev, ...patch }));
  const hasFilters = Object.values(filters).some(Boolean);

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
        <div className="flex gap-2">
          <a
            href="/api/user/export"
            className={cn(
              "flex items-center gap-2",
              "rounded-lg px-4 py-2",
              "border border-gray-300 dark:border-gray-700",
              "text-gray-900 dark:text-white",
              "font-medium text-sm",
              "hover:bg-gray-100 dark:hover:bg-gray-800",
              "transition-colors duration-200",
            )}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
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
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          placeholder="Search remarks or category"
          value={filters.q ?? ""}
          onChange={(e) => setFilter({ q: e.target.value })}
          className={cn(filterClass, "min-w-48 flex-1")}
        />
        <select
          value={filters.type ?? ""}
          onChange={(e) =>
            setFilter({
              type: (e.target.value || undefined) as TransactionFilters["type"],
            })
          }
          className={filterClass}
        >
          <option value="">All types</option>
          <option value="Debit">Expense</option>
          <option value="Credit">Income / refund</option>
          <option value="Transfer">Transfer</option>
        </select>
        <select
          value={filters.accountId ?? ""}
          onChange={(e) =>
            setFilter({ accountId: e.target.value || undefined })
          }
          className={filterClass}
        >
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          value={filters.categoryId ?? ""}
          onChange={(e) =>
            setFilter({ categoryId: e.target.value || undefined })
          }
          className={filterClass}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="month"
          value={filters.month ?? ""}
          onChange={(e) => setFilter({ month: e.target.value || undefined })}
          className={filterClass}
        />
        {filters.tag && (
          <button
            type="button"
            onClick={() => setFilter({ tag: undefined })}
            className="rounded-full bg-blue-100 px-3 py-2 text-blue-700 text-sm dark:bg-blue-900/30 dark:text-blue-300"
            title="Remove tag filter"
          >
            #{filters.tag} ×
          </button>
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={() => setFilters({})}
            className="px-2 text-gray-600 text-sm hover:underline dark:text-gray-400"
          >
            Clear
          </button>
        )}
      </div>

      {/* Transactions Table */}
      {loading && transactions.length === 0 ? (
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
                    TYPE_STYLE[
                      (isRefund({
                        type: transaction.type,
                        category: transaction.category ?? null,
                      })
                        ? "Refund"
                        : transaction.type) as keyof typeof TYPE_STYLE
                    ] ?? TYPE_STYLE.Debit;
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
                            : transaction.category?.name ||
                              "Balance adjustment"}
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
                        {transaction.tags && transaction.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {transaction.tags.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => setFilter({ tag })}
                                className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700 text-xs hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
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
                          <Masked>{formatCurrency(transaction.amount)}</Masked>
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
          <div className="flex items-center justify-between px-6 py-3 text-gray-600 text-sm dark:text-gray-400">
            <span>
              Showing {transactions.length} of {total}
              {hasFilters && (
                <>
                  {" "}
                  · In <Masked>{formatCurrency(totals.in)}</Masked> · Out{" "}
                  <Masked>{formatCurrency(totals.out)}</Masked> · Net{" "}
                  <Masked>{formatCurrency(totals.in - totals.out)}</Masked>
                </>
              )}
            </span>
            {transactions.length < total && (
              <button
                type="button"
                onClick={() => loadData(transactions.length)}
                disabled={loading}
                className="font-medium hover:underline disabled:opacity-50"
              >
                {loading ? "Loading..." : "Load more"}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <p className="text-gray-600 dark:text-gray-400">
            {hasFilters
              ? "No transactions match these filters."
              : "No transactions yet. Create one to get started."}
          </p>
        </div>
      )}

      <AddTransactionModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        transaction={editing}
        onSaved={() => loadData()}
      />
    </div>
  );
}
