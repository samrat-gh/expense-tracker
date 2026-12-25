"use server";

import { getSession } from "@/lib/auth-server";
import { fromPaisa, toOptionalPaisa } from "@/lib/currency";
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

export async function createAccount(
  name: string,
  type: string,
  target?: number | null,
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

    const account = await prisma.userAccount.create({
      data: {
        userId: session.user.id,
        name,
        type,
        target: targetPaisa,
      },
    });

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
