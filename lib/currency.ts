// Transaction.amount is stored in paisa (rupees * 100) so fractional rupees
// don't get lost — MongoDB's Prisma connector has no Decimal type.
const PAISA_PER_RUPEE = 100;

export function toPaisa(rupees: number): number {
  return Math.round(rupees * PAISA_PER_RUPEE);
}

export function fromPaisa(paisa: number): number {
  return paisa / PAISA_PER_RUPEE;
}

// Optional amount in rupees (budget, goal target). null or 0 clears it.
// Returns undefined when the value is invalid so callers can reject it.
export function toOptionalPaisa(
  rupees?: number | null,
): number | null | undefined {
  if (rupees == null || rupees === 0) return null;
  return Number.isFinite(rupees) && rupees > 0 ? toPaisa(rupees) : undefined;
}
