import { Masked } from "@/components/masked";
import { cn } from "@/lib/utils";

// Bar filled to value/max, capped at 100%. `over` turns it red.
export function ProgressBar({
  value,
  max,
  over = false,
  className,
}: {
  value: number;
  max: number;
  over?: boolean;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cn(
        "h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full",
          over ? "bg-red-500" : "bg-gradient-to-r from-blue-500 to-purple-500",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function GoalProgress({
  balance,
  target,
  format,
}: {
  balance: number;
  target: number;
  format: (n: number) => string;
}) {
  const left = target - balance;
  return (
    <div className="mt-3 space-y-1">
      <ProgressBar value={balance} max={target} />
      <p className="text-gray-500 text-xs dark:text-gray-400">
        {left > 0 ? (
          <>
            {Math.max(0, Math.floor((balance / target) * 100))}% of{" "}
            <Masked>{format(target)}</Masked> · <Masked>{format(left)}</Masked>{" "}
            to go
          </>
        ) : (
          <>
            Goal of <Masked>{format(target)}</Masked> reached
          </>
        )}
      </p>
    </div>
  );
}
