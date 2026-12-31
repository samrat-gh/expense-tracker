"use server";

import { getSession } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

const defaultCategories = [
  { name: "Food", type: "expense" },
  { name: "Groceries", type: "expense" },
  { name: "Travel", type: "expense" },
  { name: "Utilities", type: "expense" },
  { name: "Shopping", type: "expense" },
  { name: "Lend/Split", type: "expense" },
  { name: "Salary", type: "income" },
  { name: "Gig", type: "income" },
];

export async function initializeUserDefaults(userId: string) {
  try {
    // Check if user already has defaults
    const existingCategories = await prisma.category.findFirst({
      where: { userId },
    });

    const existingAccount = await prisma.userAccount.findFirst({
      where: { userId },
    });

    // If user already has categories and account, don't create again
    if (existingCategories && existingAccount) {
      return {
        success: true,
        message: "User already has default categories and account",
        data: {
          categories: [],
          account: { id: existingAccount.id, name: existingAccount.name },
        },
      };
    }

    // Create categories only if they don't exist
    const categories = !existingCategories
      ? await Promise.all(
          defaultCategories.map((cat) =>
            prisma.category.create({
              data: {
                userId,
                name: cat.name,
                type: cat.type,
              },
            }),
          ),
        )
      : [];

    // Create default Savings account only if it doesn't exist
    const account = existingAccount
      ? existingAccount
      : await prisma.userAccount.create({
          data: {
            userId,
            name: "Savings",
            type: "savings",
            isDefault: true,
          },
        });

    return {
      success: true,
      message: "Default categories and account initialized successfully",
      data: {
        categories: categories.map((c) => ({ id: c.id, name: c.name })),
        account: { id: account.id, name: account.name, isDefault: true },
      },
    };
  } catch (err) {
    console.error("Error initializing user defaults:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
    };
  }
}

export async function resetUserCategories() {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    const userId = session.user.id;

    // Only drop unused categories: Transaction/RecurringTransaction cascade on
    // category delete, so deleting a used one would wipe its history.
    await prisma.category.deleteMany({
      where: {
        userId,
        transactions: { none: {} },
        recurring: { none: {} },
      },
    });

    const kept = await prisma.category.findMany({
      where: { userId },
      select: { name: true, type: true },
    });
    const has = (c: { name: string; type: string }) =>
      kept.some((k) => k.name === c.name && k.type === c.type);
    await prisma.category.createMany({
      data: defaultCategories
        .filter((c) => !has(c))
        .map((c) => ({ userId, ...c })),
    });

    const categories = await prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true },
    });

    return {
      success: true,
      message: "Categories reset successfully",
      data: categories,
    };
  } catch (err) {
    console.error("Error resetting categories:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
    };
  }
}

// Deletes every transaction and recurring rule; accounts and categories stay,
// so balances drop to zero. Recurring rules go too, or past-due ones would
// repost on the next page load.
export async function resetTransactions() {
  const session = await getSession();
  if (!session) return { success: false, message: "Unauthorized" };

  const userId = session.user.id;
  try {
    const [deleted] = await prisma.$transaction([
      prisma.transaction.deleteMany({ where: { userId } }),
      prisma.recurringTransaction.deleteMany({ where: { userId } }),
    ]);
    return {
      success: true,
      message: `Deleted ${deleted.count} transactions`,
    };
  } catch (error) {
    console.error("Error resetting transactions:", error);
    return { success: false, message: "Failed to reset transactions" };
  }
}
