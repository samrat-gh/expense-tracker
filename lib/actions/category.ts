"use server";

import { getSession } from "@/lib/auth-server";
import { fromPaisa, toOptionalPaisa } from "@/lib/currency";
import { monthRange } from "@/lib/date";
import { netSpend } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";

export async function getCategories() {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
        data: null,
      };
    }

    const categories = await prisma.category.findMany({
      where: { userId: session.user.id },
      include: {
        transactions: {
          select: { amount: true, type: true, date: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // totalAmount: all-time net spend (expense) or net income (income).
    // monthSpent: this month's net spend, for budgets.
    const { start, end } = monthRange();
    const categoriesWithStats = categories.map((category) => {
      const sign = category.type === "income" ? -1 : 1;
      const thisMonth = category.transactions.filter(
        (t) => t.date >= start && t.date < end,
      );
      return {
        id: category.id,
        name: category.name,
        type: category.type,
        budget: category.budget == null ? null : fromPaisa(category.budget),
        transactionCount: category.transactions.length,
        totalAmount: fromPaisa(sign * netSpend(category.transactions)),
        monthSpent: fromPaisa(sign * netSpend(thisMonth)),
        createdAt: category.createdAt,
      };
    });

    return {
      success: true,
      data: categoriesWithStats,
    };
  } catch (error) {
    console.error("Error fetching categories:", error);
    return {
      success: false,
      message: "Failed to fetch categories",
      data: null,
    };
  }
}

export async function createCategory(
  name: string,
  type: "expense" | "income" = "expense",
  budget?: number | null,
) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    if (!name || name.trim().length === 0) {
      return {
        success: false,
        message: "Category name is required",
      };
    }

    if (type !== "expense" && type !== "income") {
      return { success: false, message: "Invalid category type" };
    }
    const budgetPaisa = type === "expense" ? toOptionalPaisa(budget) : null;
    if (budgetPaisa === undefined) {
      return { success: false, message: "Invalid budget" };
    }

    // Check if category already exists
    const existing = await prisma.category.findFirst({
      where: {
        userId: session.user.id,
        name: { equals: name.trim(), mode: "insensitive" },
      },
    });

    if (existing) {
      return {
        success: false,
        message: "Category already exists",
      };
    }

    const category = await prisma.category.create({
      data: {
        userId: session.user.id,
        name: name.trim(),
        type,
        budget: budgetPaisa,
      },
    });

    return {
      success: true,
      data: category,
      message: "Category created successfully",
    };
  } catch (error) {
    console.error("Error creating category:", error);
    return {
      success: false,
      message: "Failed to create category",
    };
  }
}

export async function updateCategory(
  categoryId: string,
  name: string,
  budget?: number | null,
) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: session.user.id,
      },
    });

    if (!category) {
      return {
        success: false,
        message: "Category not found",
      };
    }

    if (!name || name.trim().length === 0) {
      return { success: false, message: "Category name is required" };
    }
    const budgetPaisa =
      category.type === "expense" ? toOptionalPaisa(budget) : null;
    if (budgetPaisa === undefined) {
      return { success: false, message: "Invalid budget" };
    }

    const updated = await prisma.category.update({
      where: { id: categoryId },
      data: { name: name.trim(), budget: budgetPaisa },
    });

    return {
      success: true,
      data: updated,
      message: "Category updated successfully",
    };
  } catch (error) {
    console.error("Error updating category:", error);
    return {
      success: false,
      message: "Failed to update category",
    };
  }
}

export async function deleteCategory(categoryId: string) {
  try {
    const session = await getSession();

    if (!session) {
      return {
        success: false,
        message: "Unauthorized",
      };
    }

    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: session.user.id,
      },
    });

    if (!category) {
      return {
        success: false,
        message: "Category not found",
      };
    }

    // Check if category has transactions
    const transactionCount = await prisma.transaction.count({
      where: { categoryId },
    });

    if (transactionCount > 0) {
      return {
        success: false,
        message: "Cannot delete category with transactions",
      };
    }

    await prisma.category.delete({
      where: { id: categoryId },
    });

    return {
      success: true,
      message: "Category deleted successfully",
    };
  } catch (error) {
    console.error("Error deleting category:", error);
    return {
      success: false,
      message: "Failed to delete category",
    };
  }
}
