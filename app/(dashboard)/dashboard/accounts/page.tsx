"use client";

import { Edit2, Loader, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Masked } from "@/components/masked";
import { GoalProgress } from "@/components/progress-bar";
import {
  createAccount,
  deleteAccount,
  getAccounts,
  updateAccount,
} from "@/lib/actions/account";
import { cn } from "@/lib/utils";

const ACCOUNT_TYPES = [
  { value: "cash", label: "Cash in hand" },
  { value: "bank", label: "Bank" },
  { value: "wallet", label: "Wallet (eSewa, Khalti)" },
  { value: "savings", label: "Savings" },
  { value: "investment", label: "Investment" },
  { value: "lent", label: "Lent out (owed to me)" },
];

interface Account {
  id: string;
  name: string;
  type: string;
  balance: number;
  target: number | null;
  owed: { name: string; amount: number }[];
}

const emptyForm = { name: "", type: "cash", target: "", balance: "" };

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyForm);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    const result = await getAccounts();
    if (result.success && result.data) {
      setAccounts(result.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleCreateOrUpdate = async () => {
    if (!formData.name || !formData.type) {
      toast.warning("Please fill in all fields");
      return;
    }

    const target = formData.target ? Number.parseFloat(formData.target) : null;
    const balance =
      formData.balance === "" ? null : Number.parseFloat(formData.balance);

    try {
      const result = editingId
        ? await updateAccount(
            editingId,
            formData.name,
            formData.type,
            target,
            balance,
          )
        : await createAccount(formData.name, formData.type, target, balance);
      if (!result.success) {
        toast.error(result.message || "Failed to save account");
        return;
      }
      toast.success(editingId ? "Account updated" : "Account created");
      setFormData(emptyForm);
      setEditingId(null);
      setIsCreateModalOpen(false);
      await loadAccounts();
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred");
    }
  };

  const handleEdit = (account: Account) => {
    setFormData({
      name: account.name,
      type: account.type,
      target: account.target == null ? "" : String(account.target),
      balance: String(account.balance),
    });
    setEditingId(account.id);
    setIsCreateModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this account?")) {
      return;
    }

    try {
      const result = await deleteAccount(id);
      if (result.success) {
        toast.success("Account deleted successfully");
        await loadAccounts();
      } else {
        toast.error(result.message || "Failed to delete account");
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred");
    }
  };

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setEditingId(null);
    setFormData(emptyForm);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "NPR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
            Accounts
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Manage your bank accounts and financial accounts
          </p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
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
          Add Account
        </button>
      </div>

      {/* Accounts Grid */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader className="animate-spin" />
        </div>
      ) : accounts.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => (
            <div
              key={account.id}
              className={cn(
                "rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]",
                "hover:border-gray-300 dark:hover:border-[#2F2F37]",
                "transition-all duration-200",
              )}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    {account.name}
                  </h3>
                  <p className="mt-1 text-gray-600 text-sm dark:text-gray-400">
                    {ACCOUNT_TYPES.find((t) => t.value === account.type)
                      ?.label ?? account.type}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(account)}
                    className="rounded-lg p-2 transition hover:bg-gray-100 dark:hover:bg-gray-800"
                  >
                    <Edit2 className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                  </button>
                  <button
                    onClick={() => handleDelete(account.id)}
                    className="rounded-lg p-2 transition hover:bg-red-100 dark:hover:bg-red-900/30"
                  >
                    <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                  </button>
                </div>
              </div>

              <div className="mt-4 border-gray-200 border-t pt-4 dark:border-gray-700">
                <p className="text-gray-600 text-xs dark:text-gray-400">
                  Balance
                </p>
                <h4 className="font-bold text-2xl text-gray-900 dark:text-white">
                  <Masked>{formatCurrency(account.balance)}</Masked>
                </h4>
                {account.target != null && (
                  <GoalProgress
                    balance={account.balance}
                    target={account.target}
                    format={formatCurrency}
                  />
                )}
                {account.owed.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm">
                    {account.owed.map((o) => (
                      <li key={o.name} className="flex justify-between">
                        <span className="text-gray-600 capitalize dark:text-gray-400">
                          {o.name}
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          <Masked>{formatCurrency(o.amount)}</Masked>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  href={`/dashboard/transactions?account=${account.id}`}
                  className="mt-3 inline-block text-blue-600 text-xs hover:underline dark:text-blue-400"
                >
                  View history
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <p className="text-gray-600 dark:text-gray-400">
            No accounts yet. Create one to get started.
          </p>
        </div>
      )}

      {/* Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 dark:bg-[#0F0F12]">
            <h2 className="mb-4 font-bold text-2xl text-gray-900 dark:text-white">
              {editingId ? "Edit Account" : "Create Account"}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                  Account Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g., Main Savings"
                  className={cn(
                    "w-full rounded-lg border border-gray-300 dark:border-gray-700",
                    "bg-white dark:bg-gray-900",
                    "px-3 py-2",
                    "text-gray-900 dark:text-white",
                    "placeholder-gray-500 dark:placeholder-gray-400",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500",
                  )}
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                  Account Type
                </label>
                <select
                  value={formData.type}
                  onChange={(e) =>
                    setFormData({ ...formData, type: e.target.value })
                  }
                  className={cn(
                    "w-full rounded-lg border border-gray-300 dark:border-gray-700",
                    "bg-white dark:bg-gray-900",
                    "px-3 py-2",
                    "text-gray-900 dark:text-white",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500",
                  )}
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                  Current Balance
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={formData.balance}
                  onChange={(e) =>
                    setFormData({ ...formData, balance: e.target.value })
                  }
                  placeholder="What's in it right now"
                  className={cn(
                    "w-full rounded-lg border border-gray-300 dark:border-gray-700",
                    "bg-white dark:bg-gray-900",
                    "px-3 py-2",
                    "text-gray-900 dark:text-white",
                    "placeholder-gray-500 dark:placeholder-gray-400",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500",
                  )}
                />
                <p className="mt-1 text-gray-500 text-xs dark:text-gray-400">
                  Changes post a balance adjustment, not income or expense.
                </p>
              </div>

              <div>
                <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                  Savings Goal (optional)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={formData.target}
                  onChange={(e) =>
                    setFormData({ ...formData, target: e.target.value })
                  }
                  placeholder="e.g., 180000 for an emergency fund"
                  className={cn(
                    "w-full rounded-lg border border-gray-300 dark:border-gray-700",
                    "bg-white dark:bg-gray-900",
                    "px-3 py-2",
                    "text-gray-900 dark:text-white",
                    "placeholder-gray-500 dark:placeholder-gray-400",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500",
                  )}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={closeModal}
                  className={cn(
                    "flex-1 rounded-lg px-4 py-2",
                    "border border-gray-300 dark:border-gray-700",
                    "text-gray-900 dark:text-white",
                    "font-medium",
                    "hover:bg-gray-100 dark:hover:bg-gray-800",
                    "transition-colors duration-200",
                  )}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateOrUpdate}
                  className={cn(
                    "flex-1 rounded-lg px-4 py-2",
                    "bg-zinc-900 dark:bg-zinc-50",
                    "text-zinc-50 dark:text-zinc-900",
                    "font-medium",
                    "hover:bg-zinc-800 dark:hover:bg-zinc-200",
                    "transition-colors duration-200",
                  )}
                >
                  {editingId ? "Update" : "Create"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
