"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import VerifiedBadge from "@/components/VerifiedBadge";

type Message = {
  id: string;
  content: string;
  createdAt: string;
  senderId: string;
  sender: { username: string; displayName: string };
};

type ConversationMeta = {
  id: string;
  status: "ACCEPTED" | "PENDING" | "DECLINED";
  initiatorId: string;
  otherUser: { username: string; displayName: string; isVerified: boolean } | null;
};

const POLL_MS = 3000;

export default function ChatThreadPage() {
  const params = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [conversation, setConversation] = useState<ConversationMeta | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastFetchRef = useRef<string | null>(null);

  async function poll(initial = false) {
    const url = initial || !lastFetchRef.current
      ? `/api/conversations/${params.id}/messages`
      : `/api/conversations/${params.id}/messages?since=${encodeURIComponent(lastFetchRef.current)}`;

    const res = await fetch(url);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const data = await res.json();
    setConversation(data.conversation);

    if (initial) {
      setMessages(data.messages);
    } else if (data.messages.length > 0) {
      setMessages((prev) => [...prev, ...data.messages]);
    }

    if (data.messages.length > 0) {
      lastFetchRef.current = data.messages[data.messages.length - 1].createdAt;
    } else if (initial) {
      lastFetchRef.current = new Date(0).toISOString();
    }

    setLoading(false);
  }

  useEffect(() => {
    poll(true);
    const interval = setInterval(() => poll(false), POLL_MS);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    setError(null);
    const res = await fetch(`/api/conversations/${params.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: draft })
    });
    const data = await res.json();
    setSending(false);
    if (!res.ok) {
      setError(data.error ?? "Could not send message.");
      return;
    }
    setMessages((prev) => [...prev, data.message]);
    lastFetchRef.current = data.message.createdAt;
    setDraft("");
  }

  async function respond(action: "accept" | "decline") {
    const res = await fetch(`/api/conversations/${params.id}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    if (res.ok) {
      const data = await res.json();
      setConversation((c) => (c ? { ...c, status: data.status } : c));
    }
  }

  if (loading) return <div className="card h-96 animate-pulse" />;
  if (!conversation) return <div className="card p-8 text-center text-qwin-muted">Conversation not found.</div>;

  const isRecipientOfRequest =
    conversation.status === "PENDING" && conversation.initiatorId !== session?.user?.id;
  const isBlockedFromSending = conversation.status === "DECLINED";

  return (
    <div className="mx-auto flex h-[75vh] max-w-2xl flex-col">
      <div className="card mb-3 flex items-center gap-3 p-3">
        <Link href="/messages" className="text-qwin-muted">
          ←
        </Link>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-qwin-surface2 font-medium">
          {conversation.otherUser?.displayName.charAt(0).toUpperCase() ?? "?"}
        </div>
        <Link href={`/profile/${conversation.otherUser?.username}`} className="flex items-center gap-1.5 font-medium hover:underline">
          {conversation.otherUser?.displayName}{" "}
          {conversation.otherUser?.isVerified && <VerifiedBadge size={14} />}
        </Link>
      </div>

      <div className="card flex-1 space-y-2 overflow-y-auto p-4">
        {messages.map((m) => {
          const mine = m.senderId === session?.user?.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                  mine ? "bg-qwin-primary text-white" : "bg-qwin-surface2 text-qwin-text"
                }`}
              >
                {m.content}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {isRecipientOfRequest ? (
        <div className="card mt-3 flex items-center justify-between p-3">
          <p className="text-sm text-qwin-muted">@{conversation.otherUser?.username} wants to message you.</p>
          <div className="flex gap-2">
            <button onClick={() => respond("decline")} className="btn-secondary text-sm">
              Decline
            </button>
            <button onClick={() => respond("accept")} className="btn-primary text-sm">
              Accept
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSend} className="mt-3 flex gap-2">
          <input
            className="input"
            placeholder={isBlockedFromSending ? "This request was declined" : "Type a message…"}
            value={draft}
            disabled={isBlockedFromSending}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" disabled={sending || isBlockedFromSending} className="btn-primary shrink-0">
            Send
          </button>
        </form>
      )}
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  );
}
