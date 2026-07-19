import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import { JARVIS_1_API_ID, JARVIS_2_API_ID, toDisplayLabel, isSmart } from '@/lib/jarvis-models';

// ─── Internal model IDs (never sent to the client) ─────────────────────────
const HAIKU_MODEL  = JARVIS_1_API_ID;
const SONNET_MODEL = JARVIS_2_API_ID;

const SONNET_DAILY_LIMIT_PRO = 10; // PRO plan: max 10 Sonnet requests/day

// ─── Complexity signals ─────────────────────────────────────────────────────
const CODE_RE     = /```|<code|def |function |class |import |require\(|SELECT |FROM |WHERE /i;
const ANALYSIS_RE = /analyz|explain|compare|evaluat|summariz|research|investigat|architect|design pattern/i;

function isComplex(text: string): boolean {
  return text.length > 500 || CODE_RE.test(text) || ANALYSIS_RE.test(text);
}

// ─── Supabase admin (service-role, bypasses RLS for server-side writes) ────
function getSupabaseAdmin() {
  const url        = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !serviceKey) throw new Error('Missing Supabase env vars');
  return createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
}

// ─── Verify the caller's JWT and return their user ID ──────────────────────
// Uses the anon client so Supabase validates the token with its own secret.
async function verifyToken(token: string): Promise<string | null> {
  const url     = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  if (!url || !anonKey) return null;

  const sb = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

// ─── Plan check ─────────────────────────────────────────────────────────────
// Checks profiles.plan first (as specified), falls back to subscriptions.
async function getUserPlan(
  sb: ReturnType<typeof getSupabaseAdmin>,
  userId: string,
): Promise<'pro' | 'max' | null> {
  const { data: profile } = await sb
    .from('profiles')
    .select('plan')
    .eq('id', userId)
    .maybeSingle();
  if (profile?.plan === 'pro' || profile?.plan === 'max') return profile.plan;

  const { data: sub } = await sb
    .from('subscriptions')
    .select('plan')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (sub?.plan === 'pro' || sub?.plan === 'max') return sub.plan as 'pro' | 'max';

  return null;
}

// ─── Daily Sonnet usage count ────────────────────────────────────────────────
async function getDailySonnetCount(
  sb: ReturnType<typeof getSupabaseAdmin>,
  userId: string,
): Promise<number> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { count } = await sb
    .from('usage_stats')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('model_used', SONNET_MODEL)
    .gte('created_at', startOfDay.toISOString());

  return count ?? 0;
}

// ─── Log usage (fire-and-forget, never blocks the response) ─────────────────
function logUsage(
  sb: ReturnType<typeof getSupabaseAdmin>,
  opts: { userId: string; modelUsed: string; cacheHit: boolean; tokensSaved: number },
) {
  sb.from('usage_stats')
    .insert({
      user_id:      opts.userId,
      model_used:   opts.modelUsed,
      cache_hit:    opts.cacheHit,
      tokens_saved: opts.tokensSaved,
    })
    .then(({ error }) => {
      if (error) console.error('[usage_stats] insert error:', error.message);
    });
}

// ─── POST /api/chat ──────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    // ── Authenticate caller via JWT ────────────────────────────────────────
    // userId is ALWAYS derived from the verified token, never from the body.
    const authHeader = req.headers.get('authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    const userId = token ? await verifyToken(token) : null;
    // Unauthenticated callers are allowed but capped to Haiku only.

    // ── Parse body ─────────────────────────────────────────────────────────
    const body = await req.json();
    const { messages, systemPrompt }: {
      messages: { role: string; content: string }[];
      systemPrompt?: string;
    } = body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'messages array is required' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 });
    }

    // ── Smart routing ──────────────────────────────────────────────────────
    const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    let model         = HAIKU_MODEL;
    let routingReason = 'simple';

    if (isComplex(lastUserText)) {
      if (!userId) {
        // Unauthenticated: complex prompt but no verified identity → Haiku
        model         = HAIKU_MODEL;
        routingReason = 'unauthenticated';
      } else {
        // Authenticated: check paid plan before granting Sonnet
        const sb   = getSupabaseAdmin();
        const plan = await getUserPlan(sb, userId);

        if (plan === 'max') {
          // MAX plan: unlimited Sonnet
          model         = SONNET_MODEL;
          routingReason = 'complex';
        } else if (plan === 'pro') {
          // PRO plan: Sonnet up to daily cap
          const count = await getDailySonnetCount(sb, userId);
          if (count < SONNET_DAILY_LIMIT_PRO) {
            model         = SONNET_MODEL;
            routingReason = 'complex';
          } else {
            model         = HAIKU_MODEL;
            routingReason = 'pro_daily_limit_reached';
          }
        } else {
          // Free / unknown plan: Haiku only
          model         = HAIKU_MODEL;
          routingReason = 'no_paid_plan';
        }
      }
    }

    // ── Build request with prompt caching ──────────────────────────────────
    const client = new Anthropic({ apiKey });

    const systemText =
      systemPrompt ??
      'შენ ხარ JARVIS — საქართველოს AI ასისტენტი. პასუხობ ქართულად, ზუსტად და მეგობრულად.';

    // cache_control marks the system prompt for Anthropic prompt caching,
    // reducing latency and cost on repeated requests with the same prompt.
    const systemWithCache = [
      {
        type: 'text' as const,
        text: systemText,
        cache_control: { type: 'ephemeral' },
      },
    ];

    const anthropicMessages = messages.map((m) => ({
      role:    (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.content,
    }));

    const response = await client.messages.create({
      model,
      max_tokens: 4096,
      system:     systemWithCache,
      messages:   anthropicMessages,
    });

    // ── Detect cache hit ───────────────────────────────────────────────────
    const usage = response.usage as Anthropic.Usage & {
      cache_read_input_tokens?:     number;
      cache_creation_input_tokens?: number;
    };
    const cacheReadTokens     = usage.cache_read_input_tokens     ?? 0;
    const cacheCreationTokens = usage.cache_creation_input_tokens ?? 0;
    const cacheHit            = cacheReadTokens > 0;

    // ── Log usage (authenticated users only) ──────────────────────────────
    if (userId) {
      logUsage(getSupabaseAdmin(), {
        userId,
        modelUsed:   model,
        cacheHit,
        tokensSaved: cacheReadTokens,
      });
    }

    // ── Return ─────────────────────────────────────────────────────────────
    const reply = response.content[0]?.type === 'text' ? response.content[0].text : '';

    // User-facing model name — never exposes the internal Anthropic model ID
    const modelDisplay = toDisplayLabel(model);

    return NextResponse.json({
      reply,
      model:   modelDisplay,
      routing: { reason: routingReason, isSmart: isSmart(model) },
      cache:   { hit: cacheHit, readTokens: cacheReadTokens, creationTokens: cacheCreationTokens, tokensSaved: cacheReadTokens },
      usage:   { inputTokens: usage.input_tokens, outputTokens: usage.output_tokens },
    });

  } catch (err: unknown) {
    console.error('[api/chat]', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
