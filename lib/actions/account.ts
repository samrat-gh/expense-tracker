"use server";

import { getSession } from "@/lib/auth-server";
import { fromPaisa, toOptionalPaisa, toPaisa } from "@/lib/currency";
import { accountBalance, owedBy } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";
import { postDueRecurring } from "@/lib/recurring";

export async function getAccounts() {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
        data: null,
      };
    }

    await postDueRecurring(session.user.id);

    const accounts = await prisma.userAccount.findMany({
      where: { userId: session.user.id },
      include: {
        transactions: { select: { amount: true, type: true, tags: true } },
        transfersIn: { select: { amount: true, type: true, tags: true } },
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });

    // Calculate balance for each account
    const accountsWithBalance = accounts.map((account) => {
      const balance = accountBalance(account.transactions, account.transfersIn);

      return {
        id: account.id,
        name: account.name,
        type: account.type,
        balance: fromPaisa(balance),
        target: account.target == null ? null : fromPaisa(account.target),
        owed:
          account.type === "lent"
            ? owedBy(account.transactions, account.transfersIn).map((o) => ({
                ...o,
                amount: fromPaisa(o.amount),
              }))
            : [],
        isDefault: account.isDefault,
        createdAt: account.createdAt,
      };
    });

    return {
      success: true,
      data: accountsWithBalance,
    };
  } catch (error) {
    console.error("Error fetching accounts:", error);
    return {
      success: false,
      message: "Failed to fetch accounts",
      data: null,
    };
  }
}

// Posts the gap between the computed and the real balance as a Credit/Debit
// with no category, which summaries skip: starting balances, or fixing drift.
async function adjustBalance(
  userId: string,
  accountId: string,
  rupees: number,
) {
  const [own, transfersIn] = await Promise.all([
    prisma.transaction.findMany({
      where: { accountId },
      select: { amount: true, type: true },
    }),
    prisma.transaction.findMany({
      where: { toAccountId: accountId, type: "Transfer" },
      select: { amount: true, type: true },
    }),
  ]);
  const diff = toPaisa(rupees) - accountBalance(own, transfersIn);
  if (diff === 0) return;
  await prisma.transaction.create({
    data: {
      userId,
      accountId,
      amount: Math.abs(diff),
      type: diff > 0 ? "Credit" : "Debit",
      remarks: "Balance adjustment",
    },
  });
}

const validBalance = (b?: number | null) => b == null || Number.isFinite(b);

export async function createAccount(
  name: string,
  type: string,
  target?: number | null,
  balance?: number | null, // rupees; starting balance
) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    if (!name || !type) {
      return {
        success: false,
        message: "Name and type are required",
      };
    }

    const targetPaisa = toOptionalPaisa(target);
    if (targetPaisa === undefined) {
      return { success: false, message: "Invalid goal amount" };
    }
    if (!validBalance(balance)) {
      return { success: false, message: "Invalid balance" };
    }

    const account = await prisma.userAccount.create({
      data: {
        userId: session.user.id,
        name,
        type,
        target: targetPaisa,
      },
    });
    if (balance != null) {
      await adjustBalance(session.user.id, account.id, balance);
    }

    return {
      success: true,
      data: account,
      message: "Account created successfully",
    };
  } catch (error) {
    console.error("Error creating account:", error);
    return {
      success: false,
      message: "Failed to create account",
    };
  }
}

export async function updateAccount(
  accountId: string,
  name: string,
  type: string,
  target?: number | null,
  balance?: number | null, // rupees; posts an adjustment if it differs
) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    const targetPaisa = toOptionalPaisa(target);
    if (targetPaisa === undefined) {
      return { success: false, message: "Invalid goal amount" };
    }
    if (!validBalance(balance)) {
      return { success: false, message: "Invalid balance" };
    }

    const account = await prisma.userAccount.findFirst({
      where: {
        id: accountId,
        userId: session.user.id,
      },
    });

    if (!account) {
      return {
        success: false,
        message: "Account not found",
      };
    }

    const updated = await prisma.userAccount.update({
      where: { id: accountId },
      data: { name, type, target: targetPaisa },
    });
    if (balance != null) {
      await adjustBalance(session.user.id, accountId, balance);
    }

    return {
      success: true,
      data: updated,
      message: "Account updated successfully",
    };
  } catch (error) {
    console.error("Error updating account:", error);
    return {
      success: false,
      message: "Failed to update account",
    };
  }
}

export async function deleteAccount(accountId: string) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    const account = await prisma.userAccount.findFirst({
      where: {
        id: accountId,
        userId: session.user.id,
      },
    });

    if (!account) {
      return {
        success: false,
        message: "Account not found",
      };
    }

    await prisma.userAccount.delete({
      where: { id: accountId },
    });

    return {
      success: true,
      message: "Account deleted successfully",
    };
  } catch (error) {
    console.error("Error deleting account:", error);
    return {
      success: false,
      message: "Failed to delete account",
    };
  }
}
