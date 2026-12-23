import { describe, expect, it } from 'vitest'
import { replyCapReached } from './reply-limit'

const NOW = Date.parse('2026-12-23T12:00:00Z')
const conv = (count: number, startedAt: string | null) => ({
  ai_reply_count: count,
  ai_reply_window_started_at: startedAt,
})

describe('replyCapReached', () => {
  it('blocks once the cap is used within 24 hours', () => {
    expect(replyCapReached(conv(20, '2026-12-22T12:00:01Z'), 20, NOW)).toBe(true)
  })

  it('allows replies below the cap', () => {
    expect(replyCapReached(conv(19, '2026-12-23T11:00:00Z'), 20, NOW)).toBe(false)
  })

  it('starts fresh once 24 hours have passed', () => {
    expect(replyCapReached(conv(20, '2026-12-22T12:00:00Z'), 20, NOW)).toBe(false)
  })

  it('treats a thread counted before windows existed as fresh', () => {
    expect(replyCapReached(conv(20, null), 20, NOW)).toBe(false)
  })
})
