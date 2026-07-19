# JARVIS AI

საქართველოს პირველი AI ასისტენტი — Next.js 14 + Supabase + Anthropic Claude.

## Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript — `artifacts/jarvis/`
- **AI:** Anthropic Claude via `/api/chat` — smart model routing + prompt caching
- **Auth & DB:** Supabase (Google OAuth + email, PostgreSQL)
- **Monorepo:** pnpm workspaces

## How to run

The **JARVIS App** workflow starts the Next.js dev server automatically (`pnpm --filter @workspace/jarvis run dev`).

## Required secrets

| Secret | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase writes (usage_stats) |
| `ANTHROPIC_API_KEY` | Claude API (Haiku + Sonnet) |

## Smart model routing (`artifacts/jarvis/app/api/chat/route.ts`)

- Simple messages → `claude-haiku-4-5-20251001`
- Code / analysis / >500 chars → `claude-sonnet-5-20260630`
- PRO plan: max 10 Sonnet requests/day
- MAX plan: unlimited Sonnet
- System prompt is cached with `cache_control: { type: "ephemeral" }`

## Pending Supabase migration

Run `artifacts/jarvis/supabase/migrations/20260719_usage_stats.sql` in the Supabase Dashboard SQL editor to create the `usage_stats` table (required for routing logs and PRO daily cap).

## User preferences

- Keep existing Georgian-language UI and code structure
- Do not restructure or migrate away from the existing monorepo layout
