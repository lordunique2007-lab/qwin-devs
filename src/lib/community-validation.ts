import { z } from "zod";

export const createCommunitySchema = z.object({
  type: z.enum(["GROUP", "CHANNEL"]),
  name: z.string().min(2).max(80),
  description: z.string().max(2000).optional().default(""),
  category: z.string().min(2).max(50).optional().default("General"),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional().default("PUBLIC")
});

export const communityMessageSchema = z.object({
  content: z.string().min(1).max(4000)
});

export const communityPostSchema = z.object({
  content: z.string().min(1).max(4000)
});

export const memberActionSchema = z.object({
  username: z.string().min(1),
  action: z.enum(["promote_admin", "promote_moderator", "demote", "kick", "ban", "unban"])
});
