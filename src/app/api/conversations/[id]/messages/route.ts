import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendMessage, MessagingError } from "@/lib/messaging";
import { z } from "zod";

async function requireParticipant(conversationId: string, userId: string) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } }
  });
  return participant;
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
  }

  const participant = await requireParticipant(params.id, session.user.id);
  if (!participant) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const since = searchParams.get("since");

  const conversation = await prisma.conversation.findUnique({
    where: { id: params.id },
    include: {
      participants: {
        include: { user: { select: { username: true, displayName: true, avatarUrl: true, isVerified: true } } }
      }
    }
  });

  const messages = await prisma.message.findMany({
    where: {
      conversationId: params.id,
      ...(since ? { createdAt: { gt: new Date(since) } } : {})
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    include: { sender: { select: { username: true, displayName: true, avatarUrl: true } } }
  });

  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId: params.id, userId: session.user.id } },
    data: { lastReadAt: new Date() }
  });

  return NextResponse.json({
    conversation: {
      id: conversation!.id,
      status: conversation!.status,
      initiatorId: conversation!.initiatorId,
      otherUser: conversation!.participants.find((p) => p.userId !== session.user.id)?.user ?? null
    },
    messages
  });
}

const sendSchema = z.object({ content: z.string().min(1).max(4000) });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
  }

  const body = await req.json();
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
  }

  try {
    const message = await sendMessage(params.id, session.user.id, parsed.data.content);
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    if (err instanceof MessagingError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json({ error: "Could not send message." }, { status: 500 });
  }
}
