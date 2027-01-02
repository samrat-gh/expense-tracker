// Server-only. Deliberately NOT "use server": it takes a userId, so exposing
// it as an action would let a client post another user's rules.

import { cache } from "react";
import {
  type Frequency,
  fromDateInput,
  nextOccurrence,
  toDateInput,
} from "@/lib/date";
import { prisma } from "@/lib/prisma";

// ponytail: cap per rule per call; a rule dated years back catches up over
// a few page loads instead of one slow request.
const MAX_CATCH_UP = 60;

export const nextDateAfter = (
  date: Date,
  frequency: Frequency,
  anchorDay: number,
) =>
  fromDateInput(
    nextOccurrence(toDateInput(date), frequency, anchorDay),
  ) as Date;

// Posts every due occurrence of the user's active rules, oldest first, each
// dated on its scheduled day. Safe under concurrent calls: each occurrence is
// claimed by moving nextDate forward only if it still holds the old value.
async function postDue(userId: string) {
  const now = new Date();
  const rules = await prisma.recurringTransaction.findMany({
    where: { userId, active: true, nextDate: { lte: now } },
  });

  for (const rule of rules) {
    let date = rule.nextDate;
    for (let i = 0; i < MAX_CATCH_UP && date <= now; i++) {
      const next = nextDateAfter(
        date,
        rule.frequency as Frequency,
        rule.anchorDay,
      );
      try {
        const posted = await prisma.$transaction(async (tx) => {
          const claim = await tx.recurringTransaction.updateMany({
            where: { id: rule.id, nextDate: date },
            data: { nextDate: next },
          });
          if (claim.count === 0) return false; // another request got it
          await tx.transaction.create({
            data: {
              userId,
              accountId: rule.accountId,
              toAccountId: rule.toAccountId,
              categoryId: rule.categoryId,
              amount: rule.amount,
              type: rule.type,
              remarks: rule.remarks,
              tags: rule.tags,
              date,
            },
          });
          return true;
        });
        if (!posted) break;
      } catch (err) {
        // Write conflict with a concurrent request; it will post this one.
        console.error("Error posting recurring transaction:", err);
        break;
      }
      date = next;
    }
  }
}

// Deduped per request: a dashboard render calls it from several components.
export const postDueRecurring = cache(postDue);
