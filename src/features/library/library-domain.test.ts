import { describe, expect, it } from "vitest";
import { estimateLibraryFine, isActiveOverdueLoan, overdueDays } from "./library-domain";

describe("Library overdue calculations", () => {
  it("counts only complete calendar days after the due date", () => {
    expect(overdueDays("2026-12-20", "2026-12-20")).toBe(0);
    expect(overdueDays("2026-12-20", "2026-12-23")).toBe(3);
    expect(overdueDays("invalid", "2026-12-23")).toBe(0);
  });

  it("applies grace days before calculating the estimated fine", () => {
    expect(estimateLibraryFine("2026-12-20", "2026-12-23", 1, 5)).toBe(10);
    expect(estimateLibraryFine("2026-12-20", "2026-12-21", 2, 5)).toBe(0);
    expect(estimateLibraryFine("2026-12-20", "2026-12-23", 0, 0)).toBe(0);
  });

  it("marks only unreturned issued loans as overdue", () => {
    expect(isActiveOverdueLoan({ due_at: "2026-12-20", status: "issued", returned_at: null }, "2026-12-23")).toBe(true);
    expect(isActiveOverdueLoan({ due_at: "2026-12-20", status: "returned", returned_at: "2026-12-21" }, "2026-12-23")).toBe(false);
    expect(isActiveOverdueLoan({ due_at: "2026-12-24", status: "issued", returned_at: null }, "2026-12-23")).toBe(false);
  });
});
