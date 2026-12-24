"use server";

import { getSession } from "@/lib/auth-server";
import { fromPaisa, toPaisa } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

export async function getRecurring() {
  try {
    const session = await getSession();
    if (!session)
      return { success: false, message: "Unauthorized", data: null };

    const rules = await prisma.recurringTransaction.findMany({
      where: { userId: session.user.id },
      orderBy: [{ active: "desc" }, { nextDate: "asc" }],
      include: { account: true, toAccount: true, category: true },
    });

    return {
      success: true,
      data: rules.map((r) => ({ ...r, amount: fromPaisa(r.amount) })),
    };
  } catch (err) {
    console.error("Error fetching recurring transactions:", err);
    return { success: false, message: "Something went wrong", data: null };
  }
}

// Change the amount (e.g. salary raise) or pause/resume. Already-posted
// transactions are untouched.
export async function updateRecurring(
  ruleId: string,
  patch: { amount?: number; active?: boolean },
) {
  try {
    const session = await getSession();
    if (!session) return { success: false, message: "Unauthorized" };

    const { amount, active } = patch;
    if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) {
      return { success: false, message: "Invalid amount" };
    }

    const result = await prisma.recurringTransaction.updateMany({
      where: { id: ruleId, userId: session.user.id },
      data: {
        ...(amount !== undefined && { amount: toPaisa(amount) }),
        ...(active !== undefined && { active }),
      },
    });
    if (result.count === 0) return { success: false, message: "Not found" };

    return { success: true, message: "Recurring transaction updated" };
  } catch (err) {
    console.error("Error updating recurring transaction:", err);
    return { success: false, message: "Something went wrong" };
  }
}

export async function deleteRecurring(ruleId: string) {
  try {
    const session = await getSession();
    if (!session) return { success: false, message: "Unauthorized" };

    const result = await prisma.recurringTransaction.deleteMany({
      where: { id: ruleId, userId: session.user.id },
    });
    if (result.count === 0) return { success: false, message: "Not found" };

    return { success: true, message: "Recurring transaction deleted" };
  } catch (err) {
    console.error("Error deleting recurring transaction:", err);
    return { success: false, message: "Something went wrong" };
  }
}
