import { z } from "zod";

const RESERVED_BOT_USERNAMES = new Set(["admin", "system", "qwindevs", "official", "botmother"]);

export const createBotSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores are allowed")
    .refine((v) => !RESERVED_BOT_USERNAMES.has(v.toLowerCase()), "This bot username is reserved")
    .transform((v) => v.toLowerCase()),
  name: z.string().min(2).max(60),
  description: z.string().max(500).optional().default(""),
  category: z.string().min(2).max(40).optional().default("Utility"),
  visibility: z.enum(["EVERYONE", "FOLLOWERS", "PRIVATE"]).optional().default("EVERYONE"),
  welcomeMessage: z.string().max(500).optional()
});

export const createCommandSchema = z.object({
  trigger: z
    .string()
    .min(1)
    .max(32)
    .regex(/^\/[a-zA-Z0-9_-]+$/, "Commands must start with / and contain only letters, numbers, - and _"),
  description: z.string().max(200).optional().default(""),
  response: z.string().min(1).max(4000)
});

export const invokeSchema = z.object({
  trigger: z.string().min(1).max(32)
});
