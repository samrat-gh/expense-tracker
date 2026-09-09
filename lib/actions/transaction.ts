"use server";

import { getSession } from "@/lib/auth-server";
import { fromPaisa, toPaisa } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

export async function createTransaction(
  accountId: string,
  categoryId: string,
  amount: number,
  type: "Credit" | "Debit",
  method: "Cash" | "Online",
  remarks?: string,
  isOneOff = false,
) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    if (typeof amount !== "number" || amount <= 0) {
      return {
        success: false,
        message: "Invalid amount",
      };
    }

    const userId = session.user.id;

    // Verify account and category belong to user
    const [account, category] = await Promise.all([
      prisma.userAccount.findFirst({
        where: { id: accountId, userId },
      }),
      prisma.category.findFirst({
        where: { id: categoryId, userId },
      }),
    ]);

    if (!account || !category) {
      console.log(account, category);
      return {
        success: false,
        message: "Account or category not found",
      };
    }

    const transaction = await prisma.transaction.create({
      data: {
        userId,
        accountId,
        categoryId,
        amount: toPaisa(amount),
        type,
        method,
        remarks,
        isOneOff,
      },
      include: {
        account: true,
        category: true,
      },
    });

    return {
      success: true,
      message: "Transaction created successfully",
      data: { ...transaction, amount: fromPaisa(transaction.amount) },
    };
  } catch (err) {
    console.error("Error creating transaction:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
    };
  }
}

export async function getTransactions(limit = 10, offset = 0) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
        data: null,
      };
    }

    const transactions = await prisma.transaction.findMany({
      where: { userId: session.user.id },
      orderBy: { date: "desc" },
      take: limit,
      skip: offset,
      include: {
        account: true,
        category: true,
      },
    });

    const total = await prisma.transaction.count({
      where: { userId: session.user.id },
    });

    return {
      success: true,
      data: {
        transactions: transactions.map((t) => ({
          ...t,
          amount: fromPaisa(t.amount),
        })),
        total,
        limit,
        offset,
      },
    };
  } catch (err) {
    console.error("Error fetching transactions:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
      data: null,
    };
  }
}

export async function getTransactionSummary() {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, data: null, message: "Unauthorized" };
    }

    const transactions = await prisma.transaction.findMany({
      where: { userId: session.user.id },
      include: { category: true },
    });

    const totalCredit = transactions
      .filter((t) => t.type === "Credit")
      .reduce((sum, t) => sum + t.amount, 0);

    const totalDebit = transactions
      .filter((t) => t.type === "Debit")
      .reduce((sum, t) => sum + t.amount, 0);

    const categoryMap = new Map<
      string,
      { name: string; amount: number; count: number }
    >();
    for (const t of transactions) {
      const key = t.categoryId;
      const existing = categoryMap.get(key);
      if (existing) {
        existing.amount += t.amount;
        existing.count += 1;
      } else {
        categoryMap.set(key, {
          name: t.category?.name ?? "Uncategorized",
          amount: t.amount,
          count: 1,
        });
      }
    }

    const topCategories = Array.from(categoryMap.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)
      .map((c) => ({ ...c, amount: fromPaisa(c.amount) }));

    return {
      success: true,
      data: {
        totalCredit: fromPaisa(totalCredit),
        totalDebit: fromPaisa(totalDebit),
        net: fromPaisa(totalCredit - totalDebit),
        transactionCount: transactions.length,
        topCategories,
      },
    };
  } catch (err) {
    console.error("Error fetching transaction summary:", err);
    return { success: false, data: null, message: "Something went wrong" };
  }
}

export async function deleteTransaction(transactionId: string) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    const transaction = await prisma.transaction.findFirst({
      where: {
        id: transactionId,
        userId: session.user.id,
      },
    });

    if (!transaction) {
      return {
        success: false,
        message: "Transaction not found",
      };
    }

    await prisma.transaction.delete({
      where: { id: transactionId },
    });

    return {
      success: true,
      message: "Transaction deleted successfully",
    };
  } catch (err) {
    console.error("Error deleting transaction:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
    };
  }
}
