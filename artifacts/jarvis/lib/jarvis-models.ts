/**
 * Jarvis model registry
 *
 * Internal Anthropic model IDs are NEVER exposed to users.
 * All user-facing surfaces must use the display names from this file.
 */

// ─── Internal API identifiers (server-side only) ────────────────────────────
export const JARVIS_1_API_ID = 'claude-haiku-4-5-20251001';
export const JARVIS_2_API_ID = 'claude-sonnet-5-20260630';

// ─── User-facing names ───────────────────────────────────────────────────────
export const JARVIS_1_NAME  = 'Jarvis 1.0';
export const JARVIS_1_LABEL = 'Jarvis 1.0 (⚡ Fast)';

export const JARVIS_2_NAME  = 'Jarvis 2.0';
export const JARVIS_2_LABEL = 'Jarvis 2.0 (🧠 Smart)';

// ─── Lookup helpers ──────────────────────────────────────────────────────────

/** Convert an internal API model ID to a user-facing display label. */
export function toDisplayLabel(apiId: string): string {
  switch (apiId) {
    case JARVIS_1_API_ID: return JARVIS_1_LABEL;
    case JARVIS_2_API_ID: return JARVIS_2_LABEL;
    default:              return 'Jarvis';
  }
}

/** Convert an internal API model ID to a short user-facing name. */
export function toDisplayName(apiId: string): string {
  switch (apiId) {
    case JARVIS_1_API_ID: return JARVIS_1_NAME;
    case JARVIS_2_API_ID: return JARVIS_2_NAME;
    default:              return 'Jarvis';
  }
}

/** Returns true if the API id maps to the "Smart" (Sonnet) tier. */
export function isSmart(apiId: string): boolean {
  return apiId === JARVIS_2_API_ID;
}
