// One-time migration: replace Transaction.method with real accounts.
//   - Rows with method "Cash" move to the user's cash account (created if missing).
//   - Account type "checking" becomes "bank".
//   - The method field is removed from every transaction.
// Safe to re-run. Uses raw Mongo commands so it works with either schema.
// Run: node --env-file=.env scripts/drop-method.mjs
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const run = (cmd) => prisma.$runCommandRaw(cmd);

const findCashAccount = async (userId) =>
  (
    await run({
      find: "user_accounts",
      filter: { userId, type: "cash" },
      limit: 1,
    })
  ).cursor.firstBatch[0];

try {
  const { values: userIds } = await run({
    distinct: "transactions",
    key: "userId",
    query: { method: "Cash" },
  });

  for (const userId of userIds) {
    let cash = await findCashAccount(userId);
    if (!cash) {
      const now = { $date: new Date().toISOString() };
      await run({
        insert: "user_accounts",
        documents: [
          {
            userId,
            name: "Cash",
            type: "cash",
            isDefault: false,
            createdAt: now,
            updatedAt: now,
          },
        ],
      });
      cash = await findCashAccount(userId);
    }

    const moved = await run({
      update: "transactions",
      updates: [
        {
          q: { userId, method: "Cash" },
          u: { $set: { accountId: cash._id } },
          multi: true,
        },
      ],
    });
    console.log(`user ${userId}: ${moved.nModified} cash rows -> Cash account`);
  }

  const renamed = await run({
    update: "user_accounts",
    updates: [
      { q: { type: "checking" }, u: { $set: { type: "bank" } }, multi: true },
    ],
  });
  console.log(`${renamed.nModified} checking accounts -> bank`);

  const unset = await run({
    update: "transactions",
    updates: [
      {
        q: { method: { $exists: true } },
        u: { $unset: { method: "" } },
        multi: true,
      },
    ],
  });
  console.log(`method removed from ${unset.nModified} transactions`);
} finally {
  await prisma.$disconnect();
}
