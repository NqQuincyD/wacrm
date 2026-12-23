import type { ChatMessage } from './types'
import { getT, type Translate } from '@/lib/i18n/translate'

/** Longest the quoted customer message runs before we ellipsize it —
 *  keeps the internal note to a glanceable one-liner. */
const MAX_QUOTE_LEN = 160

/**
 * Build the short internal note the auto-reply bot leaves on a
 * conversation when it hands off to a human. Deterministic — composed
 * from context we already have (no extra LLM call / token spend), so it
 * can't fail or add latency to the handoff.
 *
 * Reads as, e.g.:
 *   "🤖 AI agent handed off after 2 replies. Last customer message:
 *    “can I speak to a manager about my refund?”"
 *
 * `replyCount` is the bot's auto-reply tally for the thread (0 when it
 * bailed on the very first inbound without answering).
 */
export function buildHandoffSummary(args: {
  messages: ChatMessage[]
  replyCount: number
}, t: Translate = getT('Handoff')): string {
  const { messages, replyCount } = args

  const lastCustomer = [...messages]
    .reverse()
    .find((m) => m.role === 'user' && m.content.trim())

  const base = t('summary', { count: replyCount })

  if (!lastCustomer) return base

  const quote = truncate(lastCustomer.content.trim(), MAX_QUOTE_LEN)
  return base + t('lastMessage', { message: quote })
}

/** What the customer is told when the bot hands their chat to a human. */
export function handoffCustomerMessage(t: Translate = getT('Handoff')): string {
  return t('customerMessage')
}

const PERSON =
  '(?:person|human|human being|someone|somebody|agent|manager|owner|representative|rep|staff|team)'
const QUALIFIER = '(?:(?:a|an|the|your|any|some|real|actual|live|human)\\s+)*'

const HUMAN_REQUEST_PATTERNS = [
  // "can I speak to a person", "let me talk with your manager"
  new RegExp(`\\b(?:speak|talk|chat)\\s+(?:to|with)\\s+${QUALIFIER}${PERSON}\\b`),
  // "connect me to an agent", "put me through to someone"
  new RegExp(
    `\\b(?:connect|transfer|pass|put)\\s+me\\s+(?:through\\s+)?(?:to|with)\\s+${QUALIFIER}${PERSON}\\b`,
  ),
  // "I want a human", "I need a real person"
  /\b(?:want|need|get me)\s+(?:an?\s+)?(?:(?:real|actual|live)\s+)?(?:human|(?:real|actual|live)\s+person)\b/,
  // The whole message is just "human", "agent please", "real person"
  /^(?:an?\s+)?(?:(?:real|actual|live)\s+)?(?:human|person|agent|representative)(?:\s+(?:please|pls))?$/,
]

const NEGATED_REQUEST =
  /\b(?:don'?t|do not|didn'?t|no need|not|never|without)\b[^.!?,]*\b(?:speak|talk|chat|connect|transfer|pass|put|want|need|get)\b/

/**
 * True when the customer plainly asks for a human. Checked before the
 * model runs, because smaller models sometimes only *say* they will hand
 * over and never emit the handoff sentinel. Deliberately narrow and
 * English-only: anything it misses still reaches the model, which can
 * hand off by itself.
 */
export function isHumanRequest(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[\s.!?]+$/, '')
    .trim()
  if (NEGATED_REQUEST.test(normalized)) return false
  return HUMAN_REQUEST_PATTERNS.some((pattern) => pattern.test(normalized))
}

/** The request only counts while it is the newest turn in the thread. */
export function endsWithHumanRequest(messages: ChatMessage[]): boolean {
  const last = messages[messages.length - 1]
  return last?.role === 'user' && isHumanRequest(last.content)
}

function truncate(text: string, max: number): string {
  const collapsed = text.replace(/\s+/g, ' ')
  if (collapsed.length <= max) return collapsed
  return `${collapsed.slice(0, max - 1).trimEnd()}…`
}
