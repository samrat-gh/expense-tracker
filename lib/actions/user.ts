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

export async function getUserCurrency() {
  try {
    const session = await getSession();
    if (!session) return { success: false, data: null, message: "Unauthorized" };

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { currency: true },
    });

    return { success: true, data: { currency: user?.currency ?? "NPR" } };
  } catch (err) {
    console.error("Error fetching currency:", err);
    return { success: false, data: null, message: "Something went wrong" };
  }
}

export async function updateUserCurrency(currency: string) {
  try {
    const session = await getSession();
    if (!session) return { success: false, message: "Unauthorized" };

    await prisma.user.update({
      where: { id: session.user.id },
      data: { currency },
    });

    return { success: true, message: "Currency updated successfully" };
  } catch (err) {
    console.error("Error updating currency:", err);
    return { success: false, message: "Something went wrong" };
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

    // Delete all existing categories (cascade delete will handle transactions)
    await prisma.category.deleteMany({
      where: { userId },
    });

    // Create new default categories
    const categories = await Promise.all(
      defaultCategories.map((cat) =>
        prisma.category.create({
          data: {
            userId,
            name: cat.name,
            type: cat.type,
          },
        }),
      ),
    );

    return {
      success: true,
      message: "Categories reset successfully",
      data: categories.map((c) => ({ id: c.id, name: c.name })),
    };
  } catch (err) {
    console.error("Error resetting categories:", err);
    return {
      success: false,
      message: err instanceof Error ? err.message : "Something went wrong!",
    };
  }
}
