# ADR 002 — Local-First Architecture

## Status
Accepted

## Date
2026-07-12

## Context
MONO needs to be fast, offline-capable, and privacy-respecting. The choice of where data lives fundamentally shapes the product.

## Options Considered

### Option A: Cloud-First (Rejected)
Data lives on servers. Client is a thin view layer. Requires internet for all operations.

**Problems:**
- Unusable offline
- Every action has network latency
- Privacy concerns (user data on servers)
- Backend complexity from day one
- Monthly infrastructure cost from day one

### Option B: Local-First with Optional Sync (Chosen)
Data lives on device (IndexedDB). The app works fully offline. Sync is additive (Phase 3).

**Advantages:**
- Instant from day one (no network round trips)
- Works offline permanently
- Privacy by default (data never leaves device in Phase 1)
- Zero infrastructure cost in Phase 1
- Sync added as a feature in Phase 3, not a requirement from day one

### Option C: Hybrid (Considered, Not Yet)
LocalStorage + server as the source of truth. Like Figma's model.

Not chosen for Phase 1 due to complexity. May revisit in Phase 3.

## Decision
Local-first with IndexedDB as the primary data store.

## Technology Choice
`idb` library (wrapper over raw IndexedDB API) for:
- Promise-based API (async/await friendly)
- TypeScript support
- Versioned schema migrations
- Cursor-based queries for search

## Phase 3 Sync Strategy
When backend is added:
- Yjs CRDT for real-time conflict-free sync
- SQLite in browser as local cache
- NestJS + PostgreSQL as server
- The client remains the source of truth; server is a sync peer

## Consequences
- All data operations must be async (IndexedDB is async)
- No SSR for user data (all data access is client-side)
- IndexedDB schema changes require migration functions
- Phase 3 sync must handle offline edits gracefully
