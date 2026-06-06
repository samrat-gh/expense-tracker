"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getUserCurrency, updateUserCurrency } from "@/lib/actions/user";
import { cn } from "@/lib/utils";

const CURRENCIES = [
  { code: "NPR", label: "Nepalese Rupee (NPR)" },
  { code: "USD", label: "US Dollar (USD)" },
  { code: "EUR", label: "Euro (EUR)" },
  { code: "GBP", label: "British Pound (GBP)" },
  { code: "INR", label: "Indian Rupee (INR)" },
  { code: "AUD", label: "Australian Dollar (AUD)" },
  { code: "CAD", label: "Canadian Dollar (CAD)" },
  { code: "JPY", label: "Japanese Yen (JPY)" },
];

export default function SettingsPage() {
  const [currency, setCurrency] = useState("NPR");
  const [saving, setSaving] = useState(false);

  const loadCurrency = useCallback(async () => {
    const result = await getUserCurrency();
    if (result.success && result.data) {
      setCurrency(result.data.currency);
    }
  }, []);

  useEffect(() => {
    loadCurrency();
  }, [loadCurrency]);

  const handleSave = async () => {
    setSaving(true);
    const result = await updateUserCurrency(currency);
    if (result.success) {
      toast.success("Settings saved");
    } else {
      toast.error(result.message || "Failed to save");
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Manage your account preferences
        </p>
      </div>

      <div className="max-w-lg rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]">
        <h2 className="mb-4 font-semibold text-gray-900 dark:text-white">
          Currency
        </h2>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block font-medium text-gray-700 text-sm dark:text-gray-300">
              Default Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={cn(
                "w-full rounded-lg border border-gray-300 dark:border-gray-700",
                "bg-white dark:bg-gray-900",
                "px-3 py-2",
                "text-gray-900 dark:text-white",
                "focus:outline-none focus:ring-2 focus:ring-blue-500",
              )}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={cn(
              "rounded-lg px-4 py-2",
              "bg-zinc-900 dark:bg-zinc-50",
              "text-zinc-50 dark:text-zinc-900",
              "font-medium text-sm",
              "hover:bg-zinc-800 dark:hover:bg-zinc-200",
              "transition-colors duration-200",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
