/** Must match the interval in `claim_ai_reply_slot` (migration 071). */
const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * Whether the bot has used up its replies on this thread for the current
 * 24-hour window. A cheap pre-check that saves a model call; the atomic
 * claim in the database has the final say.
 */
export function replyCapReached(
  conv: {
    ai_reply_count: number
    ai_reply_window_started_at: string | null
  },
  maxReplies: number,
  now: number = Date.now(),
): boolean {
  if (!conv.ai_reply_window_started_at) return false
  const startedAt = new Date(conv.ai_reply_window_started_at).getTime()
  if (startedAt <= now - REPLY_WINDOW_MS) return false
  return conv.ai_reply_count >= maxReplies
}
