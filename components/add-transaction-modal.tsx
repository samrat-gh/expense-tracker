"use client";

import { useRouter } from "next/navigation";
import type React from "react";
import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/loading-spinner";
import QuickEntry from "@/components/quick-entry";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createTransaction,
  type TransactionInput,
  updateTransaction,
} from "@/lib/actions/transaction";
import { FREQUENCIES, type Frequency, toDateInput } from "@/lib/date";
import type { TransactionType } from "@/lib/ledger";
import { parseTags } from "@/lib/tags";
import { cn } from "@/lib/utils";
import type { ParsedEntry } from "@/lib/voice";

interface Option {
  id: string;
  name: string;
  type: string;
}

export interface EditableTransaction {
  id: string;
  accountId: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  amount: number;
  type: string;
  remarks?: string | null;
  isOneOff?: boolean;
  tags?: string[];
  date: Date | string;
}

interface AddTransactionModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: EditableTransaction; // edit mode when set
  defaultType?: TransactionType; // new transactions only
  onSaved?: () => void;
}

const TYPES: { value: TransactionType; label: string }[] = [
  { value: "Debit", label: "Expense" },
  { value: "Credit", label: "Income" },
  { value: "Transfer", label: "Transfer" },
];

const fieldClass =
  "w-full rounded-md border border-input px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

const emptyForm = () => ({
  accountId: "",
  toAccountId: "",
  categoryId: "",
  amount: "",
  type: "Debit" as TransactionType,
  remarks: "",
  isOneOff: false,
  date: toDateInput(),
  tags: "",
  repeat: "" as Frequency | "",
});

const formFrom = (t: EditableTransaction) => ({
  accountId: t.accountId,
  toAccountId: t.toAccountId ?? "",
  categoryId: t.categoryId ?? "",
  amount: String(t.amount),
  type: t.type as TransactionType,
  remarks: t.remarks ?? "",
  isOneOff: Boolean(t.isOneOff),
  date: toDateInput(t.date),
  tags: (t.tags ?? []).join(", "),
  repeat: "" as Frequency | "",
});

