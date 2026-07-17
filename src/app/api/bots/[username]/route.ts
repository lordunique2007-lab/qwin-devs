import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { username: string } }) {
  const session = await getServerSession(authOptions);

  const bot = await prisma.bot.findUnique({
    where: { username: params.username.toLowerCase() },
    include: {
      owner: { select: { username: true, displayName: true, isVerified: true } },
      commands: { orderBy: { trigger: "asc" } }
    }
  });

  if (!bot) {
    return NextResponse.json({ error: "Bot not found" }, { status: 404 });
  }

  const isOwner = session?.user?.id === bot.ownerId;

  if (bot.visibility === "PRIVATE" && !isOwner) {
    return NextResponse.json({ error: "This bot is private." }, { status: 403 });
  }

  return NextResponse.json({
    bot: {
      username: bot.username,
      name: bot.name,
      description: bot.description,
      category: bot.category,
      visibility: bot.visibility,
      status: bot.status,
      isVerified: bot.isVerified,
      welcomeMessage: bot.welcomeMessage,
      commandsExecuted: bot.commandsExecuted,
      createdAt: bot.createdAt,
      owner: bot.owner,
      tokenPreview: isOwner ? bot.tokenPreview : undefined
    },
    commands: bot.commands.map((c) => ({
      trigger: c.trigger,
      description: c.description,
      response: isOwner ? c.response : undefined,
      usageCount: c.usageCount
    })),
    isOwner
  });
}
