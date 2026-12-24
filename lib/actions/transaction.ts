"use server";

import type { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth-server";
import { fromPaisa, toPaisa } from "@/lib/currency";
import {
  FREQUENCIES,
  type Frequency,
  fromDateInput,
  monthRange,
  toDateInput,
} from "@/lib/date";
import { summarize, type TransactionType } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";
import { nextDateAfter, postDueRecurring } from "@/lib/recurring";
import { normalizeTags } from "@/lib/tags";

export interface TransactionInput {
  accountId: string;
  toAccountId?: string; // Transfer only
  categoryId?: string; // required unless Transfer
  amount: number; // rupees
  type: TransactionType;
  remarks?: string;
  isOneOff?: boolean;
  date?: string; // "YYYY-MM-DD", Nepal time; defaults to now
  tags?: string[];
  repeat?: Frequency; // create only: also make a recurring rule
}

const include = { account: true, toAccount: true, category: true } as const;

// Validates input against the user's own accounts/categories and returns the
// Prisma data to write, or an error message.
async function toTransactionData(userId: string, input: TransactionInput) {
  const { accountId, toAccountId, categoryId, amount, type } = input;

  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    return { error: "Invalid amount" };
  }
  if (!["Credit", "Debit", "Transfer"].includes(type)) {
    return { error: "Invalid type" };
  }

  let date: Date | undefined;
  if (input.date) {
    const parsed = fromDateInput(input.date);
    if (!parsed) return { error: "Invalid date" };
    date = parsed;
  }

  const isTransfer = type === "Transfer";
  if (isTransfer && (!toAccountId || toAccountId === accountId)) {
    return { error: "Pick two different accounts for a transfer" };
  }
  if (!isTransfer && !categoryId) {
    return { error: "Category is required" };
  }

  const accountIds = isTransfer
    ? [accountId, toAccountId as string]
    : [accountId];
  const [accountCount, category] = await Promise.all([
    prisma.userAccount.count({ where: { id: { in: accountIds }, userId } }),
    isTransfer
      ? null
      : prisma.category.findFirst({ where: { id: categoryId, userId } }),
  ]);

  if (accountCount !== accountIds.length) return { error: "Account not found" };
  if (!isTransfer && !category) return { error: "Category not found" };

  return {
    data: {
      accountId,
      toAccountId: isTransfer ? (toAccountId as string) : null,
      categoryId: isTransfer ? null : (categoryId as string),
      amount: toPaisa(amount),
      type,
      remarks: input.remarks || null,
      // Only spends can be one-off spends.
      isOneOff: type === "Debit" && Boolean(input.isOneOff),
      tags: normalizeTags(input.tags),
      ...(date && { date }),
    },
  };
}

export async function createTransaction(input: TransactionInput) {
  try {
    const session = await getSession();
    if (!session) return { success: false, message: "Unauthorized" };

    const result = await toTransactionData(session.user.id, input);
    if ("error" in result) return { success: false, message: result.error };
    if (input.repeat && !FREQUENCIES.includes(input.repeat)) {
      return { success: false, message: "Invalid repeat frequency" };
    }

    const userId = session.user.id;
    const transaction = await prisma.$transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: { ...result.data, userId },
        include,
      });
      if (input.repeat) {
        const { isOneOff: _, ...rule } = result.data;
        const anchorDay = Number(toDateInput(created.date).slice(8));
        await tx.recurringTransaction.create({
          data: {
            ...rule,
            userId,
            frequency: input.repeat,
            anchorDay,
            nextDate: nextDateAfter(created.date, input.repeat, anchorDay),
          },
        });
      }
      return created;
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

export async function updateTransaction(
  transactionId: string,
  input: TransactionInput,
) {
  try {
    const session = await getSession();
    if (!session) return { success: false, message: "Unauthorized" };

    const existing = await prisma.transaction.findFirst({
      where: { id: transactionId, userId: session.user.id },
    });
    if (!existing) return { success: false, message: "Transaction not found" };

    const result = await toTransactionData(session.user.id, input);
    if ("error" in result) return { success: false, message: result.error };

    const transaction = await prisma.transaction.update({
      where: { id: transactionId },
      data: result.data,
      include,
    });

    return {
      success: true,
      message: "Transaction updated successfully",
      data: { ...transaction, amount: fromPaisa(transaction.amount) },
    };
  } catch (err) {
    console.error("Error updating transaction:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
    };
  }
}

export interface TransactionFilters {
  q?: string; // matches remarks, category name, or an exact tag
  tag?: string;
  accountId?: string; // either side of a transfer
  categoryId?: string;
  type?: TransactionType;
  month?: string; // "YYYY-MM", Nepal time
}

function filterWhere(userId: string, f: TransactionFilters = {}) {
  const where: Prisma.TransactionWhereInput = { userId };
  const and: Prisma.TransactionWhereInput[] = [];

  const q = f.q?.trim();
  if (q) {
    and.push({
      OR: [
        { remarks: { contains: q, mode: "insensitive" } },
        { category: { is: { name: { contains: q, mode: "insensitive" } } } },
        { tags: { has: q.toLowerCase() } },
      ],
    });
  }
  if (f.accountId) {
    and.push({
      OR: [{ accountId: f.accountId }, { toAccountId: f.accountId }],
    });
  }
  if (f.categoryId) where.categoryId = f.categoryId;
  if (f.tag) where.tags = { has: f.tag.toLowerCase() };
  if (f.type) where.type = f.type;
  if (f.month) {
    const first = fromDateInput(`${f.month}-01`);
    if (first) {
      const { start, end } = monthRange(first);
      where.date = { gte: start, lt: end };
    }
  }

  if (and.length) where.AND = and;
  return where;
}

export async function getTransactions(
  limit = 10,
  offset = 0,
  filters?: TransactionFilters,
) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
        data: null,
      };
    }

    if (offset === 0) await postDueRecurring(session.user.id);

    const where = filterWhere(session.user.id, filters);
    const transactions = await prisma.transaction.findMany({
      where,
      // Backdated entries share a midnight timestamp; newest-entered first.
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: limit,
      skip: offset,
      include,
    });

    const [total, sums] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.groupBy({
        by: ["type"],
        where,
        _sum: { amount: true },
      }),
    ]);
    // Money in/out for the filtered set, e.g. net per client tag.
    const sumOf = (type: string) =>
      fromPaisa(sums.find((g) => g.type === type)?._sum.amount ?? 0);

    return {
      success: true,
      data: {
        transactions: transactions.map((t) => ({
          ...t,
          amount: fromPaisa(t.amount),
        })),
        total,
        totals: { in: sumOf("Credit"), out: sumOf("Debit") },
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

// Current month (Nepal time) income/expense, transfers excluded, refunds
// netted against expense.
export async function getTransactionSummary() {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, data: null, message: "Unauthorized" };
    }

    await postDueRecurring(session.user.id);

    const { start, end } = monthRange();
    const transactions = await prisma.transaction.findMany({
      where: { userId: session.user.id, date: { gte: start, lt: end } },
      include: { category: true },
    });

    const s = summarize(transactions);

    return {
      success: true,
      data: {
        totalCredit: fromPaisa(s.income),
        totalDebit: fromPaisa(s.expense),
        oneOffDebit: fromPaisa(s.oneOffExpense),
        net: fromPaisa(s.net),
        savingsRate: s.savingsRate,
        incomeSources: s.incomeSources.map((c) => ({
          ...c,
          amount: fromPaisa(c.amount),
        })),
        transactionCount: transactions.length,
        topCategories: s.topCategories.map((c) => ({
          ...c,
          amount: fromPaisa(c.amount),
        })),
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
