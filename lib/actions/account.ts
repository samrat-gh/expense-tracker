"use server";

import { getSession } from "@/lib/auth-server";
import { fromPaisa } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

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

    const accounts = await prisma.userAccount.findMany({
      where: { userId: session.user.id },
      include: {
        transactions: {
          select: {
            amount: true,
            type: true,
          },
        },
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });

    // Calculate balance for each account
    const accountsWithBalance = accounts.map((account) => {
      const balance = account.transactions.reduce(
        (sum: number, tx: { type: string; amount: number }) => {
          return tx.type === "Credit" ? sum + tx.amount : sum - tx.amount;
        },
        0,
      );

      return {
        id: account.id,
        name: account.name,
        type: account.type,
        balance: fromPaisa(balance),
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

export async function getDefaultAccount() {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
        data: null,
      };
    }

    const defaultAccount = await prisma.userAccount.findFirst({
      where: {
        userId: session.user.id,
        isDefault: true,
      },
      include: {
        transactions: {
          select: {
            amount: true,
            type: true,
          },
        },
      },
    });

    if (!defaultAccount) {
      return {
        success: false,
        message: "No default account found",
        data: null,
      };
    }

    const balance = defaultAccount.transactions.reduce(
      (sum: number, tx: { type: string; amount: number }) => {
        return tx.type === "Credit" ? sum + tx.amount : sum - tx.amount;
      },
      0,
    );

    return {
      success: true,
      data: {
        id: defaultAccount.id,
        name: defaultAccount.name,
        type: defaultAccount.type,
        balance: fromPaisa(balance),
        isDefault: defaultAccount.isDefault,
      },
    };
  } catch (error) {
    console.error("Error fetching default account:", error);
    return {
      success: false,
      message: "Failed to fetch default account",
      data: null,
    };
  }
}

export async function createAccount(name: string, type: string) {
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

    const account = await prisma.userAccount.create({
      data: {
        userId: session.user.id,
        name,
        type,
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
) {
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

    const updated = await prisma.userAccount.update({
      where: { id: accountId },
      data: { name, type },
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
