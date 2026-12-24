// All calendar logic runs in Nepal time so "today" and month boundaries match
// the user's wall clock, regardless of where the server runs.
// ponytail: fixed +05:45 offset — Nepal has no DST, so no tz library needed.
export const TIME_ZONE = "Asia/Kathmandu";
const OFFSET = "+05:45";

// Date -> "YYYY-MM-DD" in Nepal time (en-CA formats as ISO date).
export function toDateInput(date: Date | string = new Date()): string {
  return new Date(date).toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}

// "YYYY-MM-DD" -> midnight Nepal time. Returns null on bad input.
export function fromDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00${OFFSET}`);
  // Round-trip rejects overflow like "2026-09-31", which Date rolls to Oct 1.
  return Number.isNaN(date.getTime()) || toDateInput(date) !== value
    ? null
    : date;
}

// [start, end) of the Nepal-time month containing `date`.
export function monthRange(date: Date = new Date()) {
  const [y, m] = toDateInput(date).split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const next = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  return {
    start: new Date(`${y}-${pad(m)}-01T00:00:00${OFFSET}`),
    end: new Date(`${next}-01T00:00:00${OFFSET}`),
  };
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    timeZone: TIME_ZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatMonth(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    timeZone: TIME_ZONE,
    month: "long",
    year: "numeric",
  });
}

export type Frequency = "weekly" | "monthly" | "yearly";
export const FREQUENCIES: Frequency[] = ["weekly", "monthly", "yearly"];

// Next "YYYY-MM-DD" after `ymd`. Monthly/yearly land on anchorDay, clamped to
// the month's length (31st -> Feb 28 -> Mar 31).
export function nextOccurrence(
  ymd: string,
  frequency: Frequency,
  anchorDay: number,
): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (frequency === "weekly") {
    return new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);
  }
  const months = frequency === "monthly" ? 1 : 12;
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(anchorDay, lastDay));
  return first.toISOString().slice(0, 10);
}
