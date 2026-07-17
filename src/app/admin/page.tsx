"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

type Stats = {
  totalUsers: number;
  totalProjects: number;
  totalPosts: number;
  totalCommunities: number;
  totalBots: number;
  pendingReports: number;
  bannedUsers: number;
  frozenUsers: number;
  circulatingQC: number;
  lifetimeIssuedQC: number;
};

type AdminUser = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  status: string;
  isVerified: boolean;
  banReason: string | null;
};

type ReportItem = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string;
  createdAt: string;
  reporter: { username: string; displayName: string };
};

export default function AdminConsolePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState<"overview" | "users" | "reports" | "audit">("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const isSuperAdmin = (session?.user as any)?.role === "SUPER_ADMIN";

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }
    fetch("/api/admin/stats")
      .then((r) => {
        setAllowed(r.ok);
        return r.json();
      })
      .then((data) => setStats(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function searchUsers() {
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    setUsers(data.users ?? []);
  }

  async function loadReports() {
    const res = await fetch("/api/reports?status=PENDING");
    const data = await res.json();
    setReports(data.reports ?? []);
  }

  async function loadAudit() {
    const res = await fetch("/api/admin/audit-log");
    const data = await res.json();
    setLogs(data.logs ?? []);
  }

  useEffect(() => {
    if (tab === "users") searchUsers();
    if (tab === "reports") loadReports();
    if (tab === "audit") loadAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function moderate(userId: string, action: string) {
    const reason = action === "ban" || action === "freeze" ? prompt("Reason?") ?? "" : "";
    const res = await fetch(`/api/admin/users/${userId}/moderate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason })
    });
    if (res.ok) searchUsers();
    else alert((await res.json()).error);
  }

  async function updateRole(userId: string, role: string) {
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role })
    });
    if (res.ok) searchUsers();
    else alert((await res.json()).error);
  }

  async function toggleVerified(userId: string, isVerified: boolean) {
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVerified: !isVerified })
    });
    if (res.ok) searchUsers();
  }

  async function resolveReport(id: string, action: "resolve" | "dismiss") {
    const res = await fetch(`/api/reports/${id}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    if (res.ok) loadReports();
  }

  if (allowed === false) {
    return (
      <div className="card p-8 text-center text-qwin-muted">
        You do not have access to the admin console.
      </div>
    );
  }
  if (!stats) return <div className="card h-64 animate-pulse" />;

  return (
    <div className="mx-auto grid max-w-4xl gap-4">
      <div className="card p-5">
        <h1 className="font-display text-xl font-bold">👑 Control Center</h1>
        <p className="text-sm text-qwin-muted">Visible only to Moderators and the Super Admin.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["overview", "users", "reports", "audit"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={tab === t ? "btn-primary text-sm capitalize" : "btn-secondary text-sm capitalize"}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Users", stats.totalUsers],
            ["Projects", stats.totalProjects],
            ["Posts", stats.totalPosts],
            ["Communities", stats.totalCommunities],
            ["Bots", stats.totalBots],
            ["Pending reports", stats.pendingReports],
            ["Banned", stats.bannedUsers],
            ["Frozen", stats.frozenUsers],
            ["QC in circulation", stats.circulatingQC],
            ["QC issued lifetime", stats.lifetimeIssuedQC]
          ].map(([label, value]) => (
            <div key={label as string} className="card p-4">
              <p className="text-xs text-qwin-muted">{label}</p>
              <p className="font-display text-2xl font-bold">{value as number}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "users" && (
        <div className="card p-5">
          <div className="flex gap-2">
            <input
              className="input"
              placeholder="Search username, email, name…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchUsers()}
            />
            <button onClick={searchUsers} className="btn-secondary shrink-0 text-sm">
              Search
            </button>
          </div>

          <div className="mt-4 divide-y divide-qwin-border">
            {users.map((u) => (
              <div key={u.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {u.displayName} <span className="text-qwin-muted">@{u.username}</span>
                    </p>
                    <p className="text-xs text-qwin-muted">
                      {u.email} · {u.role} · {u.status}
                      {u.banReason && ` — "${u.banReason}"`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {u.status === "ACTIVE" ? (
                      <>
                        <button onClick={() => moderate(u.id, "freeze")} className="btn-secondary px-2 py-1 text-xs">
                          Freeze
                        </button>
                        <button onClick={() => moderate(u.id, "ban")} className="btn-secondary px-2 py-1 text-xs text-red-400">
                          Ban
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => moderate(u.id, u.status === "BANNED" ? "unban" : "unfreeze")}
                        className="btn-secondary px-2 py-1 text-xs"
                      >
                        Restore
                      </button>
                    )}
                    {isSuperAdmin && (
                      <>
                        <button onClick={() => toggleVerified(u.id, u.isVerified)} className="btn-secondary px-2 py-1 text-xs">
                          {u.isVerified ? "Unverify" : "Verify"}
                        </button>
                        <select
                          className="input h-auto px-2 py-1 text-xs"
                          value={u.role}
                          onChange={(e) => updateRole(u.id, e.target.value)}
                        >
                          {["USER", "PREMIUM", "VERIFIED_DEVELOPER", "BUSINESS", "MODERATOR"].map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "reports" && (
        <div className="card p-5">
          {reports.length === 0 && <p className="text-sm text-qwin-muted">No pending reports.</p>}
          <div className="divide-y divide-qwin-border">
            {reports.map((r) => (
              <div key={r.id} className="py-3 text-sm">
                <p className="font-medium">
                  {r.targetType} · {r.reason}
                </p>
                <p className="text-xs text-qwin-muted">
                  reported by @{r.reporter.username} · target ID {r.targetId} · {new Date(r.createdAt).toLocaleString()}
                </p>
                {r.details && <p className="mt-1 text-xs">{r.details}</p>}
                <div className="mt-2 flex gap-2">
                  <button onClick={() => resolveReport(r.id, "resolve")} className="btn-secondary px-2 py-1 text-xs">
                    Mark resolved
                  </button>
                  <button onClick={() => resolveReport(r.id, "dismiss")} className="btn-secondary px-2 py-1 text-xs">
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="card p-5">
          <div className="divide-y divide-qwin-border">
            {logs.map((l) => (
              <div key={l.id} className="py-2 text-xs">
                <span className="text-qwin-primary2">{l.action}</span> by @{l.actorUsername} on {l.targetType}:{l.targetId}
                {l.reason && ` — "${l.reason}"`} · {new Date(l.createdAt).toLocaleString()}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
