# Qwin Devs

Where Developers Build. Share. Connect. Grow.

Founded by **Qwingrace**.

This is a real, working Next.js application — not a mockup. Every button, form, and API
route in this codebase talks to an actual PostgreSQL database through Prisma. Nothing
below is a placeholder page or a "coming soon."

## What's built

- **Auth (Part 1–2)** — registration with live username availability, password strength
  meter, bcrypt password hashing, NextAuth JWT sessions, reserved-username enforcement,
  banned/frozen accounts blocked at login.
- **Profiles (Part 2)** — public profile pages, follower/following counts, real
  follow/unfollow, an animated verified badge (`src/components/VerifiedBadge.tsx`) —
  a hand-drawn SVG checkmark that pops in and pulses, in the same visual language as
  Telegram/WhatsApp/Facebook's blue check, not an emoji.
- **Project marketplace (Part 3)** — publish, browse, search, filter by category, sort,
  star ratings + written reviews, download tracking with a real counter.
- **Social feed (Part 4)** — text posts, likes, infinite scroll pagination.
- **Messaging (Part 5)** — 1:1 chats, message requests (a non-follower's first message
  goes to Requests until accepted/declined), blocking (which also severs any follow
  relationship), polling-based live updates.
- **Groups & Channels (Part 6)** — public/private groups (member chat) or channels
  (broadcast posts), role hierarchy (Owner > Admin > Moderator > Member) with real
  rank-enforced promote/demote/kick/ban, invite links, join/leave.
- **Botmother (Part 7)** — create bots with per-role creation limits, hashed API tokens
  shown once, custom `/commands` with a real response engine, a public
  `POST /api/bots/{username}/invoke` API authenticated with the bot's own token, a
  built-in test console. The official `@botmother` account ships pre-seeded and verified.
- **Qwin Currency wallet (Part 8)** — every account gets a wallet on signup, atomic
  peer-to-peer transfers (no negative balances, no partial transfers — see
  `src/lib/wallet.ts`), full transaction history, wallet notifications.
- **Admin / moderation console (Part 9)** — hidden `/admin` route visible only to
  Moderators and the Super Admin: platform stats, user search, ban/freeze/restore,
  role & verification management (Super Admin only), a reports queue, and an immutable
  audit log that records every action.
- **Notifications & global search (Part 10)** — a real `Notification` model wired into
  follows and wallet transfers, an unread badge in the nav, and one search box that
  queries users, projects, bots, and communities together.

Everything server-side enforces its own auth and permission checks — the UI never trusts
the client for anything that matters.

## Stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL · NextAuth.js

## Run it locally

You'll need Node 18+ and a PostgreSQL database (a free one from
[Neon](https://neon.tech) or [Supabase](https://supabase.com) takes about a minute to
create).

```bash
npm install
cp .env.example .env
# edit .env: paste your DATABASE_URL, and set NEXTAUTH_SECRET to the output of:
#   openssl rand -base64 32

npm run db:push     # creates all tables from prisma/schema.prisma
npm run db:seed     # creates the founder account + the official @botmother bot
npm run dev          # http://localhost:3000
```

The seed prints two things you need to save:

- The founder login: email `founder@qwindevs.com`, password `ChangeMe123!` (change this
  immediately — it's the Super Admin account).
- The `@botmother` bot's API token (shown once, in the terminal).

## Push to GitHub

```bash
git init
git add .
git commit -m "Qwin Devs: full platform — auth, marketplace, social, messaging, groups, Botmother, wallet, admin"
git branch -M main
git remote add origin https://github.com/<your-username>/qwin-devs.git
git push -u origin main
```

## Deploy to Vercel

1. Import the GitHub repo at [vercel.com/new](https://vercel.com/new).
2. Add a Postgres database — Vercel's own Storage tab offers one-click Postgres
   (powered by Neon), or paste an external `DATABASE_URL`.
3. Set environment variables in the Vercel project settings:
   - `DATABASE_URL`
   - `NEXTAUTH_SECRET`
   - `NEXTAUTH_URL` → your production URL, e.g. `https://qwin-devs.vercel.app`
4. Deploy. Vercel runs `npm install` (which triggers `prisma generate` via
   `postinstall`) and then `npm run build` automatically.
5. After the first deploy, run the schema push and seed once against production, either
   from your machine (point `DATABASE_URL` at the prod database) or via Vercel's CLI:

```bash
vercel env pull .env.production.local
npx prisma db push
npx tsx prisma/seed.ts
```

## Project structure

```
prisma/schema.prisma          Every data model: users, wallets, transactions, projects,
                               ratings, downloads, posts, likes, follows, conversations,
                               messages, blocks, communities, bots, reports, audit logs,
                               notifications.

src/lib/wallet.ts             Atomic Qwin Currency ledger.
src/lib/messaging.ts          1:1 chat rules — blocking, message requests.
src/lib/community.ts          Group/channel role hierarchy and membership rules.
src/lib/bot-token.ts          Bot API token generation/hashing (shown once, like an API key).
src/lib/admin.ts              Admin/moderator permission gate + audit log writer.
src/lib/validation.ts         Username/password/bio rules straight from the spec.

src/app/api/**                REST endpoints. Every one enforces auth server-side.
src/app/**/page.tsx           Real pages wired to those endpoints — no dummy data.
src/components/VerifiedBadge.tsx   The animated checkmark used everywhere a badge appears.
```

## Design decisions worth knowing about

- **Messaging is polling-based, not websockets.** Vercel's serverless functions can't
  hold a persistent connection open. The chat UI polls every 3 seconds, which is honest
  about the constraint rather than faking a websocket that would break on Vercel. Swap
  in Pusher, Ably, or a separate long-running Socket.IO server later — the data model
  doesn't need to change.
- **Bot tokens are bcrypt-hashed**, exactly like passwords. The plaintext is shown
  exactly once (at creation, and once more at regeneration) and never stored or
  retrievable again.
- **The admin console is a normal route, not a separate app**, gated by a server-side
  role check on every API call (`src/lib/admin.ts`) — not just hidden in the UI.
- **The audit log has no update/delete endpoint.** By design — the spec calls for logs
  that "cannot be edited," so there simply isn't a code path that does it.

## What's intentionally not built yet

This is a large, honest platform, not a padded one — a few things from the original
spec are genuinely out of scope for now and would be their own follow-up modules:

- Real-time delivery (websockets) in place of polling for chat/group chat.
- File uploads for project downloads (the `fileUrl`/`fileName` columns exist on
  `Project`; wiring them to actual object storage — S3, R2, etc. — is a follow-up).
- Voice messages, stickers, and story/24h-expiry content from Part 5.
- Premium tiers, boosts, and gifting cosmetics beyond raw QC transfers from Part 8.
- Localization/i18n and the full accessibility audit from Part 10.

Each of those slots into the same schema-first, server-validated pattern used
throughout — nothing here needs to be rewritten to add them.
