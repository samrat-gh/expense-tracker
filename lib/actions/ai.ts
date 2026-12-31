"use server";

import { getSession } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import { cleanAIEntry, type ParsedEntry } from "@/lib/voice";

// "latest" alias tracks Google's current Flash-Lite: fast, biggest free quota.
const MODEL = "gemini-flash-lite-latest";

const SCHEMA = {
  type: "OBJECT",
  properties: {
    amount: { type: "NUMBER", description: "Rupees" },
    type: { type: "STRING", enum: ["Debit", "Credit", "Transfer"] },
    accountId: { type: "STRING" },
    toAccountId: { type: "STRING" },
    categoryId: { type: "STRING" },
    daysAgo: { type: "INTEGER" },
    tags: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["amount", "type", "daysAgo", "tags"],
};

const RULES = `You turn one short sentence (English, Nepali or Romanized Nepali) about a personal transaction in Nepal into JSON.
- amount in rupees. "k"/"hajar" = thousand, "lakh" = 100000. Devanagari digits allowed.
- type: Debit = spent/paid, Credit = received/earned, Transfer = money moved between the user's own accounts.
- accountId: id of the account the money left (Debit, Transfer) or arrived in (Credit). eSewa/Khalti are wallets; "nagad" = cash.
- toAccountId: Transfer only, the account money arrived in.
- categoryId: Debit/Credit only, the best matching category id; omit if none fits. A Credit in an expense category is a refund.
- Lending: lending money to a person is a Transfer from the user's account to the "lent" account; that person paying back is a Transfer from the "lent" account to the user's account. Put the person's first name, lowercase, in tags. Otherwise tags is [].
- daysAgo: 0 today, 1 yesterday/hijo, 2 day before yesterday/asti.
- Always give amount if the sentence has any number.
- Use only ids from the lists given. Omit an id field rather than guess.`;

// Parses a quick-entry sentence with Gemini. Returns null when there's no key,
// the call fails, or the answer is unusable, so the client falls back to the
// keyword parser.
export async function parseEntryAI(text: string): Promise<ParsedEntry | null> {
  const key = process.env.GEMINI_API_KEY;
  const input = text.trim().slice(0, 300);
  if (!key || !input) return null;

  const session = await getSession();
  if (!session) return null;

  const [accounts, categories] = await Promise.all([
    prisma.userAccount.findMany({
      where: { userId: session.user.id },
      select: { id: true, name: true, type: true },
    }),
    prisma.category.findMany({
      where: { userId: session.user.id },
      select: { id: true, name: true, type: true },
    }),
  ]);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: RULES }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Accounts: ${JSON.stringify(accounts)}\nCategories: ${JSON.stringify(categories)}\nSentence: ${input}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
            responseSchema: SCHEMA,
            // One-line parse needs little reasoning; more thinking is slower.
            thinkingConfig: { thinkingLevel: "minimal" },
          },
        }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) {
      console.error("Gemini parse failed:", res.status, await res.text());
      return null;
    }
    const data = await res.json();
    const json = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return json
      ? cleanAIEntry(JSON.parse(json), input, accounts, categories)
      : null;
  } catch (error) {
    console.error("Gemini parse failed:", error);
    return null;
  }
}
