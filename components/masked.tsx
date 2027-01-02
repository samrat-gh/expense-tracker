import type { ReactNode } from "react";

// An amount shown as **** until the top nav's eye toggle adds .show-amounts
// to <html> (see globals.css). No hooks, so server components can use it.
export function Masked({ children }: { children: ReactNode }) {
  return (
    <span className="amount">
      <span>{children}</span>
    </span>
  );
}
