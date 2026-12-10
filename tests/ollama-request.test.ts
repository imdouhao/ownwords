import { describe, expect, it } from 'vitest'
import { ollamaChatBody } from '../src/main/providers/ollama'
import type { ChatMessage } from '../src/main/lookup/prompt'

const messages: ChatMessage[] = [{ role: 'user', content: 'lucid' }]

describe('ollamaChatBody', () => {
  it('turns thinking off, so Qwen 3 does not reason before the JSON', () => {
    // Ollama enables thinking by default for hybrid models since 0.12.5, and
    // ignores `/no_think` in the prompt. Left on, the reasoning trace eats the
    // answer budget and the card stays blank until it finishes.
    expect(ollamaChatBody('qwen3:8b', messages, true).think).toBe(false)
  })

  it('can drop the field for Ollama builds that reject it', () => {
    // The provider retries with this body after a 400.
    expect('think' in ollamaChatBody('qwen2.5:7b', messages, false, 0.4, null)).toBe(false)
  })

  it('keeps the latency budgets and the JSON format', () => {
    const body = ollamaChatBody('qwen3:8b', messages, false)
    expect(body.format).toBe('json')
    expect(body.options).toMatchObject({ num_ctx: 4096, num_predict: 900 })
  })
})
