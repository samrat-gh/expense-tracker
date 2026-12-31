"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  type LucideIcon,
  Minus,
  SendHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import AddTransactionModal from "@/components/add-transaction-modal";
import type { TransactionType } from "@/lib/ledger";

const buttonClass =
  "flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-2 py-2.5 font-medium text-xs text-zinc-50 shadow-sm transition-all duration-200 hover:bg-zinc-800 hover:shadow sm:gap-2 sm:px-3 sm:py-2 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200";

const ACTIONS: { type: TransactionType; label: string; Icon: LucideIcon }[] = [
  { type: "Debit", label: "Spend", Icon: Minus },
  { type: "Transfer", label: "Send", Icon: SendHorizontal },
  { type: "Credit", label: "Top-up", Icon: ArrowDownLeft },
];

// Quick actions under the accounts card: each opens the transaction form
// preset to that type.
export default function AccountActions() {
  const [type, setType] = useState<TransactionType | null>(null);

  return (
    <div className="border-zinc-100 border-t p-2 dark:border-zinc-800">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ACTIONS.map(({ type: t, label, Icon }) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={buttonClass}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
        <Link href="/dashboard/accounts" className={buttonClass}>
          <ArrowRight className="h-3.5 w-3.5" />
          <span>More</span>
        </Link>
      </div>
      <AddTransactionModal
        isOpen={type !== null}
        onOpenChange={(open) => !open && setType(null)}
        defaultType={type ?? "Debit"}
      />
    </div>
  );
}
