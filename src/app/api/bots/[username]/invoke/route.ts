import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyBotToken } from "@/lib/bot-token";
import { invokeSchema } from "@/lib/bot-validation";

/**
 * Public Bot API. Any client holding the bot's token can call this to execute a
 * command and get back the configured response — this is what makes a bot's
 * commands actually reachable from outside the dashboard (webhooks, external
 * integrations, or Qwin Devs' own chat surfaces).
 *
 * Authorization: Bearer qwin_bot_...
 * Body: { "trigger": "/help" }
 */
export async function POST(req: Request, { params }: { params: { username: string } }) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return NextResponse.json({ error: "Missing bot token." }, { status: 401 });
  }

  const bot = await prisma.bot.findUnique({ where: { username: params.username.toLowerCase() } });
  if (!bot) return NextResponse.json({ error: "Bot not found." }, { status: 404 });
  if (bot.status !== "ACTIVE") {
    return NextResponse.json({ error: "This bot is not active." }, { status: 403 });
  }

  const validToken = await verifyBotToken(token, bot.tokenHash);
  if (!validToken) {
    return NextResponse.json({ error: "Invalid bot token." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = invokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "A trigger is required, e.g. /help." }, { status: 400 });
  }

  const trigger = parsed.data.trigger.trim().toLowerCase();

  if (trigger === "/start") {
    await logInvocation(bot.id, trigger);
    return NextResponse.json({ response: bot.welcomeMessage });
  }

  if (trigger === "/help") {
    const commands = await prisma.botCommand.findMany({ where: { botId: bot.id }, orderBy: { trigger: "asc" } });
    await logInvocation(bot.id, trigger);
    if (commands.length === 0) {
      return NextResponse.json({ response: "This bot has no custom commands yet." });
    }
    const list = commands.map((c) => `${c.trigger} — ${c.description || "No description"}`).join("\n");
    return NextResponse.json({ response: list });
  }

  const command = await prisma.botCommand.findUnique({
    where: { botId_trigger: { botId: bot.id, trigger } }
  });

  if (!command) {
    return NextResponse.json({ response: "Unknown command. Try /help." }, { status: 200 });
  }

  await prisma.$transaction([
    prisma.botCommand.update({ where: { id: command.id }, data: { usageCount: { increment: 1 } } }),
    prisma.bot.update({ where: { id: bot.id }, data: { commandsExecuted: { increment: 1 } } })
  ]);
  await logInvocation(bot.id, trigger);

  return NextResponse.json({ response: command.response });
}

async function logInvocation(botId: string, trigger: string) {
  await prisma.botInvocation.create({ data: { botId, trigger } }).catch(() => null);
}
