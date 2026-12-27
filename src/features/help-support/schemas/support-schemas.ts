import { z } from "zod";

export const articleSchema = z.object({
  title: z.string().trim().min(3, "Title needs at least 3 characters").max(150),
  category: z.string().trim().min(1, "Category is required").max(60),
  body: z.string().trim().min(10, "Article needs at least 10 characters").max(20000),
  is_published: z.boolean(),
});
export const ticketSchema = z.object({
  subject: z.string().trim().min(3, "Subject needs at least 3 characters").max(150),
  description: z.string().trim().min(10, "Describe the problem in at least 10 characters").max(5000),
  priority: z.enum(["low", "medium", "high"]),
});
export const replySchema = z.string().trim().min(1, "Write a reply first").max(5000);
