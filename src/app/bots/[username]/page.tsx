"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import VerifiedBadge from "@/components/VerifiedBadge";

type Command = { trigger: string; description: string; response?: string; usageCount: number };
type BotDetail = {
  username: string;
  name: string;
  description: string;
  category: string;
  isVerified: boolean;
  status: string;
  welcomeMessage: string;
  commandsExecuted: number;
  tokenPreview?: string;
  owner: { username: string; displayName: string; isVerified: boolean };
};

export default function BotDetailPage() {
  const params = useParams<{ username: string }>();
  const [bot, setBot] = useState<BotDetail | null>(null);
  const [commands, setCommands] = useState<Command[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);

  const [newTrigger, setNewTrigger] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newResponse, setNewResponse] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [testTrigger, setTestTrigger] = useState("/start");
  const [testOutput, setTestOutput] = useState<string | null>(null);
  const [testToken, setTestToken] = useState("");

  async function load() {
    const res = await fetch(`/api/bots/${params.username}`);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const data = await res.json();
    setBot(data.bot);
    setCommands(data.commands);
    setIsOwner(data.isOwner);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.username]);

  async function addCommand(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/bots/${params.username}/commands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trigger: newTrigger, description: newDescription, response: newResponse })
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setNewTrigger("");
    setNewDescription("");
    setNewResponse("");
    load();
  }

  async function deleteCommand(trigger: string) {
    await fetch(`/api/bots/${params.username}/commands?trigger=${encodeURIComponent(trigger)}`, { method: "DELETE" });
    load();
  }

  async function regenerateToken() {
    const res = await fetch(`/api/bots/${params.username}/regenerate-token`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      setTestToken(data.token);
      alert(`New token (copy it now, it won't be shown again):\n\n${data.token}`);
      load();
    }
  }

  async function runTest() {
    const res = await fetch(`/api/bots/${params.username}/invoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${testToken}` },
      body: JSON.stringify({ trigger: testTrigger })
    });
    const data = await res.json();
    setTestOutput(res.ok ? data.response : `Error: ${data.error}`);
  }

  if (loading) return <div className="card h-64 animate-pulse" />;
  if (!bot) return <div className="card p-8 text-center text-qwin-muted">Bot not found.</div>;

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <div className="card p-6">
        <h1 className="flex items-center gap-1.5 font-display text-xl font-bold">
          🤖 {bot.name} {bot.isVerified && <VerifiedBadge size={16} />}
        </h1>
        <p className="text-sm text-qwin-muted">@{bot.username} · {bot.category}</p>
        <p className="mt-3 text-sm">{bot.description}</p>
        <p className="mt-3 text-xs text-qwin-muted">
          Owner: @{bot.owner.username} {bot.owner.isVerified && <VerifiedBadge size={11} />} · {bot.commandsExecuted} command runs
        </p>
      </div>

      {isOwner && (
        <div className="card p-6">
          <h2 className="font-display font-semibold">API token</h2>
          <p className="mt-1 text-sm text-qwin-muted">Current: {bot.tokenPreview}</p>
          <button onClick={regenerateToken} className="btn-secondary mt-2 text-sm">
            Regenerate token
          </button>
        </div>
      )}

      <div className="card p-6">
        <h2 className="font-display font-semibold">Commands</h2>
        <div className="mt-3 divide-y divide-qwin-border">
          {commands.length === 0 && <p className="py-4 text-sm text-qwin-muted">No custom commands yet.</p>}
          {commands.map((c) => (
            <div key={c.trigger} className="flex items-center justify-between py-2 text-sm">
              <div>
                <p className="font-mono text-qwin-primary2">{c.trigger}</p>
                <p className="text-xs text-qwin-muted">{c.description}</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-qwin-muted">
                <span>{c.usageCount} runs</span>
                {isOwner && (
                  <button onClick={() => deleteCommand(c.trigger)} className="text-red-400 hover:underline">
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {isOwner && (
          <form onSubmit={addCommand} className="mt-4 space-y-2 border-t border-qwin-border pt-4">
            <input
              required
              placeholder="/trigger"
              className="input"
              value={newTrigger}
              onChange={(e) => setNewTrigger(e.target.value)}
            />
            <input
              placeholder="Description"
              className="input"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
            />
            <textarea
              required
              placeholder="Response text"
              rows={3}
              className="input resize-none"
              value={newResponse}
              onChange={(e) => setNewResponse(e.target.value)}
            />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" className="btn-primary text-sm">
              Add command
            </button>
          </form>
        )}
      </div>

      {isOwner && (
        <div className="card p-6">
          <h2 className="font-display font-semibold">Test console</h2>
          <p className="mt-1 text-xs text-qwin-muted">
            Calls the real Bot API (<code>POST /api/bots/{bot.username}/invoke</code>) with a token you paste in.
          </p>
          <div className="mt-3 space-y-2">
            <input
              placeholder="Paste a bot token to test with"
              className="input"
              value={testToken}
              onChange={(e) => setTestToken(e.target.value)}
            />
            <div className="flex gap-2">
              <input className="input" value={testTrigger} onChange={(e) => setTestTrigger(e.target.value)} />
              <button onClick={runTest} className="btn-secondary shrink-0 text-sm">
                Run
              </button>
            </div>
            {testOutput && <div className="rounded-xl bg-qwin-surface2 p-3 text-sm whitespace-pre-wrap">{testOutput}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
