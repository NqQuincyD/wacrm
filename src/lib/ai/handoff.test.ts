import { describe, it, expect } from 'vitest'
import { buildHandoffSummary, endsWithHumanRequest, isHumanRequest } from './handoff'

describe('buildHandoffSummary', () => {
  it('notes the reply count and quotes the last customer message', () => {
    const summary = buildHandoffSummary({
      messages: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello! How can I help?' },
        { role: 'user', content: 'I want a refund' },
      ],
      replyCount: 2,
    })
    expect(summary).toBe(
      '🤖 AI agent handed off after 2 replies. Last customer message: “I want a refund”',
    )
  })

  it('uses the singular "reply" for a count of one', () => {
    const summary = buildHandoffSummary({
      messages: [{ role: 'user', content: 'help' }],
      replyCount: 1,
    })
    expect(summary).toContain('after 1 reply.')
  })

  it('says "without replying" when the bot bailed on the first inbound', () => {
    const summary = buildHandoffSummary({
      messages: [{ role: 'user', content: 'agent please' }],
      replyCount: 0,
    })
    expect(summary).toContain('handed off without replying.')
    expect(summary).toContain('“agent please”')
  })

  it('picks the most recent customer turn, ignoring assistant turns', () => {
    const summary = buildHandoffSummary({
      messages: [
        { role: 'user', content: 'first' },
        { role: 'user', content: 'second' },
        { role: 'assistant', content: 'a reply' },
      ],
      replyCount: 1,
    })
    expect(summary).toContain('“second”')
  })

  it('collapses whitespace and truncates a long message', () => {
    const long = 'x'.repeat(300)
    const summary = buildHandoffSummary({
      messages: [{ role: 'user', content: long }],
      replyCount: 0,
    })
    expect(summary).toContain('…')
    // 160-char cap on the quote; the whole note stays well under 250.
    expect(summary.length).toBeLessThan(250)
  })

  it('degrades gracefully when there is no customer message', () => {
    const summary = buildHandoffSummary({
      messages: [{ role: 'assistant', content: 'greeting' }],
      replyCount: 0,
    })
    expect(summary).toBe('🤖 AI agent handed off without replying.')
  })
})

describe('isHumanRequest', () => {
  it.each([
    'Can i speak to a person',
    'I want to speak to a person',
    'can I talk to someone?',
    'Let me talk with your manager!',
    'please connect me to a real human',
    'put me through to an agent',
    'I need a real person',
    'agent please',
    'Human',
  ])('matches %j', (text) => {
    expect(isHumanRequest(text)).toBe(true)
  })

  it.each([
    'I want to book the fade',
    'how much per person?',
    "I don't want to speak to a person",
    'I don’t need to talk to anyone, just the price',
    'can I bring one more person',
    'do you need a deposit',
    'I will talk to my wife first',
    'is there an agent in Harare',
    'thanks',
  ])('ignores %j', (text) => {
    expect(isHumanRequest(text)).toBe(false)
  })
})

describe('endsWithHumanRequest', () => {
  it('ignores an old request once the thread has moved on', () => {
    expect(
      endsWithHumanRequest([
        { role: 'user', content: 'speak to a person' },
        { role: 'assistant', content: 'Passing you over.' },
      ]),
    ).toBe(false)
  })
})
