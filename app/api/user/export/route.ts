import { getSession } from "@/lib/auth-server";
import { toCsv } from "@/lib/csv";
import { fromPaisa } from "@/lib/currency";
import { toDateInput } from "@/lib/date";
import { isRefund } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";

const TYPE_LABEL: Record<string, string> = {
  Credit: "Income",
  Debit: "Expense",
  Transfer: "Transfer",
};

// All transactions as CSV, amounts in rupees. Doubles as a backup.
export async function GET() {
  const session = await getSession();
  if (!session) {
    return Response.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const transactions = await prisma.transaction.findMany({
    where: { userId: session.user.id },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    include: { account: true, toAccount: true, category: true },
  });

  const csv = toCsv([
    [
      "date",
      "type",
      "amount",
      "account",
      "to_account",
      "category",
      "remarks",
      "one_off",
      "tags",
    ],
    ...transactions.map((t) => [
      toDateInput(t.date),
      isRefund(t) ? "Refund" : (TYPE_LABEL[t.type] ?? t.type),
      fromPaisa(t.amount),
      t.account.name,
      t.toAccount?.name,
      t.category?.name,
      t.remarks,
      t.isOneOff,
      t.tags.join("; "),
    ]),
  ]);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transact-${toDateInput()}.csv"`,
    },
  });
}
