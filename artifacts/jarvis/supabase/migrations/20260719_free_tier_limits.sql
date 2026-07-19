-- Free tier limit tracking columns for usage_stats
-- Run this in your Supabase SQL Editor.

ALTER TABLE public.usage_stats
  ADD COLUMN IF NOT EXISTS request_type text
    CHECK (request_type IN ('code', 'regular'))
    DEFAULT 'regular',
  ADD COLUMN IF NOT EXISTS hour_bucket  timestamptz;

-- Hourly rate-limit index
CREATE INDEX IF NOT EXISTS usage_stats_user_hour
  ON public.usage_stats (user_id, hour_bucket);

-- Daily code-request count index
CREATE INDEX IF NOT EXISTS usage_stats_user_type_date
  ON public.usage_stats (user_id, request_type, created_at);
