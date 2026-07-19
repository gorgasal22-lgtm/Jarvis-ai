import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import { JARVIS_1_API_ID, JARVIS_2_API_ID, toDisplayLabel, isSmart } from '@/lib/jarvis-models';
import {
  isCodeRequest,
  georgianDayStart,
  currentHourBucket,
  FREE_DAILY_CODE_LIMIT,
  FREE_DAILY_MSG_LIMIT,
  FREE_HOURLY_LIMIT,
  type LimitType,
} from '@/lib/free-tier';

// ─── Internal model IDs (never sent to the client) ─────────────────────────
const HAIKU_MODEL  = JARVIS_1_API_ID;
const SONNET_MODEL = JARVIS_2_API_ID;

const SONNET_DAILY_LIMIT_PRO = 10; // PRO plan: max 10 Sonnet requests/day

// ─── Complexity signals (for smart routing) ─────────────────────────────────
const COMPLEXITY_RE  = /```|<code|def |function |class |import |require\(|SELECT |FROM |WHERE /i;
const ANALYSIS_RE    = /analyz|explain|compare|evaluat|summariz|research|investigat|architect|design pattern/i;

function isComplex(text: string): boolean {
  return text.length > 500 || COMPLEXITY_RE.test(text) || ANALYSIS_RE.test(text);
}

// ─── Supabase admin (service-role, bypasses RLS for server-side writes) ─────
function getSupabaseAdmin() {
  const url        = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !serviceKey) throw new Error('Missing Supabase env vars');
  return createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
}

// ─── Verify the caller's JWT and return their user ID ───────────────────────
async function verifyToken(token: string): Promise<string | null> {
  const url     = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  if (!url || !anonKey) return null;

  const sb = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

// ─── Plan check ──────────────────────────────────────────────────────────────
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

// ─── Free-tier limit check ───────────────────────────────────────────────────
// Runs three parallel count queries; returns the limit type hit, or null if ok.
async function checkFreeTierLimits(
  sb: ReturnType<typeof getSupabaseAdmin>,
  userId: string,
  requestType: 'code' | 'regular',
): Promise<LimitType | null> {
  const dayStart  = georgianDayStart().toISOString();
  const hourStart = currentHourBucket().toISOString();

  const [hourlyRes, dailyCodeRes, dailyTotalRes] = await Promise.all([
    // Hourly: all request types
    sb
      .from('usage_stats')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('hour_bucket', hourStart),

    // Daily code requests
    sb
      .from('usage_stats')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('request_type', 'code')
      .gte('created_at', dayStart),

    // Daily total requests
    sb
      .from('usage_stats')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', dayStart),
  ]);

  // Order: hourly → code daily → total daily
  if ((hourlyRes.count ?? 0) >= FREE_HOURLY_LIMIT)                            return 'hourly';
  if (requestType === 'code' && (dailyCodeRes.count ?? 0) >= FREE_DAILY_CODE_LIMIT) return 'code';
  if ((dailyTotalRes.count ?? 0) >= FREE_DAILY_MSG_LIMIT)                     return 'daily';
  return null;
}

// ─── Daily Sonnet count (PRO cap) ────────────────────────────────────────────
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

// ─── Log usage (fire-and-forget) ─────────────────────────────────────────────
function logUsage(
  sb: ReturnType<typeof getSupabaseAdmin>,
  opts: {
    userId: string;
    modelUsed: string;
    cacheHit: boolean;
    tokensSaved: number;
    requestType: 'code' | 'regular';
  },
) {
  sb.from('usage_stats')
    .insert({
      user_id:      opts.userId,
      model_used:   opts.modelUsed,
      cache_hit:    opts.cacheHit,
      tokens_saved: opts.tokensSaved,
      request_type: opts.requestType,
      hour_bucket:  currentHourBucket().toISOString(),
    })
    .then(({ error }) => {
      if (error) console.error('[usage_stats] insert error:', error.message);
    });
}

// ─── POST /api/chat ──────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    // ── 1. Authenticate via JWT ────────────────────────────────────────────
    const authHeader = req.headers.get('authorization') ?? '';
    const token      = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const userId     = token ? await verifyToken(token) : null;

    // ── 2. Parse body ──────────────────────────────────────────────────────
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

    // ── 3. Classify request ────────────────────────────────────────────────
    const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const requestType: 'code' | 'regular' = isCodeRequest(lastUserText) ? 'code' : 'regular';

    // ── 4. Plan check + free-tier limits ──────────────────────────────────
    const sb   = getSupabaseAdmin();
    const plan = userId ? await getUserPlan(sb, userId) : null;

    if (userId && plan === null) {
      // Free user — enforce limits before touching Claude
      const limitHit = await checkFreeTierLimits(sb, userId, requestType);
      if (limitHit) {
        return NextResponse.json(
          { error: 'free_tier_limit', limitType: limitHit },
          { status: 429 },
        );
      }
    }

    // ── 5. Smart model routing ─────────────────────────────────────────────
    let model         = HAIKU_MODEL;
    let routingReason = 'simple';

    if (isComplex(lastUserText)) {
      if (!userId) {
        model         = HAIKU_MODEL;
        routingReason = 'unauthenticated';
      } else if (plan === 'max') {
        model         = SONNET_MODEL;
        routingReason = 'complex';
      } else if (plan === 'pro') {
        const count = await getDailySonnetCount(sb, userId);
        if (count < SONNET_DAILY_LIMIT_PRO) {
          model         = SONNET_MODEL;
          routingReason = 'complex';
        } else {
          model         = HAIKU_MODEL;
          routingReason = 'pro_daily_limit_reached';
        }
      } else {
        model         = HAIKU_MODEL;
        routingReason = 'no_paid_plan';
      }
    }

    // ── 6. Call Claude with prompt caching ────────────────────────────────
    const client = new Anthropic({ apiKey });

    const systemText =
      systemPrompt ??
      'შენ ხარ JARVIS — საქართველოს AI ასისტენტი. პასუხობ ქართულად, ზუსტად და მეგობრულად.';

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

    // ── 7. Cache telemetry ────────────────────────────────────────────────
    const usage = response.usage as Anthropic.Usage & {
      cache_read_input_tokens?:     number;
      cache_creation_input_tokens?: number;
    };
    const cacheReadTokens     = usage.cache_read_input_tokens     ?? 0;
    const cacheCreationTokens = usage.cache_creation_input_tokens ?? 0;
    const cacheHit            = cacheReadTokens > 0;

    // ── 8. Log usage ──────────────────────────────────────────────────────
    if (userId) {
      logUsage(sb, {
        userId,
        modelUsed:   model,
        cacheHit,
        tokensSaved: cacheReadTokens,
        requestType,
      });
    }

    // ── 9. Return ─────────────────────────────────────────────────────────
    const reply        = response.content[0]?.type === 'text' ? response.content[0].text : '';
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
