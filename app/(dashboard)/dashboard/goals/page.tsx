import { Flag, Target } from "lucide-react";
import { cn } from "@/lib/utils";

export default function GoalsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-bold text-3xl text-gray-900 dark:text-white">
          Goals
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Set and track your financial savings goals
        </p>
      </div>

      <div
        className={cn(
          "flex flex-col items-center justify-center py-24",
          "rounded-xl border border-gray-200 bg-white dark:border-[#1F1F23] dark:bg-[#0F0F12]",
        )}
      >
        <div className="mb-4 rounded-full bg-blue-100 p-4 dark:bg-blue-900/30">
          <Flag className="h-8 w-8 text-blue-600 dark:text-blue-400" />
        </div>
        <h2 className="mb-2 font-semibold text-gray-900 text-xl dark:text-white">
          Goals coming soon
        </h2>
        <p className="max-w-sm text-center text-gray-500 text-sm dark:text-gray-400">
          Track your savings targets, emergency fund progress, and financial
          milestones — all in one place.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: Target,
              label: "Set targets",
              desc: "Define savings goals with deadlines",
            },
            {
              icon: Flag,
              label: "Track progress",
              desc: "See how close you are to each goal",
            },
            {
              icon: Target,
              label: "Stay motivated",
              desc: "Milestones and completion alerts",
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
