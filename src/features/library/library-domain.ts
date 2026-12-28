export function overdueDays(dueAt: string, today: string): number {
  const due = Date.parse(dueAt + "T00:00:00Z");
  const current = Date.parse(today + "T00:00:00Z");
  if (!Number.isFinite(due) || !Number.isFinite(current)) return 0;
  return Math.max(0, Math.floor((current - due) / 86_400_000));
}

export function estimateLibraryFine(dueAt: string, today: string, graceDays: number, finePerDay: number): number {
  const chargeableDays = Math.max(0, overdueDays(dueAt, today) - Math.max(0, graceDays));
  const amount = chargeableDays * Math.max(0, finePerDay);
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function isActiveOverdueLoan(loan: { due_at: string; status: string; returned_at: string | null }, today: string): boolean {
  return loan.status === "issued" && loan.returned_at === null && loan.due_at < today;
}
