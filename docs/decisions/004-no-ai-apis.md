# ADR 004 — No AI APIs

## Status
Accepted

## Date
2026-07-12

## Context
Many productivity apps are adding AI features powered by OpenAI, Anthropic, or other LLM APIs. Should MONO?

## Options Considered

### Option A: Integrate LLM APIs (Rejected)
Add OpenAI/Anthropic/Gemini API for smart suggestions, summarization, task generation.

**Problems:**
- Requires API keys — a barrier to entry
- Monthly cost that scales with usage
- Does not work offline (network required)
- Privacy concern — user data sent to third-party servers
- AI responses are non-deterministic — hard to test
- Creates dependency on a third-party service's pricing and availability
- Feels gimmicky — most AI features in productivity tools are not actually useful

### Option B: Local LLM (Possible in Future)
Run a local LLM via WebAssembly (e.g., llama.cpp WASM).

**Problems:**
- Too large for a browser download in Phase 1 (models are 2-8GB)
- Slow on average hardware
- May reconsider for Phase 5 if browser AI models improve (e.g., WebNN, Gemini Nano)

### Option C: Pattern Recognition Only (Chosen)
Intelligence from analyzing the user's own data patterns. No LLMs.

Examples:
- "You always add tasks on Monday mornings" (pattern)
- "This looks like a duplicate" (similarity check)
- "You haven't worked on this in 3 weeks" (staleness)
- "Your Tuesday is overloaded" (workload)

**Advantages:**
- Works offline
- No API keys
- No cost
- Privacy by default
- Deterministic and testable
- Actually useful because it's based on the user's real behavior

## Decision
No LLM APIs in MONO. Ever. Intelligence is local pattern recognition over user data.

## Consequences
- Cannot promise "AI-powered" features in marketing
- Pattern recognition must be built from scratch in Phase 5
- If browser AI (Chrome's Gemini Nano, WebNN) matures, may reconsider local models only
- Any contributor must not add AI API calls — this is a hard rule
