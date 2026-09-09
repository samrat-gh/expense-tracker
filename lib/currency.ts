// Transaction.amount is stored in paisa (rupees * 100) so fractional rupees
// don't get lost — MongoDB's Prisma connector has no Decimal type.
const PAISA_PER_RUPEE = 100;

export function toPaisa(rupees: number): number {
  return Math.round(rupees * PAISA_PER_RUPEE);
}

export function fromPaisa(paisa: number): number {
  return paisa / PAISA_PER_RUPEE;
}
