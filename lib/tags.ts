// Tags are lowercase, trimmed, unique, and capped so a bad paste can't bloat
// a transaction.
const MAX_TAGS = 10;
const MAX_LENGTH = 30;

export function normalizeTags(tags: string[] = []): string[] {
  const clean = tags
    .map((t) => t.trim().toLowerCase().replace(/^#/, "").slice(0, MAX_LENGTH))
    .filter(Boolean);
  return [...new Set(clean)].slice(0, MAX_TAGS);
}

// "Client A, bike" -> ["client a", "bike"]
export const parseTags = (input: string) => normalizeTags(input.split(","));
