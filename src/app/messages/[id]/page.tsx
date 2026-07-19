"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import VerifiedBadge from "@/components/VerifiedBadge";
import StickerPicker from "@/components/StickerPicker";
import MessageBubble from "@/components/MessageBubble";
import { usePusherChannel, isRealtimeEnabled } from "@/hooks/usePusherChannel";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { uploadFile } from "@/lib/upload-client";

type Message = {
  id: string;
  content: string;
  type: "TEXT" | "STICKER" | "VOICE" | "IMAGE" | "VIDEO";
  mediaUrl?: string | null;
  mediaDurationSec?: number | null;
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

const FALLBACK_POLL_MS = 15000; // Slow safety-net poll in case Pusher isn't configured or drops.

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
  const voice = useVoiceRecorder();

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
      setMessages((prev) => mergeMessages(prev, data.messages));
    }

    if (data.messages.length > 0) {
      lastFetchRef.current = data.messages[data.messages.length - 1].createdAt;
    } else if (initial) {
      lastFetchRef.current = new Date(0).toISOString();
    }

    setLoading(false);
  }

  function mergeMessages(prev: Message[], incoming: Message[]) {
    const ids = new Set(prev.map((m) => m.id));
    const fresh = incoming.filter((m) => !ids.has(m.id));
    return fresh.length ? [...prev, ...fresh] : prev;
  }

  // Real-time: instant delivery when Pusher is configured.
  usePusherChannel<Message>(conversation?.id ?? null, "new-message", (incoming) => {
    setMessages((prev) => mergeMessages(prev, [incoming]));
    lastFetchRef.current = incoming.createdAt;
  });

  useEffect(() => {
    poll(true);
    // Fallback poll only matters when real-time isn't configured, but it's
    // harmless (and a good safety net) to keep it running either way.
    const interval = setInterval(() => poll(false), FALLBACK_POLL_MS);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendPayload(payload: { content: string; type: "TEXT" | "STICKER" | "VOICE" | "IMAGE" | "VIDEO"; mediaUrl?: string; mediaDurationSec?: number }) {
    setSending(true);
    setError(null);
    const res = await fetch(`/api/conversations/${params.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    setSending(false);
    if (!res.ok) {
      setError(data.error ?? "Could not send message.");
      return;
    }
    setMessages((prev) => mergeMessages(prev, [data.message]));
    lastFetchRef.current = data.message.createdAt;
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    const content = draft;
    setDraft("");
    await sendPayload({ content, type: "TEXT" });
  }

  async function handleSticker(sticker: string) {
    await sendPayload({ content: sticker, type: "STICKER" });
  }

  async function handleVoiceStop() {
    const result = await voice.stop();
    if (!result) return;
    try {
      const file = new File([result.blob], `voice-${Date.now()}.webm`, { type: "audio/webm" });
      const uploaded = await uploadFile(file, "voice");
      await sendPayload({
        content: "🎤 Voice message",
        type: "VOICE",
        mediaUrl: uploaded.url,
        mediaDurationSec: result.durationSec
      });
    } catch {
      setError("Voice upload failed. Make sure file uploads are configured (BLOB_READ_WRITE_TOKEN).");
    }
  }

  async function handleMediaAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const isVideo = file.type.startsWith("video");
      const uploaded = await uploadFile(file, "chat");
      await sendPayload({
        content: isVideo ? "🎬 Video" : "🖼 Photo",
        type: isVideo ? "VIDEO" : "IMAGE",
        mediaUrl: uploaded.url
      });
    } catch {
      setError("Media upload failed. Make sure file uploads are configured (BLOB_READ_WRITE_TOKEN).");
    } finally {
      e.target.value = "";
    }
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
        <Link href="/messages" className="text-qwin-muted" aria-label="Back to messages">
          ←
        </Link>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-qwin-surface2 font-medium">
          {conversation.otherUser?.displayName.charAt(0).toUpperCase() ?? "?"}
        </div>
        <Link href={`/profile/${conversation.otherUser?.username}`} className="flex items-center gap-1.5 font-medium hover:underline">
          {conversation.otherUser?.displayName}{" "}
          {conversation.otherUser?.isVerified && <VerifiedBadge size={14} />}
        </Link>
        {!isRealtimeEnabled() && (
          <span className="ml-auto text-xs text-qwin-muted" title="Add Pusher env vars for instant delivery">
            ⏱ syncing
          </span>
        )}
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
                <MessageBubble message={m} mine={mine} />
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
            aria-label="Message"
          />
          <StickerPicker onPick={handleSticker} />
          <label className="btn-secondary shrink-0 cursor-pointer px-3" aria-label="Attach photo or video">
            📎
            <input type="file" accept="image/*,video/*" className="hidden" onChange={handleMediaAttach} disabled={isBlockedFromSending} />
          </label>
          {voice.recording ? (
            <button
              type="button"
              onClick={handleVoiceStop}
              className="btn-primary shrink-0 animate-pulse px-3"
              aria-label="Stop recording and send"
            >
              ⏹ {voice.seconds}s
            </button>
          ) : (
            <button
              type="button"
              onClick={() => voice.start().catch((e) => setError(e.message))}
              disabled={isBlockedFromSending}
              className="btn-secondary shrink-0 px-3"
              aria-label="Record a voice message"
            >
              🎤
            </button>
          )}
          <button type="submit" disabled={sending || isBlockedFromSending} className="btn-primary shrink-0">
            Send
          </button>
        </form>
      )}
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  );
}
