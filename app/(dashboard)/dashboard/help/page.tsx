import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "How do I add a transaction?",
    a: "Click the + button in the bottom-right corner of the dashboard, or go to Transactions and click 'Add Transaction'. Fill in the account, category, amount, and type (Credit/Debit).",
  },
  {
    q: "What is the difference between Credit and Debit?",
    a: "Credit means money coming in (income, deposits). Debit means money going out (expenses, withdrawals). Your account balance is calculated as total Credits minus total Debits.",
  },
  {
    q: "How do I create a new account?",
    a: "Go to Accounts and click 'Add Account'. You can name it and choose a type (Savings, Investment, Checking, or Other). Each account tracks its own transactions.",
  },
  {
    q: "Can I delete a category that has transactions?",
    a: "No — categories with existing transactions cannot be deleted to preserve your transaction history. You can rename the category instead.",
  },
  {
    q: "How is my account balance calculated?",
    a: "Balance = sum of all Credit transactions − sum of all Debit transactions for that account. There is no stored balance; it is always computed live from your transaction history.",
  },
  {
    q: "How do I reset categories to defaults?",
    a: "Go to Categories and click 'Reset to Defaults'. This will remove all custom categories and restore the default set (Personal, Food, Clothing, Family Expenses).",
  },
];

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
          Help
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Frequently asked questions and getting started guide
        </p>
      </div>

      <div className="space-y-3">
        {faqs.map((faq) => (
          <div
            key={faq.q}
            className={cn(
              "rounded-xl border border-gray-200 bg-white p-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]",
            )}
          >
            <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">
              {faq.q}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed dark:text-gray-400">
              {faq.a}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
