-- ============================================================
-- 071_ai_reply_daily_limit.sql — the auto-reply cap resets daily
--
-- `conversations.ai_reply_count` only ever went up, and a contact has a
-- single conversation for life (036), so a returning customer
-- eventually hit the cap and the bot never answered them again.
--
-- The cap now covers a 24-hour window that opens with the bot's first
-- reply. The first claim after the window has passed opens a new one.
-- A rolling window rather than a calendar day, so it needs no account
-- time zone. Existing rows have no window and start fresh.
-- ============================================================

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS ai_reply_window_started_at timestamptz;

CREATE OR REPLACE FUNCTION public.claim_ai_reply_slot(
  conversation_id uuid,
  max_replies integer
)
RETURNS boolean AS $$
  WITH claimed AS (
    UPDATE conversations
    SET ai_reply_count = CASE
          WHEN ai_reply_window_started_at > now() - interval '24 hours'
            THEN ai_reply_count + 1
          ELSE 1
        END,
        ai_reply_window_started_at = CASE
          WHEN ai_reply_window_started_at > now() - interval '24 hours'
            THEN ai_reply_window_started_at
          ELSE now()
        END
    WHERE id = conversation_id
      AND max_replies > 0
      AND (
        ai_reply_count < max_replies
        OR ai_reply_window_started_at IS NULL
        OR ai_reply_window_started_at <= now() - interval '24 hours'
      )
      AND NOT ai_autoreply_disabled
      AND assigned_agent_id IS NULL
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM claimed);
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.claim_ai_reply_slot(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_reply_slot(uuid, integer) TO service_role;