export default function AddTransactionModal({
  isOpen,
  onOpenChange,
  transaction,
  defaultType = "Debit",
  onSaved,
}: AddTransactionModalProps) {
  const router = useRouter();
  const amountId = useId();
  const accountId = useId();
  const toAccountId = useId();
  const categoryId = useId();
  const dateId = useId();
  const remarksId = useId();
  const tagsId = useId();
  const repeatId = useId();

  const [accounts, setAccounts] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [formData, setFormData] = useState(emptyForm);

  const fetchData = useCallback(async () => {
    setFetching(true);
    try {
      const [accountsRes, categoriesRes] = await Promise.all([
        fetch("/api/user/accounts"),
        fetch("/api/user/categories"),
      ]);
      const accountList: Option[] = accountsRes.ok
        ? ((await accountsRes.json()).data ?? [])
        : [];
      setAccounts(accountList);
      if (categoriesRes.ok) {
        setCategories((await categoriesRes.json()).data ?? []);
      }
      // Default account is sorted first; preselect it for fast entry.
      setFormData((prev) =>
        prev.accountId || !accountList[0]
          ? prev
          : { ...prev, accountId: accountList[0].id },
      );
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setFormData(
      transaction
        ? formFrom(transaction)
        : { ...emptyForm(), type: defaultType },
    );
    fetchData();
  }, [isOpen, transaction, defaultType, fetchData]);

  const set = (patch: Partial<ReturnType<typeof emptyForm>>) =>
    setFormData((prev) => ({ ...prev, ...patch }));

  const isTransfer = formData.type === "Transfer";

  // Fill only what the sentence mentioned; keep the rest as picked.
  const applyParsed = (e: ParsedEntry) =>
    setFormData((prev) => ({
      ...prev,
      type: e.type,
      ...(e.amount !== undefined && { amount: String(e.amount) }),
      ...(e.accountId && { accountId: e.accountId }),
      ...(e.toAccountId && { toAccountId: e.toAccountId }),
      ...(e.categoryId && { categoryId: e.categoryId }),
      date: toDateInput(new Date(Date.now() - e.daysAgo * 86_400_000)),
      remarks: prev.remarks || e.remarks,
      ...(e.tags && { tags: e.tags.join(", ") }),
    }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const amount = Number.parseFloat(formData.amount);
    if (!formData.accountId || !(amount > 0)) {
      toast.warning("Please fill in all required fields");
      return;
    }
    if (isTransfer ? !formData.toAccountId : !formData.categoryId) {
      toast.warning(
        isTransfer ? "Pick the account to move money to" : "Pick a category",
      );
      return;
    }

    const input: TransactionInput = {
      accountId: formData.accountId,
      toAccountId: isTransfer ? formData.toAccountId : undefined,
      categoryId: isTransfer ? undefined : formData.categoryId,
      amount,
      type: formData.type,
      remarks: formData.remarks || undefined,
      isOneOff: formData.isOneOff,
      date: formData.date,
      tags: parseTags(formData.tags),
      repeat: formData.repeat || undefined,
    };

    setLoading(true);
    try {
      const result = transaction
        ? await updateTransaction(transaction.id, input)
        : await createTransaction(input);

      if (result.success) {
        toast.success(
          transaction ? "Transaction updated" : "Transaction added",
        );
        onOpenChange(false);
        onSaved?.();
        router.refresh();
      } else {
        toast.error(result.message || "Failed to save transaction");
      }
    } catch (error) {
      console.error("Error saving transaction:", error);
      toast.error("An error occurred while saving the transaction");
    } finally {
      setLoading(false);
    }
  };

  const accountOptions = (exclude?: string) =>
    accounts
      .filter((acc) => acc.id !== exclude)
      .map((acc) => (
        <option key={acc.id} value={acc.id}>
          {acc.name}
        </option>
      ));

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-sm bg-neutral-800">
        <DialogHeader>
          <DialogTitle>
            {transaction ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
        </DialogHeader>

        {fetching ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!transaction && (
              <QuickEntry
                accounts={accounts}
                categories={categories}
                onParsed={applyParsed}
              />
            )}

            {/* Type */}
            <div className="grid grid-cols-3 gap-1 rounded-md border border-input p-1">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => set({ type: t.value })}
                  className={cn(
                    "rounded px-2 py-1.5 text-sm transition-colors",
                    formData.type === t.value
                      ? "bg-purple-600 text-white"
                      : "hover:bg-neutral-700",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor={amountId}>Amount</Label>
              <Input
                id={amountId}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={formData.amount}
                onChange={(e) => set({ amount: e.target.value })}
                autoFocus={Boolean(transaction)}
                required
              />
            </div>

            {/* Account(s) */}
            <div className={cn(isTransfer && "grid grid-cols-2 gap-2")}>
              <div className="space-y-2">
                <label htmlFor={accountId}>
                  {isTransfer ? "From" : "Account"}
                </label>
                <select
                  id={accountId}
                  value={formData.accountId}
                  onChange={(e) => set({ accountId: e.target.value })}
                  className={fieldClass}
                  required
                >
                  <option value="" disabled>
                    Select account
                  </option>
                  {accountOptions()}
                </select>
              </div>
              {isTransfer && (
                <div className="space-y-2">
                  <label htmlFor={toAccountId}>To</label>
                  <select
                    id={toAccountId}
                    value={formData.toAccountId}
                    onChange={(e) => set({ toAccountId: e.target.value })}
                    className={fieldClass}
                    required
                  >
                    <option value="" disabled>
                      Select account
                    </option>
                    {accountOptions(formData.accountId)}
                  </select>
                </div>
              )}
            </div>

            {/* Category */}
            {!isTransfer && (
              <div className="space-y-2">
                <label htmlFor={categoryId}>Category</label>
                <select
                  id={categoryId}
                  value={formData.categoryId}
                  onChange={(e) => set({ categoryId: e.target.value })}
                  className={fieldClass}
                  required
                >
                  <option value="" disabled>
                    Select category
                  </option>
                  {["expense", "income"].map((group) => (
                    <optgroup
                      key={group}
                      label={group === "expense" ? "Expense" : "Income"}
                    >
                      {categories
                        .filter((c) => c.type === group)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
                {formData.type === "Credit" &&
                  categories.find((c) => c.id === formData.categoryId)?.type ===
                    "expense" && (
                    <p className="text-muted-foreground text-xs">
                      Counts as a refund: reduces this category's spending.
                    </p>
                  )}
              </div>
            )}

            {/* Date */}
            <div className="space-y-2">
              <Label htmlFor={dateId}>Date</Label>
              <Input
                id={dateId}
                type="date"
                value={formData.date}
                max={toDateInput()}
                onChange={(e) => set({ date: e.target.value })}
                required
              />
            </div>

            {/* Remarks */}
            <div className="space-y-2">
              <Label htmlFor={remarksId}>Remarks (Optional)</Label>
              <textarea
                id={remarksId}
                placeholder="Add notes..."
                value={formData.remarks}
                onChange={(e) => set({ remarks: e.target.value })}
                className={cn(fieldClass, "placeholder:text-muted-foreground")}
                rows={2}
              />
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label htmlFor={tagsId}>Tags (Optional)</Label>
              <Input
                id={tagsId}
                placeholder="e.g. client a, bike"
                value={formData.tags}
                onChange={(e) => set({ tags: e.target.value })}
              />
            </div>

            {/* Repeat (new entries only; manage rules on the Recurring page) */}
            {!transaction && (
              <div className="space-y-2">
                <label htmlFor={repeatId}>Repeat</label>
                <select
                  id={repeatId}
                  value={formData.repeat}
                  onChange={(e) =>
                    set({ repeat: e.target.value as Frequency | "" })
                  }
                  className={fieldClass}
                >
                  <option value="">Don't repeat</option>
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f} className="capitalize">
                      {f[0].toUpperCase() + f.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* One-off */}
            {formData.type === "Debit" && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={formData.isOneOff}
                  onChange={(e) => set({ isOneOff: e.target.checked })}
                />
                One-time / occasion spend
              </label>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 cursor-pointer bg-purple-600 hover:bg-purple-700"
              >
                {loading ? "Saving..." : transaction ? "Save" : "Add"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
