-- Track model routing and prompt cache hits per request
CREATE TABLE IF NOT EXISTS usage_stats (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        REFERENCES auth.users ON DELETE CASCADE,
  model_used   text        NOT NULL,
  cache_hit    boolean     NOT NULL DEFAULT false,
  tokens_saved integer     NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Optimise the daily Sonnet count query (user + model + date range)
CREATE INDEX IF NOT EXISTS idx_usage_stats_user_model_created
  ON usage_stats (user_id, model_used, created_at DESC);

-- RLS: users read only their own rows; writes use service-role key
ALTER TABLE usage_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own usage stats"
  ON usage_stats FOR SELECT
  USING (auth.uid() = user_id);
