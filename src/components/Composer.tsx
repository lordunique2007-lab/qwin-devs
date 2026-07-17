"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import type { FeedPost } from "./PostCard";

export default function Composer({ onPosted }: { onPosted: (post: FeedPost) => void }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session) {
    return (
      <div className="card flex items-center justify-between p-4">
        <p className="text-sm text-qwin-muted">Sign in to share an update with the community.</p>
        <button onClick={() => router.push("/login")} className="btn-primary text-sm">
          Log in
        </button>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not post.");
        return;
      }
      onPosted(data.post);
      setContent("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card p-4">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        maxLength={3000}
        rows={3}
        placeholder="What are you building today?"
        className="input resize-none"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-qwin-muted">{content.length}/3000</span>
        {error && <span className="text-xs text-red-400">{error}</span>}
        <button type="submit" disabled={submitting || !content.trim()} className="btn-primary text-sm">
          {submitting ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}
