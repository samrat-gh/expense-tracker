// Turns a short spoken or typed sentence ("500 momo esewa", "received 65000
// salary in bank", "transfer 2000 from bank to khalti yesterday") into
// transaction form fields. Pure, no imports, so scripts/check-ledger.mjs can
// test it.
// Keyword rules are the fallback; Gemini (lib/actions/ai.ts) parses first when
// GEMINI_API_KEY is set, and its output goes through cleanAIEntry.

interface Named {
  id: string;
  name: string;
  type: string;
}

export interface ParsedEntry {
  amount?: number;
  type: "Credit" | "Debit" | "Transfer";
  accountId?: string;
  toAccountId?: string;
  categoryId?: string;
  daysAgo: number;
  remarks: string;
  tags?: string[];
}

// Spoken word -> category names it may mean, first existing one wins.
const CATEGORY_HINTS: [RegExp, string[]][] = [
  [
    /\b(momo|lunch|dinner|breakfast|khana|food|tea|chiya|coffee|snacks?|chow ?mein|pizza|burger|restaurant)\b/,
    ["Food", "Dining"],
  ],
  [
    /\b(veg(etables?)?|tarkari|grocer(y|ies)|bhat ?bhateni|rice|milk|fruits?|mart)\b/,
    ["Groceries"],
  ],
  [
    /\b(bus|taxi|pathao|in ?drive|petrol|fuel|bike|ride|micro|tempo|parking)\b/,
    ["Travel", "Transportation"],
  ],
  [
    /\b(bill|electricity|light|internet|wi-?fi|recharge|top ?up|water|gas|ntc|ncell)\b/,
    ["Utilities"],
  ],
  [/\b(movie|netflix|spotify|game|concert)\b/, ["Entertainment"]],
  [/\b(clothes|shirt|shoes|pants|jacket)\b/, ["Clothing", "Shopping"]],
  [/\b(lend|lent|split|udhaar|sapati)\b/, ["Lend/Split", "Lend"]],
  [/\b(salary|talab)\b/, ["Salary"]],
  [/\b(gig|freelance|client|project)\b/, ["Gig", "Freelance"]],
];

// Spoken forms of wallet/account names.
const ACCOUNT_ALIASES: [RegExp, string][] = [
  [/\b(e ?sewa|i ?sewa|esewa)\b/, "esewa"],
  [/\bkhalti\b/, "khalti"],
  [/\b(cash|nagad)\b/, "cash"],
  [/\b(bank|mobile banking|account)\b/, "bank"],
];

const INCOME =
  /\b(received|receive|got|earned|income|salary|credited|paid me)\b/;
const TRANSFER =
  /\b(transfer(red)?|moved?|withdr[ae]w|withdrawal|deposit(ed)?|load(ed)?)\b/;

const LEND = /\b(lent|lend|udhaar|sapati)\b/;
const REPAY = /\b(paid back|pays back|returned|repaid|gave back|got back)\b/;
// "lent 2000 to ram", "ram paid back 500", "got back 500 from ram".
const LEND_PERSON = /\bto\s+([a-z]+)/;
const REPAY_PERSON =
  /^([a-z]+)\s+(?:paid|pays|returned|repaid|gave)\b|\bfrom\s+([a-z]+)/;

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function parseAmount(text: string): number | undefined {
  const m = text.match(
    /(\d+(?:\.\d+)?)\s*(k|thousand|hajar|hazar|lakh|lac)?\b/,
  );
  if (!m) return undefined;
  const scale = !m[2] ? 1 : m[2] === "lakh" || m[2] === "lac" ? 100_000 : 1_000;
  return Number.parseFloat(m[1]) * scale;
}

// Accounts mentioned, in the order spoken.
function findAccounts(text: string, accounts: Named[]) {
  const hits: { id: string; at: number }[] = [];
  const add = (id: string, at: number) => {
    if (at >= 0 && !hits.some((h) => h.id === id)) hits.push({ id, at });
  };

  for (const a of accounts) {
    const name = a.name.toLowerCase();
    if (name.length > 2) add(a.id, text.indexOf(name));
  }
  for (const [pattern, alias] of ACCOUNT_ALIASES) {
    const m = pattern.exec(text);
    if (!m) continue;
    // By name first (an "eSewa" account), then by type (any "cash" account).
    const match =
      accounts.find((a) => squash(a.name).includes(alias)) ??
      accounts.find(
        (a) => a.type === alias || (alias === "esewa" && a.type === "wallet"),
      );
    if (match) add(match.id, m.index);
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.id);
}

