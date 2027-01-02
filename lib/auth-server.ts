import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";

// Deduped per request: one dashboard render reads the session in every card.
export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

export async function requireAuth() {
  const session = await getSession();

  if (!session) {
    throw new Error("Unauthorized");
  }

  return session;
}
