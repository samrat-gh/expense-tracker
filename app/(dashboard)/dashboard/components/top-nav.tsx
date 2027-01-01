"use client";

import {
  Bell,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  LogOut,
  RotateCcw,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { productConfig } from "@/data/config";
import { useCustomAuth } from "@/hooks/useCustomAuth";
import { resetTransactions } from "@/lib/actions/user";
import { signOut } from "@/lib/auth-client";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function TopNav() {
  const { user } = useCustomAuth();
  const avatar = user?.image || "/default-avatar.png";
  const [resetOpen, setResetOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [resetting, setResetting] = useState(false);
  // Hidden on every page load; the class lives on <html> so it survives
  // client navigation and reaches server-rendered amounts too.
  const [showAmounts, setShowAmounts] = useState(false);
  const toggleAmounts = () => {
    document.documentElement.classList.toggle("show-amounts", !showAmounts);
    setShowAmounts(!showAmounts);
  };

  const reset = async () => {
    setResetting(true);
    const res = await resetTransactions();
    setResetting(false);
    if (!res.success) return toast.error(res.message);
    // Reload so every page's cached totals and lists start from zero.
    window.location.reload();
  };
  const breadcrumbs: BreadcrumbItem[] = [
    { label: productConfig.name, href: "/" },
    { label: "dashboard", href: "/dashboard" },
  ];

  return (
    <nav className="flex h-full items-center justify-between border-gray-200 border-b bg-white px-3 sm:px-6 dark:border-[#1F1F23] dark:bg-[#0F0F12]">
      <div className="hidden max-w-[300px] items-center space-x-1 truncate font-medium text-sm sm:flex">
        {breadcrumbs.map((item, index) => (
          <div key={item.label} className="flex items-center">
            {index > 0 && (
              <ChevronRight className="mx-1 h-4 w-4 text-gray-500 dark:text-gray-400" />
            )}
            {item.href ? (
              <Link
                href={item.href}
                className="text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-gray-100"
              >
                {item.label}
              </Link>
            ) : (
              <span className="text-gray-900 dark:text-gray-100">
                {item.label}
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-2 sm:ml-0 sm:gap-4">
        <button
          type="button"
          className="rounded-full p-1.5 transition-colors hover:bg-gray-100 sm:p-2 dark:hover:bg-[#1F1F23]"
        >
          <Bell className="h-4 w-4 text-gray-600 sm:h-5 sm:w-5 dark:text-gray-300" />
        </button>

        <button
          type="button"
          onClick={toggleAmounts}
          aria-label={showAmounts ? "Hide amounts" : "Show amounts"}
          aria-pressed={showAmounts}
          className="rounded-full p-1.5 transition-colors hover:bg-gray-100 sm:p-2 dark:hover:bg-[#1F1F23]"
        >
          {showAmounts ? (
            <EyeOff className="h-4 w-4 text-gray-600 sm:h-5 sm:w-5 dark:text-gray-300" />
          ) : (
            <Eye className="h-4 w-4 text-gray-600 sm:h-5 sm:w-5 dark:text-gray-300" />
          )}
        </button>

        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Account menu"
          >
            <Image
              src={avatar}
              alt=""
              placeholder="blur"
              blurDataURL={"/spinner.webp"}
              width={32}
              height={32}
              className="h-8 w-8 cursor-pointer rounded-full object-cover ring-2 ring-gray-200 dark:ring-[#2B2B30]"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-64 max-w-[calc(100vw-1.5rem)]"
          >
            <DropdownMenuLabel className="flex items-center gap-3 py-2 font-normal">
              <Image
                src={avatar}
                alt=""
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0">
                <p className="truncate font-medium text-sm">
                  {user?.name || "Account"}
                </p>
                <p className="truncate text-muted-foreground text-xs">
                  {user?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="py-2.5 sm:py-1.5">
              <Link href="/dashboard/help">
                <HelpCircle />
                Help
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-2.5 sm:py-1.5"
              onSelect={() => {
                setConfirm("");
                setResetOpen(true);
              }}
            >
              <RotateCcw />
              Reset data
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="py-2.5 sm:py-1.5"
              onSelect={() =>
                signOut({
                  // Full reload so no signed-in state lingers client-side.
                  fetchOptions: {
                    onSuccess: () => window.location.assign("/"),
                  },
                })
              }
            >
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Dialog open={resetOpen} onOpenChange={setResetOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reset all transactions?</DialogTitle>
              <DialogDescription>
                Deletes every transaction and recurring rule and sets all
                balances back to 0. Accounts and categories stay.{" "}
                <a href="/api/user/export" className="underline">
                  Download a CSV backup
                </a>{" "}
                first if you might need them.
              </DialogDescription>
              <p className="font-medium text-destructive text-sm">
                This cannot be undone.
              </p>
            </DialogHeader>
            <Input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder='Type "reset" to confirm'
              aria-label='Type "reset" to confirm'
              autoComplete="off"
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setResetOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={confirm.trim().toLowerCase() !== "reset" || resetting}
                onClick={reset}
              >
                {resetting ? "Resetting..." : "Reset"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </nav>
  );
}
