import { describe, expect, it } from "vitest";
import { articleSchema, replySchema, ticketSchema } from "./support-schemas";

describe("help and support schemas", () => {
  it("trims a valid ticket", () => {
    const ticket = ticketSchema.parse({ subject: "  Login issue ", description: "Teacher cannot sign in.", priority: "high" });
    expect(ticket.subject).toBe("Login issue");
  });
  it("rejects blank replies and short articles", () => {
    expect(replySchema.safeParse("   ").success).toBe(false);
    expect(articleSchema.safeParse({ title: "Hi", category: "General", body: "short", is_published: true }).success).toBe(false);
  });
});
