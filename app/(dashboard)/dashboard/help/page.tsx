import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "How do I add a transaction?",
    a: "Click the + button, or Add Transaction on the Transactions page. The fastest way is the quick entry box at the top: type or say something like '500 momo esewa', 'received 65000 salary in bank' or 'transfer 2000 from bank to khalti yesterday', then press Enter to fill the form. Check it and press Enter again to save.",
  },
  {
    q: "How does voice entry work?",
    a: "Tap the mic in the quick entry box and speak. It uses your browser's built-in speech recognition (works in Chrome and Edge, not Firefox). Use the EN/ने button next to the mic to switch the listening language.",
  },
  {
    q: "What are Credit, Debit and Transfer?",
    a: "Credit is money coming in, Debit is money going out. Transfer moves money between your own accounts (bank to eSewa, cash to savings) and is never counted as income or expense. Investing is a Transfer to an investment account.",
  },
  {
    q: "What is a refund?",
    a: "A Credit against an expense category, for example getting money back for food. It reduces that category's spending instead of counting as income.",
  },
  {
    q: "What is a one-off transaction?",
    a: "Mark a transaction one-off when it isn't part of your normal spending or income, like a big yearly purchase or a single gig payment. It still affects balances but is kept out of regular-spend analysis.",
  },
  {
    q: "How is my account balance calculated?",
    a: "Live from your transactions: Credits and incoming Transfers add, Debits and outgoing Transfers subtract. There is no stored balance. To set a starting balance or fix a mismatch, edit the account and type its real balance: the difference is posted as a balance adjustment, which never counts as income or expense.",
  },
  {
    q: "What account types are there?",
    a: "Cash, Bank, Wallet (eSewa, Khalti), Savings, Investment and Lent out. Give an account a target amount to turn it into a savings goal.",
  },
  {
    q: "How do I track money I lent someone?",
    a: "Create a 'Lent out' account once. Lending is a Transfer from your wallet to it, tagged with the person's name; quick entry understands 'lent 2000 to ram from esewa'. Repayment is a Transfer back with the same tag ('ram paid back 500'). The Lent out account shows how much each person still owes. If someone never pays, record a Debit from Lent out in your Lend/Split category to write it off as an expense.",
  },
  {
    q: "How do budgets work?",
    a: "Set a monthly budget on any expense category in Categories. Progress resets each calendar month (Nepal time).",
  },
  {
    q: "How do recurring transactions work?",
    a: "Add a weekly, monthly or yearly rule in Recurring, such as your salary or rent. Due transactions are posted automatically the next time you open the Dashboard.",
  },
  {
    q: "Can I delete a category that has transactions?",
    a: "No, to keep your history. Rename it instead. Reset to Defaults also keeps any category that has transactions; it only removes unused ones and adds missing defaults.",
  },
  {
    q: "How do I export my data?",
    a: "On the Transactions page, click Export CSV to download every transaction as a CSV file.",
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