function findCategory(text: string, categories: Named[]) {
  const byName = categories.find((c) =>
    new RegExp(
      `\\b${c.name.toLowerCase().replace(/[^a-z0-9 ]/g, ".")}\\b`,
    ).test(text),
  );
  if (byName) return byName;
  for (const [pattern, names] of CATEGORY_HINTS) {
    if (!pattern.test(text)) continue;
    for (const name of names) {
      const c = categories.find(
        (c) => c.name.toLowerCase() === name.toLowerCase(),
      );
      if (c) return c;
    }
  }
  return undefined;
}

export function parseEntry(
  input: string,
  accounts: Named[],
  categories: Named[],
): ParsedEntry {
  const text = input
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/(\d),(?=\d)/g, "$1") // 1,500 -> 1500
    .replace(/(rs\.?|npr|₹|रु\.?)\s*/g, " ");

  const daysAgo = /\b(day before yesterday|asti)\b/.test(text)
    ? 2
    : /\b(yesterday|hijo)\b/.test(text)
      ? 1
      : 0;

  // Lending is a Transfer into the "lent" account, repayment a Transfer out,
  // tagged with the person so the account can show who owes what.
  const lent = accounts.find((a) => a.type === "lent");
  const repay = REPAY.test(text);
  if (lent && (repay || LEND.test(text))) {
    const own =
      findAccounts(text, accounts).find((id) => id !== lent.id) ??
      accounts.find((a) => a.type !== "lent")?.id;
    const m = text.match(repay ? REPAY_PERSON : LEND_PERSON);
    const person = m?.[1] ?? m?.[2];
    const isAccount = (w: string) =>
      accounts.some((a) => squash(a.name) === w) ||
      ACCOUNT_ALIASES.some(([pattern]) => pattern.test(w));
    return {
      amount: parseAmount(text),
      type: "Transfer",
      accountId: repay ? lent.id : own,
      toAccountId: repay ? own : lent.id,
      daysAgo,
      remarks: input.trim(),
      tags: person && !isAccount(person) ? [person] : undefined,
    };
  }

  const mentioned = findAccounts(text, accounts);
  // "from bank to esewa": order spoken already matches; "to esewa from bank"
  // needs swapping.
  const to = text.match(/\bto\s+(\w+)/)?.index ?? -1;
  const from = text.match(/\bfrom\s+(\w+)/)?.index ?? -1;
  if (mentioned.length >= 2 && to >= 0 && from > to) mentioned.reverse();

  const isTransfer = mentioned.length >= 2 && (TRANSFER.test(text) || to >= 0);
  const category = isTransfer ? undefined : findCategory(text, categories);
  const isIncome =
    !isTransfer && (INCOME.test(text) || category?.type === "income");

  return {
    amount: parseAmount(text),
    type: isTransfer ? "Transfer" : isIncome ? "Credit" : "Debit",
    accountId: mentioned[0],
    toAccountId: isTransfer ? mentioned[1] : undefined,
    categoryId: category?.id,
    daysAgo,
    remarks: input.trim(),
  };
}

// Keeps only what an AI parse got right in shape: known ids, a positive
// amount, a sane day offset. Returns null if it isn't usable at all, so the
// caller falls back to parseEntry.
export function cleanAIEntry(
  raw: unknown,
  input: string,
  accounts: Named[],
  categories: Named[],
): ParsedEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.type !== "Credit" && r.type !== "Debit" && r.type !== "Transfer")
    return null;
  const account = (id: unknown) =>
    accounts.some((a) => a.id === id) ? (id as string) : undefined;
  const isTransfer = r.type === "Transfer";
  const toAccountId = isTransfer ? account(r.toAccountId) : undefined;
  const days = Number(r.daysAgo);
  const tags = Array.isArray(r.tags)
    ? r.tags.filter(
        (t): t is string => typeof t === "string" && t.trim() !== "",
      )
    : [];

  return {
    amount:
      typeof r.amount === "number" && Number.isFinite(r.amount) && r.amount > 0
        ? r.amount
        : undefined,
    type: r.type,
    accountId: account(r.accountId),
    toAccountId: toAccountId === r.accountId ? undefined : toAccountId,
    categoryId: isTransfer
      ? undefined
      : categories.find((c) => c.id === r.categoryId)?.id,
    daysAgo: Number.isInteger(days) && days >= 0 && days <= 365 ? days : 0,
    remarks: input.trim(),
    tags: tags.length ? tags : undefined,
  };
}
