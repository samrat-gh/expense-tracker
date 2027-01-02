"use client";

import { Edit2, Loader, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Masked } from "@/components/masked";
import { ProgressBar } from "@/components/progress-bar";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "@/lib/actions/category";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  name: string;
  type: string;
  budget: number | null;
  transactionCount: number;
  totalAmount: number;
  monthSpent: number;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryType, setCategoryType] = useState<"expense" | "income">(
    "expense",
  );
  const [budget, setBudget] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    const result = await getCategories();
    if (result.success && result.data) {
      setCategories(result.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleCreateOrUpdate = async () => {
    if (!categoryName.trim()) {
      toast.warning("Please enter a category name");
      return;
    }

    const budgetValue = budget ? Number.parseFloat(budget) : null;

    try {
      const result = editingId
        ? await updateCategory(editingId, categoryName, budgetValue)
        : await createCategory(categoryName, categoryType, budgetValue);
      if (!result.success) {
        toast.error(result.message || "Failed to save category");
        return;
      }
      toast.success(editingId ? "Category updated" : "Category created");
      closeModal();
      await loadCategories();
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred");
    }
  };

  const handleEdit = (category: Category) => {
    setCategoryName(category.name);
    setCategoryType(category.type === "income" ? "income" : "expense");
    setBudget(category.budget == null ? "" : String(category.budget));
    setEditingId(category.id);
    setIsCreateModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this category? This action cannot be undone.",
      )
    ) {
      return;
    }

    try {
      const result = await deleteCategory(id);
      if (result.success) {
        toast.success("Category deleted successfully");
        await loadCategories();
      } else {
        toast.error(result.message || "Failed to delete category");
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred");
    }
  };

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setEditingId(null);
    setCategoryName("");
    setCategoryType("expense");
    setBudget("");
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "NPR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const handleResetCategories = async () => {
    if (
      !window.confirm(
        "Are you sure you want to reset categories to defaults? Unused categories are removed and missing defaults added. Categories with transactions are kept.",
      )
    ) {
      return;
    }

    setIsResetting(true);
    try {
      const response = await fetch("/api/user/reset-categories", {
        method: "POST",
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Categories reset successfully");
        loadCategories();
      } else {
        toast.error(data.message || "Failed to reset categories");
      }
    } catch (error) {
      console.error("Error resetting categories:", error);
      toast.error("Failed to reset categories");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
            Categories
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Organize your transactions by category
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleResetCategories}
            disabled={isResetting}
            className={cn(
              "flex items-center gap-2",
              "rounded-lg px-4 py-2",
              "bg-red-900 dark:bg-red-950",
              "text-red-50 dark:text-red-100",
              "font-medium text-sm",
              "hover:bg-red-800 dark:hover:bg-red-900",
              "transition-colors duration-200",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {isResetting ? "Resetting..." : "Reset to Defaults"}
          </button>
          <button
            type="button"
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
            Add Category
          </button>
        </div>
      </div>

      {/* Categories Table */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader className="animate-spin" />
        </div>
      ) : categories.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-[#1F1F23] dark:bg-[#0F0F12]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-gray-200 border-b dark:border-gray-700">
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Category Name
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Type
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    This Month / Budget
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    Transactions
                  </th>
                  <th className="px-6 py-3 text-left font-semibold text-gray-900 text-sm dark:text-white">
                    All Time
                  </th>
                  <th className="px-6 py-3 text-right font-semibold text-gray-900 text-sm dark:text-white">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr
                    key={category.id}
                    className="border-gray-200 border-b transition hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800/50"
                  >
                    <td className="px-6 py-3">
                      <span className="font-medium text-gray-900 dark:text-white">
                        {category.name}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <span className="text-gray-600 text-sm capitalize dark:text-gray-400">
                        {category.type}
                      </span>
                    </td>
                    <td className="min-w-48 px-6 py-3">
                      <span
                        className={cn(
                          "text-gray-900 text-sm dark:text-white",
                          category.budget != null &&
                            category.monthSpent > category.budget &&
                            "font-semibold text-red-600 dark:text-red-400",
                        )}
                      >
                        <Masked>{formatCurrency(category.monthSpent)}</Masked>
                        {category.budget != null && (
                          <>
                            {" "}
                            / <Masked>{formatCurrency(category.budget)}</Masked>
                          </>
                        )}
                      </span>
                      {category.budget != null && (
                        <ProgressBar
                          className="mt-1"
                          value={category.monthSpent}
                          max={category.budget}
                          over={category.monthSpent > category.budget}
                        />
                      )}
                    </td>
                    <td className="px-6 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 font-medium text-blue-700 text-sm dark:bg-blue-900/30 dark:text-blue-300">
                        {category.transactionCount}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <span className="font-semibold text-gray-900 dark:text-white">
                        <Masked>{formatCurrency(category.totalAmount)}</Masked>
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleEdit(category)}
                          className="rounded-lg p-2 transition hover:bg-gray-100 dark:hover:bg-gray-800"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        </button>
                        <button
                          onClick={() => handleDelete(category.id)}
                          className="rounded-lg p-2 transition hover:bg-red-100 dark:hover:bg-red-900/30"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                        </button>
                      </div>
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
            No categories yet. Create one to organize your transactions.
          </p>
        </div>
      )}

      {/* Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 dark:bg-[#0F0F12]">
            <h2 className="mb-4 font-bold text-2xl text-gray-900 dark:text-white">
              {editingId ? "Edit Category" : "Create Category"}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                  Category Name
                </label>
                <input
                  type="text"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="e.g., Groceries, Transportation, Entertainment"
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

              {!editingId && (
                <div>
                  <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                    Type
                  </label>
                  <select
                    value={categoryType}
                    onChange={(e) =>
                      setCategoryType(e.target.value as "expense" | "income")
                    }
                    className={cn(
                      "w-full rounded-lg border border-gray-300 dark:border-gray-700",
                      "bg-white dark:bg-gray-900",
                      "px-3 py-2",
                      "text-gray-900 dark:text-white",
                      "focus:outline-none focus:ring-2 focus:ring-blue-500",
                    )}
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
              )}

              {categoryType === "expense" && (
                <div>
                  <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
                    Monthly Budget (optional)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="Leave empty for no limit"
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
              )}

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
