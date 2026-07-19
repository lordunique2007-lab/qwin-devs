"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import VerifiedBadge from "./VerifiedBadge";
import { useLocale } from "./LocaleProvider";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n";

type SearchResults = {
  users: { username: string; displayName: string; isVerified: boolean }[];
  projects: { slug: string; name: string; category: string }[];
  bots: { username: string; name: string; category: string }[];
  communities: { slug: string; name: string; type: string }[];
};

export default function Navbar() {
  const { data: session, status } = useSession();
  const { locale, setLocale, t } = useLocale();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((data) => {
          setResults(data);
          setOpen(true);
        });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    async function poll() {
      const res = await fetch("/api/notifications");
      if (!res.ok || !active) return;
      const data = await res.json();
      setUnread(data.unreadCount);
    }
    poll();
    const i = setInterval(poll, 15000);
    return () => {
      active = false;
      clearInterval(i);
    };
  }, [status]);

  const hasResults =
    results && (results.users.length || results.projects.length || results.bots.length || results.communities.length);

  return (
    <header className="sticky top-0 z-50 border-b border-qwin-border bg-qwin-bg/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="font-display text-lg font-bold tracking-tight text-qwin-text shrink-0">
          Qwin<span className="text-qwin-primary2">Devs</span>
        </Link>

        <div ref={boxRef} className="relative hidden flex-1 md:block">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => query.length >= 2 && setOpen(true)}
            placeholder="Search users, projects, bots, communities…"
            className="input h-10"
          />
          {open && (
            <div className="absolute left-0 right-0 top-12 max-h-96 overflow-y-auto rounded-xl border border-qwin-border bg-qwin-surface p-2 shadow-lg">
              {!hasResults && <p className="p-3 text-sm text-qwin-muted">No results.</p>}

              {results?.users && results.users.length > 0 && (
                <SearchGroup label="Developers">
                  {results.users.map((u) => (
                    <Link key={u.username} href={`/profile/${u.username}`} onClick={() => setOpen(false)} className="search-row">
                      {u.displayName} {u.isVerified && <VerifiedBadge size={12} />}{" "}
                      <span className="text-qwin-muted">@{u.username}</span>
                    </Link>
                  ))}
                </SearchGroup>
              )}
              {results?.projects && results.projects.length > 0 && (
                <SearchGroup label="Projects">
                  {results.projects.map((p) => (
                    <Link key={p.slug} href={`/projects/${p.slug}`} onClick={() => setOpen(false)} className="search-row">
                      {p.name} <span className="text-qwin-muted">· {p.category}</span>
                    </Link>
                  ))}
                </SearchGroup>
              )}
              {results?.bots && results.bots.length > 0 && (
                <SearchGroup label="Bots">
                  {results.bots.map((b) => (
                    <Link key={b.username} href={`/bots/${b.username}`} onClick={() => setOpen(false)} className="search-row">
                      🤖 {b.name} <span className="text-qwin-muted">@{b.username}</span>
                    </Link>
                  ))}
                </SearchGroup>
              )}
              {results?.communities && results.communities.length > 0 && (
                <SearchGroup label="Communities">
                  {results.communities.map((c) => (
                    <Link key={c.slug} href={`/communities/${c.slug}`} onClick={() => setOpen(false)} className="search-row">
                      {c.type === "CHANNEL" ? "📢" : "👥"} {c.name}
                    </Link>
                  ))}
                </SearchGroup>
              )}
            </div>
          )}
        </div>

        <nav className="ml-auto flex items-center gap-2">
          <Link href="/projects" className="btn-secondary hidden sm:inline-flex text-sm">
            Explore
          </Link>
          <Link href="/communities" className="btn-secondary hidden sm:inline-flex text-sm">
            Communities
          </Link>
          <Link href="/bots" className="btn-secondary hidden sm:inline-flex text-sm">
            Bots
          </Link>
          <Link href="/premium" className="btn-secondary hidden sm:inline-flex text-sm text-qwin-gold">
            ✨ Premium
          </Link>
          <Link href="/team" className="btn-secondary hidden sm:inline-flex text-sm">
            Meet the Devs
          </Link>

          {status === "authenticated" ? (
            <>
              {((session.user as any).role === "SUPER_ADMIN" || (session.user as any).role === "MODERATOR") && (
                <Link href="/admin" className="btn-secondary text-sm">
                  👑
                </Link>
              )}
              <Link href="/notifications" className="btn-secondary relative text-sm">
                🔔
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-qwin-primary px-1 text-[10px] text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
              <Link href="/messages" className="btn-secondary text-sm">
                💬
              </Link>
              <Link href="/wallet" className="btn-secondary text-sm">
                💎 Wallet
              </Link>
              <Link href={`/profile/${session.user.username}`} className="btn-secondary text-sm">
                {session.user.name ?? session.user.username}
              </Link>
              <Link href="/settings" className="btn-secondary text-sm">
                ⚙️
              </Link>
              <button onClick={() => signOut({ callbackUrl: "/" })} className="btn-secondary text-sm">
                Sign out
              </button>
            </>
          ) : status === "loading" ? (
            <div className="h-10 w-24 animate-pulse rounded-xl bg-qwin-surface2" />
          ) : (
            <>
              <Link href="/login" className="btn-secondary text-sm">
                Log in
              </Link>
              <Link href="/register" className="btn-primary text-sm">
                Join
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function SearchGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-1">
      <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-qwin-muted">{label}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}
