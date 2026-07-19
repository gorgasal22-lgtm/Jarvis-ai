/**
 * Free-tier limit constants and helpers.
 * All enforcement happens server-side in /api/chat/route.ts.
 * This file is also safe to import on the client (no secrets used).
 */

// ─── Daily limits (reset at midnight Georgian time, UTC+4) ─────────────────
export const FREE_DAILY_CODE_LIMIT = 3;   // code-generation requests/day
export const FREE_DAILY_MSG_LIMIT  = 10;  // total messages/day
export const FREE_HOURLY_LIMIT     = 5;   // messages/hour

export type LimitType = 'code' | 'daily' | 'hourly';

// ─── Georgian midnight ──────────────────────────────────────────────────────
// Returns the UTC timestamp that corresponds to 00:00 Georgian time (UTC+4)
// of the current Georgian calendar day.
export function georgianDayStart(): Date {
  const now = new Date();
  // Shift clock forward 4 h to "be in Georgia"
  const geo = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  // Truncate to 00:00 UTC of that shifted date
  geo.setUTCHours(0, 0, 0, 0);
  // Shift back: that midnight-Georgian moment expressed in UTC
  return new Date(geo.getTime() - 4 * 60 * 60 * 1000);
}

// ─── Current hour bucket ───────────────────────────────────────────────────
// UTC timestamp truncated to the start of the current hour.
export function currentHourBucket(): Date {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  return now;
}

// ─── Code-request detection ────────────────────────────────────────────────
const GEO_CODE_RE = /კოდი|დაწერე|გენერირე/;
const ENG_CODE_RE = /\bfunction\b|\bcomponent\b|\bscript\b|\bclass\b|\bapi\b|\bsql\b/i;
const TECH_SYM_RE = /```|<code|def |import |require\(|SELECT\b|FROM\b/i;

export function isCodeRequest(text: string): boolean {
  if (GEO_CODE_RE.test(text)) return true;
  if (ENG_CODE_RE.test(text)) return true;
  if (text.length > 500 && TECH_SYM_RE.test(text)) return true;
  return false;
}
