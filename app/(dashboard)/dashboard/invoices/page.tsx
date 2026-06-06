import { FileText, Send } from "lucide-react";
import { cn } from "@/lib/utils";

export default function InvoicesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
          Invoices
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Create and manage invoices for your clients
        </p>
      </div>

      <div
        className={cn(
          "flex flex-col items-center justify-center py-24",
          "rounded-xl border border-gray-200 bg-white dark:border-[#1F1F23] dark:bg-[#0F0F12]",
        )}
      >
        <div className="mb-4 rounded-full bg-purple-100 p-4 dark:bg-purple-900/30">
          <FileText className="h-8 w-8 text-purple-600 dark:text-purple-400" />
        </div>
        <h2 className="mb-2 font-semibold text-gray-900 text-xl dark:text-white">
          Invoices coming soon
        </h2>
        <p className="max-w-sm text-center text-gray-500 text-sm dark:text-gray-400">
          Generate professional invoices, track payments, and manage client
          billing — built for freelancers and creators.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: FileText,
              label: "Create invoices",
              desc: "Professional PDF invoices in seconds",
            },
            {
              icon: Send,
              label: "Send to clients",
              desc: "Email directly from the app",
            },
            {
              icon: FileText,
              label: "Track payments",
              desc: "Know which invoices are paid or overdue",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-gray-100 p-4 text-center dark:border-gray-800"
            >
              <item.icon className="mx-auto mb-2 h-5 w-5 text-gray-400" />
              <p className="font-medium text-gray-900 text-sm dark:text-white">
                {item.label}
              </p>
              <p className="mt-1 text-gray-500 text-xs dark:text-gray-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
