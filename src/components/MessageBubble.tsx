"use client";

type MessageLike = {
  content: string;
  type: "TEXT" | "STICKER" | "VOICE" | "IMAGE" | "VIDEO";
  mediaUrl?: string | null;
  mediaDurationSec?: number | null;
};

export default function MessageBubble({ message, mine }: { message: MessageLike; mine: boolean }) {
  if (message.type === "STICKER") {
    return <div className="text-5xl leading-none">{message.content}</div>;
  }

  if (message.type === "VOICE" && message.mediaUrl) {
    return (
      <div className="flex items-center gap-2">
        <audio controls src={message.mediaUrl} className="h-8 max-w-[200px]" />
        {message.mediaDurationSec ? (
          <span className="text-xs opacity-70">{message.mediaDurationSec}s</span>
        ) : null}
      </div>
    );
  }

  if (message.type === "IMAGE" && message.mediaUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={message.mediaUrl} alt="" className="max-h-64 max-w-[220px] rounded-lg object-cover" />
    );
  }

  if (message.type === "VIDEO" && message.mediaUrl) {
    return <video src={message.mediaUrl} controls className="max-h-64 max-w-[220px] rounded-lg" />;
  }

  return <span>{message.content}</span>;
}
